# Run the Meridian Bank Chat App

## Introduction

The notebook built the harness; the app shows the same harness deployed as a product. The Flask + Socket.IO backend runs on `http://localhost:8000` and the React + Vite frontend runs on `http://localhost:3000`. Both are managed by the `fda-backend` and `fda-frontend` systemd services and use the same Oracle AI Database 26ai instance, the same OAMP memory store, and the same `toolbox` and `skillbox` the notebook uses.

The app is the **Meridian Bank Data Agent — AML Demo**. It adds product features around the harness from the notebook: a left thread list, a live context pane on the right, an `Acting as` identity selector with row and column authorization rules, a Data Explorer, a 3D World Explorer globe that the agent can move with `focus_world`, and optional live web/news search through `search_tavily` when a Tavily API key is configured.

![Meridian Bank chat app with the live memory context pane and agent-driven globe](images/chat-globe-control.png " ")

Estimated Time: 10 minutes

### Objectives

In this lab, you will:

* Open the chat UI at `http://localhost:3000`
* Run the starter prompts that exercise the harness you built in the notebook
* Read the right-hand context pane and map each section back to a notebook part
* Explore the identity selector, Data Explorer, and World Explorer

### Prerequisites

This lab assumes you have:

* Completed **Initialize Environment** and confirmed the chat UI is reachable
* Completed the notebook labs (recommended) so the OAMP store, `toolbox`, and `skillbox` are populated
* An OCI Generative AI API key configured with `fda-set-llm-key`, or an injected key in a LiveLabs sandbox; chat turns need the LLM

## Task 1: Open the chat UI

1. On the noVNC desktop, switch to the Chrome tab already open on `http://localhost:3000`. If you need to open it again, browse to:

    ```
    <copy>
    http://localhost:3000
    </copy>
    ```

2. Confirm the layout:

    * **Header** — `Meridian Bank Data Agent on Oracle AI Database 26ai`, the `Acting as` persona selector, the current OAMP thread id, the connection status, and the `New thread` button
    * **Left rail** — the thread list from OAMP; click a thread to switch to it
    * **Center** — the chat pane with a welcome mat of starter questions for the active persona, and the message input below
    * **Right pane** — the live context and memory pane that fills in after every turn

3. If the connection status shows `Disconnected` or the page does not load, open a terminal and run `fda-status`. If a service is down, run `fda-restart`, wait for it to finish, and reload `http://localhost:3000`.

4. If the app loads but chat turns fail with an LLM authentication error, no LLM key is configured. Run `fda-set-llm-key` in a terminal, wait for the backend restart, and reload the page.

## Task 2: Try the starter prompts

The welcome mat offers clickable starter cards for the active persona, tagged `live news` (uses `search_tavily`), `globe` (uses `focus_world`), and `expected denial` (hits an authorization boundary on purpose). You can also type or paste the workshop starter prompts below into the chat input. Each one exercises a harness component you built in the notebook.

| Prompt | What it exercises |
| --- | --- |
| `What's in the FINANCE schema? Briefly list the entities and relationships.` | Scanner-built institutional knowledge from OAMP (Part 2) |
| `Which branch regions have the most FLAGGED or BLOCKED transactions?` | `run_sql` plus the agent loop (Parts 6 and 7) |
| `Which merchants are within 1500 km of Dubai right now?` | Oracle Spatial `SDO_WITHIN_DISTANCE` against `merchants.location` |
| `Pull every FLAGGED transaction's amount and use exec_js to compute the mean and median in dollars.` | `run_sql` into `exec_js` (Oracle MLE, Part 5), including `amount_cents` handling |
| `Give me the complete document for account 7 — customer, branch, cards, transactions. Use the duality view if there is one.` | `get_document("account_dv", "7")` on a JSON Relational Duality View (Part 9) |
| `Show me all transactions flagged as STRUCTURING in EUROPE.` | `query_documents("account_dv", where=...)` with the active persona's authorization applied |
| `How do I diagnose ORA-00904? Consult any guide you have.` | `load_skill("agent/ora-error-catalog")` from the skillbox (Part 6) |

1. Start with the `FINANCE` schema question to see `search_knowledge` surface scanned facts from OAMP, then ask the branch-regions question to see `run_sql` run against live tables.

2. Watch the center pane while each turn runs. Tool calls appear as bubbles (`search_knowledge`, `run_sql`, `exec_js`, `get_document`, `load_skill`, and others) with their arguments; each bubble flips to a checkmark when the tool returns, and the final answer renders as markdown. Click the `show N step trace` link below an answer to expand the full trace.

3. Try the `exec_js` request to see deterministic JavaScript compute inside Oracle, and the account-7 request to see one `get_document` call return a nested JSON document instead of a multi-table JOIN.

