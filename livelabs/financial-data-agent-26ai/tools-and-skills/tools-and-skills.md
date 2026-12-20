# Tools, Skills, and the Read-Only SQL Tool

## Introduction

Part 6 adds the dispatch layer. A **tool** is a Python callable plus the metadata the LLM sees: its name, docstring, parameter type hints, and defaults. A **skill** is a prose markdown playbook that the agent reads on demand. Both live in vector-indexed tables in the `AGENT` schema:

| Concept | Table | How the agent consumes it |
| --- | --- | --- |
| Tool | `toolbox` | OpenAI-style function call, retrieved top-k per turn and dispatched by the agent loop |
| Skill | `skillbox` | A top-3 manifest of names and descriptions goes into every turn; `load_skill(name)` returns the full body |

The `@register` decorator introspects a function's name (stripping the `tool_` prefix), its docstring, and its type hints to build an OpenAI-compatible function schema. It stores the callable in the in-process `TOOLS` dict and writes or updates a row in `toolbox` with an embedding computed in SQL by `VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING :etext AS DATA)`. Because every tool is embedded, `retrieve_tools(query, k=6)` can surface only the relevant tool schemas for the turn, while a small always-on set (`run_sql`, `search_knowledge`, `remember`, `exec_js`, `load_skill`) is merged in. Always write a descriptive docstring: `_build_schema` raises `ValueError` without one, and the docstring is what the model sees when choosing a tool.

The `toolbox` and `skillbox` tables are already created. The skillbox is seeded from [`oracle/skills`](https://github.com/oracle/skills) with prose guides organized by category. The toolbox starts empty and is populated as the notebook registers tools.

![Toolbox registration and per-turn retrieval flow](images/cover-toolbox-flow.png " ")

![Skillbox manifest and on-demand body loading flow](images/cover-skillbox-flow.png " ")

Estimated Time: 15 minutes

### Objectives

In this lab, you will:

* Understand `@register`, `_build_schema`, `TOOLS`, and `retrieve_tools`
* Implement TODO 4 (`tool_run_sql`) with a read-only SQL guard and pass its checkpoint assert
* Run the rest of the toolset and the skill manifest cells
* Verify that the toolbox and skillbox are populated for the agent loop

### Prerequisites

This lab assumes you have:

* Completed **DBFS Scratchpad and Oracle MLE Compute**
* OAMP memories from the `FINANCE` scan and the `vec`/`text` retrieval functions ready

## Task 1: Run the `@register` decorator and retrieval helpers

1. Find **Part 6, section 6.1 The `@register` decorator**.

2. Run the cells in section 6.1 in order.

    The first cell defines `TOOLS`, `ALWAYS_ON_TOOLS`, `_PRIMS`, `_hint_to_json`, and `_build_schema`; the next defines `register(fn)`; the last defines `retrieve_tools(query, k=6)`. Read `register()`: it builds the OpenAI schema, updates `TOOLS`, and runs a `MERGE` into `toolbox` with the embedding computed inside the database.

3. Confirm that no tables are created here. `toolbox` and `skillbox` already exist; `register()` writes rows into `toolbox` when tools are registered.

## Task 2: Implement TODO 4 — register `tool_run_sql`

In **Part 6, section 6.2 Register `tool_run_sql`**, implement the agent's primary data-query tool. It must be read-only: only `SELECT` and `WITH` statements are allowed.

1. Open the TODO 4 cell in **Part 6, section 6.2**. The cell already defines `_READ_ONLY = re.compile(r"^\s*(select|with)\b", re.IGNORECASE)`.

2. Complete and decorate `tool_run_sql(sql: str, max_rows: int = 50) -> str` with `@register`.

    Use these hints:

    * The docstring is the tool description the LLM sees; describe what it does and when the agent should call it.
    * Reject any statement whose stripped text does not match `_READ_ONLY`; return `json.dumps({"error": ...})`.
    * Execute the SQL on `agent_conn` and collect `[d[0] for d in cur.description]` as the column names.
    * Return up to `max_rows` rows as JSON: `{"columns": [...], "rows": [...], "row_count": N}`.
    * For CLOB cells, use `v.read() if hasattr(v, "read") else v` for each value in the row.
    * Pass `default=str` to `json.dumps` so dates, decimals, and other non-JSON-native values serialize instead of raising `TypeError`.
    * On any database exception, return JSON with an `"error"` key.

3. Run the cell to register the tool.

4. Run the cell immediately below, headed `# Hard-stop checkpoint: TODO 4`.

    The checkpoint asserts `"run_sql" in TOOLS`, calls `tool_run_sql("SELECT 1 AS one FROM dual")` and asserts `row_count == 1`, then calls `tool_run_sql("DROP TABLE x")` and asserts an error is returned. It prints:

    ```text
    ✅ TODO 4 passed — tool_run_sql registered and read-only enforced.
    ```

    If `DROP TABLE x` is not rejected, check that the guard runs before `cur.execute` and that the pattern matches `_READ_ONLY`.

5. If the assert fails, compare with **Part 6, section 6.2** in `notebook_complete.ipynb`.

## Task 3: Run the rest of the toolset

1. Run the cell in **Part 6, section 6.3 The rest of the toolset**.

    It defines and registers the remaining tools: `scan_database`, `search_knowledge`, `exec_js`, `scratch_write`, `scratch_append`, `scratch_read`, and `remember`. Each `@register` call updates `TOOLS` and writes a `toolbox` row with its embedding. The cell prints the registered count and sorted tool names.

2. Confirm that the printed list includes the DBFS scratchpad tools and `exec_js` from the previous lab. The `remember` tool reuses the same `write_facts` deduplication path from Part 2 so corrections become OAMP memories.

## Task 4: Run the skill manifest

1. Run the cell in **Part 6, section 6.4 Skill manifest**.

    It registers `load_skill` and `list_skills`, adds `load_skill` to `ALWAYS_ON_TOOLS`, and defines `build_skill_manifest(query, k=3)`. The manifest returns the top-3 skill names and short descriptions formatted as text for the agent context; the model can then call `load_skill(name)` to read a full body. The cell prints the registered tools and the total count in `TOOLS`.

2. Optionally run a new Python cell in the notebook with `print(build_skill_manifest("ORA-00904 invalid identifier", k=3))` to preview a manifest. `load_skill` reads the body from the `skillbox` table seeded from `oracle/skills`.

## Learn More

* [Oracle Skills repository](https://github.com/oracle/skills)
* [Oracle AI Agent Memory Package](https://www.oracle.com/database/ai-agent-memory/)
* [Oracle AI Database 26ai documentation](https://docs.oracle.com/en/database/oracle/oracle-database/26/)

## Acknowledgements

* **Author** - Ignacio Martinez, Principal Advocate, Oracle AI Developer Experience
* **Last Updated By/Date** - Ignacio Martinez, December 2026
