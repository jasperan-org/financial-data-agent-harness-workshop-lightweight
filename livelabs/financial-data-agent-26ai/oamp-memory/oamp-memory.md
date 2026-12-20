# Long-Term Memory with OAMP and the Schema Scanner

## Introduction

In this lab you run the notebook setup cells and start building the agent harness with long-term memory. The notebook is `workshop/notebook_student.ipynb`, open in JupyterLab. Each coding TODO has a hard-stop assert immediately below it; fix the TODO before moving on. The complete reference solution is `notebook_complete.ipynb`, and `notebook_complete_with_setup_code.ipynb` includes the full Oracle setup DDL.

Part 1 connects to Oracle as `AGENT` and creates the chat client. Part 2 adds **long-term memory** through the Oracle AI Agent Memory Package (OAMP) and a **schema scanner** that turns Oracle catalog views into natural-language facts, embeds them with the in-database ONNX model `ALL_MINILM_L12_V2`, and stores them as OAMP memories.

The scanner mines four sources:

* Structural — `ALL_TABLES`, `ALL_TAB_COLUMNS`
* Annotation — `ALL_TAB_COMMENTS`, `ALL_COL_COMMENTS`
* Relational — `ALL_CONSTRAINTS`, `ALL_CONS_COLUMNS`
* Workload — `V$SQL`

OAMP owns the memory tables (`eda_onnx_memory`, `eda_onnx_thread`, `eda_onnx_record_chunks`) and the context card. The scanner writes one `Fact` per table, column, relationship, and query pattern; `write_facts` deduplicates by `(kind, subject)` and a `body_hash` of the fact text, so unchanged facts are skipped on re-scans.

Estimated Time: 15 minutes

### Objectives

In this lab, you will:

* Run the Part 1 setup cells to connect as `AGENT` and configure the chat client
* Configure the in-database ONNX embedder and OAMP memory client
* Implement TODO 1 (`_scan_tables`) and pass its checkpoint assert
* Scan the `FINANCE` schema into OAMP memories with `scan_schema` and `write_facts`

### Prerequisites

This lab assumes you have:

* Completed **Initialize Environment** and opened `notebook_student.ipynb` in JupyterLab with the workshop Python kernel selected
* An OCI Generative AI API key configured if you want to run the chat/LLM cells (optional for the memory and scanner cells)

## Task 1: Run Part 1 — Setup and connectivity

The notebook cells in Part 1 open a connection to Oracle and define the chat helper used by the agent loop later.

1. In JupyterLab, confirm `notebook_student.ipynb` is open and the workshop Python kernel is selected.

2. Run the cell in **Part 1, section 1.1 Imports + credentials**.

    This imports the Python libraries and sets `LLM_PROVIDER` to `oci`. If `OCI_GENAI_API_KEY` is not in the kernel environment, the cell prompts for an OCI Generative AI API key. Enter your key, or press Enter to leave it blank if you are skipping the chat/LLM cells. The default endpoint is `https://inference.generativeai.us-phoenix-1.oci.oraclecloud.com`.

3. Run the cell in **Part 1, section 1.2 Connect to the AGENT user**.

    The cell defines `SYS_DSN`, `AGENT_USER`, `DEMO_USER` (`FINANCE`), and a retrying `connect()` wrapper, then connects as `AGENT` to `localhost:1521/FREEPDB1`. You should see a `connected as AGENT@localhost:1521/FREEPDB1` line.

4. Run the cell in **Part 1, section 1.3 Chat LLM client**.

    This creates the `llm` client pointed at the OCI Generative AI OpenAI-compatible endpoint and defines the `chat()` retry wrapper. The cell finishes with a small `Say 'pong'` smoke test. If no LLM key is configured, that smoke test fails with an authentication error; the `chat()` helper is already defined above it, and you can continue with the non-LLM cells.

## Task 2: Wire OAMP and the in-database embedder

Part 2 defines the embedder wrapper, the OAMP client, and the scanner helpers.

1. Run the cell in **Part 2, section 2.1 In-DB ONNX embedder for OAMP**.

    This defines `OracleONNXEmbedder`, which embeds text by running `SELECT VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING :t AS DATA) FROM dual` on `agent_conn`. No network call is made for embeddings.

