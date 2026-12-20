# Tool-Output Offload

## Introduction

The Part 7 `agent_turn` inlines every tool result verbatim into the next model call. That is fine for short results, but a 50-row `run_sql` output, a multi-KB skill body, or a long `exec_js` log can consume most of the context window for content the model only skimmed once.

Part 11 changes the dispatch path in three pieces:

1. **`log_tool`** — every tool dispatch persists the full output as an OAMP memory tagged `kind="tool_output"` with the LLM's `tool_call_id`, `tool_name`, and JSON-serialized `tool_args`.
2. **Truncation marker** — outputs longer than 600 bytes are replaced in the message list with a 600-byte preview ending in `...[+N bytes. full output: fetch_tool_output(tool_call_id='call_...')]`.
3. **`tool_fetch_tool_output(tool_call_id)`** — a registered tool that recovers the complete output from OAMP by `tool_call_id`.

The full outputs live in OAMP and are retrievable on demand. Most truncated outputs are never fetched again; the model refetches only when its preview is not enough to answer. Bandwidth follows attention.

Two TODO cells make up this part: **TODO 8** (`log_tool`, the write side) and **TODO 9** (register `tool_fetch_tool_output`, the read side). The section 11.3 cell then redefines `agent_turn` with the offload and truncation tail. (The section 11.3 table mentions a Part 8 identity wrapper that is not present in the student notebook; the redefinition replaces whatever `agent_turn` was previously defined.)

Estimated Time: 10 minutes

### Objectives

In this lab, you will:

* Implement TODO 8 (`log_tool`) and pass its checkpoint assert
* Implement TODO 9 (`tool_fetch_tool_output`) and pass its checkpoint assert
* Run the section 11.3 `agent_turn` redefinition that logs full outputs and inlines a 600-byte preview
* Verify that tool outputs can be recovered by `tool_call_id`

### Prerequisites

This lab assumes you have:

* Completed **JSON Relational Duality Views** and the earlier notebook labs
* The `memory_client`, `USER_ID`, `AGENT_ID`, and `@register` definitions from Parts 2 and 6 already loaded in the notebook kernel

## Task 1: Implement TODO 8 — `log_tool`

In **Part 11, section 11.1 Implement `log_tool`**, build the write side of tool-output offload.

1. Open the TODO 8 cell in **Part 11, section 11.1**.

2. Implement `log_tool(thread_id, tool_call_id, tool_name, tool_args, tool_output)`.

    Use these hints:

    * Call `memory_client.add_memory(...)` with `tool_output` as the content, `user_id=USER_ID`, `agent_id=AGENT_ID`, and `thread_id=thread_id`.
    * Store metadata with `"kind": "tool_output"`, `"tool_call_id": tool_call_id`, `"tool_name": tool_name`, and `"tool_args": json.dumps(tool_args)`.
    * The metadata keys must match what TODO 9 looks up with `metadata_filter={"kind": "tool_output", "tool_call_id": tool_call_id}`. Use `json.dumps` for `tool_args` so arbitrary Python values can be stored in the JSON metadata column.
    * OAMP requires the thread to exist before a thread-scoped write. In the agent loop, `log_message` creates the thread first; the checkpoint below creates a probe thread before calling `log_tool`.

3. Run the cell.

4. Run the cell immediately below, headed `# Hard-stop checkpoint: TODO 8`.

    The checkpoint creates a fresh probe thread and a synthetic `tool_call_id`, calls `log_tool(..., "run_sql", {"sql": "SELECT 1 FROM dual"}, "row 1: 1\n")`, then lists memories with `memory_client._store.list("memory", user_id=USER_ID, agent_id=AGENT_ID, metadata_filter={"kind": "tool_output", "tool_call_id": _probe_call}, limit=1)`. It asserts that a record is found, that metadata `tool_name == "run_sql"`, and that `tool_args` is present. It prints:

    ```text
    ✅ TODO 8 passed — log_tool persists the full output as an OAMP memory.
    ```

5. If the assert fails, compare with **Part 11, section 11.1** in `notebook_complete.ipynb`. Confirm that the metadata keys match the filter exactly.

## Task 2: Implement TODO 9 — register `tool_fetch_tool_output`

In **Part 11, section 11.2 Register `tool_fetch_tool_output`**, build the read side that the model calls when a tool result was truncated.

1. Open the TODO 9 cell in **Part 11, section 11.2**.

2. Complete and decorate `tool_fetch_tool_output(tool_call_id: str) -> str` with `@register`.

    Use these hints:

    * Keep the docstring that tells the model when to use this tool: when a prior tool result in context was truncated with `...[+N bytes. full output: fetch_tool_output(tool_call_id=...)]`.
    * Query OAMP with `memory_client._store.list("memory", user_id=USER_ID, agent_id=AGENT_ID, metadata_filter={"kind": "tool_output", "tool_call_id": tool_call_id}, limit=1)`.
    * If no record is returned, return `json.dumps({"error": ...})` naming the missing ID.
    * If found, return a JSON object with `tool_name`, `tool_args`, and `tool_output` (the stored memory content). Read metadata defensively with `getattr(record, "metadata", None) or {}`.
    * `register` strips the `tool_` prefix, so the tool is exposed to the model as `fetch_tool_output`.

3. Run the cell to register the tool.

4. Run the cell immediately below, headed `# Hard-stop checkpoint: TODO 9`.

    The checkpoint asserts `"fetch_tool_output" in TOOLS` and prints:

    ```text
    ✅ TODO 9 passed — tool_fetch_tool_output registered.
    ```

5. Optionally verify retrieval in a new notebook cell with `print(tool_fetch_tool_output(_probe_call))`. The `_probe_call` variable from the TODO 8 checkpoint still holds the synthetic call ID, and the returned JSON should contain `tool_name`, `tool_args`, and `tool_output`.

6. If the assert fails, compare with **Part 11, section 11.2** in `notebook_complete.ipynb`.

## Task 3: Run the offload-enabled `agent_turn`

1. Run the cell in **Part 11, section 11.3 Redefine `agent_turn` with offload + truncation marker**.

    The cell saves the previous `agent_turn` and defines a new `agent_turn` whose dispatch tail calls `log_tool(thread_id, tc.id, name, args, output)` and inlines either the full output (when 600 bytes or fewer) or `output[:600]` plus the `...[+N bytes. full output: fetch_tool_output(tool_call_id='...')]` marker. It prints:

    ```text
    agent_turn redefined: offload + truncation marker active.
    ```

2. After this cell runs, any later call to `agent_turn` in the notebook uses the offload version. To return to the minimal Part 7 loop, re-run your Part 7 `agent_turn` cell.

3. Optionally re-run the Part 7 three-turn demo or the Part 9 demo with an LLM key configured to exercise the redefined loop. If a tool returns more than 600 bytes, the next model message receives the preview and can call `fetch_tool_output` to read the full result from OAMP.

4. Keep this final harness in mind when you open the chat app in the next lab. The right-hand context pane exposes the offloaded tool outputs and lets you inspect the same data that `fetch_tool_output` recovers.

## Learn More

* [Oracle AI Agent Memory Package](https://www.oracle.com/database/ai-agent-memory/)
* [Oracle AI Database 26ai documentation](https://docs.oracle.com/en/database/oracle/oracle-database/26/)
* [Workshop source repository](https://github.com/jasperan-org/financial-data-agent-harness-workshop-lightweight)

## Acknowledgements

* **Author** - Ignacio Martinez, Principal Advocate, Oracle AI Developer Experience
* **Last Updated By/Date** - Ignacio Martinez, December 2026