4. Ask the `STRUCTURING in EUROPE` request or switch personas to observe how the app applies identity-aware rules to query results.

## Task 3: Read the right-hand context pane

The right pane answers "why did the model say what it said?" It shows the context that entered the model on the last turn, scoped to the active thread.

| Right-pane section | What it shows | Notebook source |
| --- | --- | --- |
| Context window / token usage | Last-turn prompt tokens against the model maximum, plus prompt, completion, total, and cumulative counts | Agent loop budgets (Part 7) and tool-output offload (Part 11) |
| System prompt | The live system prompt, including the skill manifest prepended for the turn | `SYSTEM_PROMPT` and `build_context` (Part 7), skill manifest (Part 6) |
| Recent thread messages | The last messages OAMP knows about for this thread | `log_message` and OAMP threads (Part 2 and Part 7) |
| Top semantic memories | What `search_knowledge(query)` surfaces for the latest query, with provenance chips (`this thread`, `from ...`, `global`) | Scanner and OAMP memories (Part 2); `retrieve_knowledge` (Part 3) |
| Episodic memories | Past user/assistant exchanges from this thread stored as episodic memories | Episodic memory write in `agent_turn` (Part 7) |
| Recent tool outputs | Full-preview entries for the last tool dispatches on this thread; the same bytes `fetch_tool_output` recovers | `log_tool`, truncation marker, and `tool_fetch_tool_output` (Part 11) |
| DBFS scratchpad | Files under the active thread's scratchpad scope | `DBFS` wrapper and `scratch_*` tools (Part 4 and Part 6) |
| Skill manifest | Top entries from the skillbox that were prepended to this turn | `build_skill_manifest` and `load_skill` (Part 6) |
| Tool manifest | The tool schemas exposed to the model this turn after vector retrieval plus the always-on merge | `@register`, `toolbox`, and `retrieve_tools` (Part 6) |

1. After your first prompt completes, open the right pane and expand each section. Compare the **Top semantic memories** entries with the scanned `FINANCE` facts from Part 2 and the rankings from `retrieve_knowledge` in Part 3.

2. Open **Tool manifest** and **Skill manifest** and compare them with the tools registered in Part 6 (`run_sql`, `search_knowledge`, `exec_js`, `scratch_*`, `remember`, `load_skill`, `get_document`, `query_documents`, and the app's additional tools). The manifest shows only the subset surfaced for this turn.

3. Ask a question that returns a large result (for example the flagged transactions query) and check **Recent tool outputs** and the token meter. Large outputs appear as previews with a truncation marker; the model can call `fetch_tool_output` to recover the rest from OAMP, exactly as in Part 11.

4. Start a new thread with **New thread** and send one prompt. Note that the thread id in the header changes and thread-scoped sections (messages, episodic memories, scratchpad) start fresh while global institutional knowledge remains available.

## Task 4: Explore the identity selector and explorers

These features belong to the reference app, not to the notebook harness, and show how the same primitives compose in a product.

1. Open the **Acting as** selector in the header. Change the persona (for example from `agent` to `cfo` or `analyst.east`). The welcome mat, chat answers, Data Explorer rows, and World Explorer layers change to match the persona's clearance, authorized regions, masked columns, and forbidden tables. The `expected denial` starter cards demonstrate that a denial returns the persona name and the missing privilege instead of an empty result.

2. Scroll below the chat to the **Data Explorer**. Browse the `FINANCE` tables and the `AGENT` bookkeeping tables (including `toolbox`, `skillbox`, and the OAMP memory tables). Tabs pulse when the agent reads or scans a table during a turn.

3. Open the **World Explorer** globe. Ask a prompt that moves the globe, or click a starter card tagged `globe`; the agent calls `focus_world` to fly the camera to a branch, merchant, customer, or region, and the globe plots branch and merchant locations and flagged-transaction activity.

4. If you configured a Tavily API key in the stack or app configuration, try a prompt tagged `live news` to exercise `search_tavily`. Without a key the app runs without the live-news tool.

5. For the full application architecture, open `/home/oracle/financial-data-agent/app/README.md` on the VM or read `app/README.md` in the workshop repository.

## Learn More

* [Application README (app/README.md)](https://github.com/jasperan-org/financial-data-agent-harness-workshop-lightweight/blob/main/app/README.md)
* [Oracle AI Agent Memory Package](https://www.oracle.com/database/ai-agent-memory/)
* [Oracle AI Database 26ai documentation](https://docs.oracle.com/en/database/oracle/oracle-database/26/)
* [Workshop source repository](https://github.com/jasperan-org/financial-data-agent-harness-workshop-lightweight)

## Acknowledgements

* **Author** - Ignacio Martinez, Principal Advocate, Oracle AI Developer Experience
* **Last Updated By/Date** - Ignacio Martinez, December 2026
