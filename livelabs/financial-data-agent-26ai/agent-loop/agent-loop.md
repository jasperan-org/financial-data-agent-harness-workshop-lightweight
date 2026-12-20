# The Agent Loop

## Introduction

Part 7 is the heart of the harness. Everything built in Parts 2 through 6 is a primitive sitting on its own; `agent_turn` is the loop that ties them together:

```text
build_context -> call the LLM with retrieved tools -> if tool_calls: dispatch and append results -> else: final answer -> log
```

On each turn, `build_context(thread_id, user_query)` assembles one cohesive user message from three layers:

1. The skill manifest (top-3 skills from the skillbox)
2. The OAMP context card for the thread, which includes the rolling LLM-written summary when `enable_context_summary=True`
3. The top-3 institutional knowledge hits from `retrieve_knowledge(user_query, k=3)`

The loop calls `chat(messages, tools=retrieve_tools(user_query, k=6))`. If the model returns tool calls, the harness appends the assistant message with its `tool_calls` array, dispatches each call by name from `TOOLS`, and appends a `{"role": "tool", "tool_call_id": ..., "content": ...}` message for each result. OpenAI requires the assistant `tool_calls` message and the matching tool results in the same order; if no tool calls are returned, the model's text is the final answer.

Two budgets guard the loop:

* `max_iterations` (default 8) caps the number of model/tool rounds.
* `budget_seconds` (default 360.0) caps wall-clock time.

If the loop exits without a final answer, the function appends a user message saying the budget is exhausted and asks the model for one more response with `tools=None`. This forced final answer guarantees the caller receives text instead of an empty string.

The `SYSTEM_PROMPT` is the agent's job description. Read it carefully: it tells the model to call `search_knowledge` first, keep SQL read-only through `run_sql`, use `exec_js` for numeric work instead of computing in its head, use the DBFS scratchpad for non-trivial SQL drafts, call `remember` for corrections, and never fabricate tables or columns. `log_message` writes user and assistant messages to the OAMP thread through a background thread pool.

Estimated Time: 15 minutes

### Objectives

In this lab, you will:

* Run the Part 7 context-building cells and read `SYSTEM_PROMPT`
* Implement TODO 5 (`agent_turn`) and pass its checkpoint assert
* Run the three-turn demo that exercises discovery, live SQL, and persisted corrections
* Understand the iteration and wall-clock budgets and the forced final answer

### Prerequisites

This lab assumes you have:

* Completed **Tools, Skills, and the Read-Only SQL Tool** with TODO 4 passing
* OAMP memories from the `FINANCE` scan
* An OCI Generative AI API key if you want to run the three-turn demo (the implementation and signature checkpoint work without one)

## Task 1: Run the context-building cells

1. Find **Part 7, section 7.1 `SYSTEM_PROMPT` + `build_context` + `log_message`**.

2. Run the cells in section 7.1 in order.

    They define `SYSTEM_PROMPT`, `get_thread(thread_id)` (which fetches or creates an OAMP thread with `memory_extraction_frequency=2`, `memory_extraction_window=4`, `enable_context_summary=True`, and `context_summary_update_frequency=4`), `build_context(thread_id, user_query, k_knowledge=3)`, the `_LOG_EXECUTOR` thread pool, and `log_message(thread_id, role, content)`.

3. Read `build_context` and `SYSTEM_PROMPT`. Notice that `build_context` puts the skill manifest, OAMP context card, retrieved knowledge, and the user question into a single user message.

## Task 2: Implement TODO 5 — `agent_turn`

In **Part 7, section 7.2 Implement `agent_turn`**, fill in the loop body of the provided skeleton.

1. Open the TODO 5 cell in **Part 7, section 7.2**.

2. Complete `agent_turn(user_query, thread_id="default", max_iterations=8, budget_seconds=360.0, verbose=True)`.

    Use these hints:

    * The skeleton already logs the user message, calls `build_context`, sets up `messages` with the system prompt and context, retrieves `tool_schemas = retrieve_tools(user_query, k=6)`, and checks `time.time() - started > budget_seconds` at the top of each iteration.
    * Inside the loop, call `chat(messages, tools=tool_schemas)` and take `msg = resp.choices[0].message`.
    * If `msg.tool_calls` is empty or missing, set `final = msg.content or ""` and `break`.
    * Otherwise append an assistant message dictionary with `role: "assistant"`, `content: msg.content or ""`, and `tool_calls` built from `msg.tool_calls` using `id`, `type: "function"`, and `function: {"name": ..., "arguments": ...}`.
    * For each tool call, parse `arguments` as JSON with `json.loads(tc.function.arguments or "{}")`; fall back to `{}` on `json.JSONDecodeError`.
    * Dispatch by name: if `name not in TOOLS`, produce a JSON error; otherwise look up `fn, _ = TOOLS[name]`, call `fn(**args)`, and catch exceptions into a JSON error string.
    * Append the result as `{"role": "tool", "tool_call_id": tc.id, "content": output}` after the assistant message.
    * Leave the skeleton's post-loop forced final answer, assistant log, episodic memory write, and return intact.

3. Run the cell.

4. Run the cell immediately below, headed `# Hard-stop checkpoint: TODO 5`.

    The checkpoint asserts that `agent_turn` is callable and that its signature includes `user_query`, `thread_id`, `max_iterations`, and `budget_seconds`. It prints:

    ```text
    ✅ TODO 5 passed — agent_turn signature looks right. Demos below will exercise it.
    ```

    The checkpoint checks the signature; the next task's demo exercises the behavior.

5. If the demo fails with a 400 error about a `tool` message without a preceding `tool_calls` message, confirm you append the assistant `tool_calls` message first and each tool result in the same order. If the loop never ends, confirm you `break` when `tool_calls` is empty.

6. If you get stuck, compare with **Part 7, section 7.2** in `notebook_complete.ipynb`.

## Task 3: Run the three-turn demo

1. Confirm an OCI Generative AI API key is configured. If `fda-status` in a terminal reports no key, run `fda-set-llm-key` and reload the notebook with the workshop kernel; without a key, skip this task and continue to the next lab.

2. Run the three cells in **Part 7, section 7.3 Three-turn demo (just run)** on the thread `demo-session-1`.

    Each turn exercises a different part of the harness:

    * **Turn 1** asks what is in the `FINANCE` schema and should force `search_knowledge` over the scanned schema facts from Part 2.
    * **Turn 2** asks which branch regions have the most `FLAGGED` or `BLOCKED` transactions and should force `run_sql`.
    * **Turn 3** states that `transactions.amount_cents` is always USD CENTS and that `customers.risk_rating` is a 1-100 score, and asks the agent to save each as a separate `correction` memory by calling `remember` before responding.

3. Watch the tool calls printed during each turn. After Turn 3, the OAMP store contains the new `correction` memories; later questions that call `search_knowledge` can retrieve them.

4. If a turn fails with a provider authentication error, set the key with `fda-set-llm-key`, reload JupyterLab, restart the kernel, and re-run from Part 1. If you only need to pass the checkpoint, Task 2 is sufficient.

## Learn More

* [Oracle AI Agent Memory Package](https://www.oracle.com/database/ai-agent-memory/)
* [Oracle AI Database 26ai documentation](https://docs.oracle.com/en/database/oracle/oracle-database/26/)
* [Workshop source repository](https://github.com/jasperan-org/financial-data-agent-harness-workshop-lightweight)

## Acknowledgements

* **Author** - Ignacio Martinez, Principal Advocate, Oracle AI Developer Experience
* **Last Updated By/Date** - Ignacio Martinez, December 2026