2. Run the cell in **Part 2, section 2.2 Why `Llm("openai/...")` even when `LLM_PROVIDER=oci`**.

    This creates `memory_client = OracleAgentMemory(...)` with `extract_memories=True`, `schema_policy="create_if_necessary"`, and table prefix `eda_onnx_`, then registers `USER_ID` (`enterprise-operator`) and `AGENT_ID` (`enterprise-data-agent`). OAMP creates its tables on first use.

3. Run the cell in **Part 2, section 2.3 `Fact` dataclass and scanner helpers**.

    This defines the `Fact` dataclass and the pre-built scanners `_scan_columns`, `_scan_relationships`, and `_scan_workload`. Read them after you finish TODO 1 to see how each catalog view becomes the same `Fact` shape.

## Task 3: Implement TODO 1 — `_scan_tables`

In **Part 2, section 2.4 Implement `_scan_tables`**, complete the string-table scanner. Its goal is to query `ALL_TABLES` with a left join to `ALL_TAB_COMMENTS` for a given owner and emit one `Fact(kind="table")` per table.

1. Open the TODO 1 cell in **Part 2, section 2.4**. The cell comment lists the query and the expected output shape.

2. Implement `_scan_tables(conn, owner: str) -> list[Fact]`.

    Use these hints:

    * Query `t.table_name`, `tc.comments`, `t.num_rows`, and `t.last_analyzed` from `all_tables t` left join `all_tab_comments tc` on `tc.owner = t.owner AND tc.table_name = t.table_name`, filtered by `t.owner = :owner` and ordered by `t.table_name`.
    * Bind the owner as `owner.upper()`.
    * Return a `list[Fact]`; skip no tables.
    * For each row, build the natural-language `body` conditionally: start with `Table {owner}.{table}.`, then add `Documented purpose: {comment}` only when a comment exists, `Approximate row count: {num_rows:,}.` only when `num_rows` is not `None`, and `Statistics last gathered at {last_analyzed}.` only when `last_analyzed` is present.
    * Set `kind="table"`, `subject=f"{owner}.{table}"`, and metadata with `owner`, `table`, `num_rows`, and `has_comment`.
    * The assert calls `_scan_tables(agent_conn, DEMO_USER)` and expects `Fact` objects with `kind == "table"`.

3. Run the three helper cells that follow the TODO cell (they end with `print("scanner helpers ready: ...")`) so `_scan_columns`, `_scan_relationships`, and `_scan_workload` are defined.

4. Run the cell immediately below the helpers, headed `# Hard-stop checkpoint: TODO 1`.

    The checkpoint asserts that `_scan_tables(agent_conn, DEMO_USER)` returns a non-empty list of `Fact` objects with `kind == "table"`, and prints:

    ```text
    ✅ TODO 1 passed — _scan_tables found 8 tables in FINANCE.
    ```

    If the assert raises `❌ TODO 1: _scan_tables returned no facts`, check that the owner is passed uppercase and that the `FINANCE` schema is present.

5. If you get stuck, compare your implementation with **Part 2, section 2.4** in `notebook_complete.ipynb`. Try your own implementation before opening the answer key.

## Task 4: Scan the FINANCE schema into OAMP

1. Run the cell in **Part 2, section 2.5 `scan_schema` and `write_facts`**.

    The cell defines `scan_schema` (all four scanners), `_hash`, `write_facts` (content-hash dedup), and `run_scan`, then calls `run_scan(agent_conn, DEMO_USER)` and prints a JSON summary with `facts_total`, `new`, `updated`, and `skipped`.

2. Confirm that `facts_total` is greater than zero and that the first run writes facts (`new` greater than zero).

3. Re-run the same cell to see the content-hash dedup in action: unchanged facts are counted under `skipped` instead of being embedded again.

4. If the summary reports `facts_total` of `0`, check that section 2.5 ran after TODO 1 passed and that `DEMO_USER` is `FINANCE`. The later retrieval labs read these memories, so complete this task before moving on.

## Learn More

* [Oracle AI Agent Memory Package](https://www.oracle.com/database/ai-agent-memory/)
* [Oracle AI Database 26ai documentation](https://docs.oracle.com/en/database/oracle/oracle-database/26/)
* [Workshop source repository](https://github.com/jasperan-org/financial-data-agent-harness-workshop-lightweight)

## Acknowledgements

* **Author** - Ignacio Martinez, Principal Advocate, Oracle AI Developer Experience
* **Last Updated By/Date** - Ignacio Martinez, December 2026
