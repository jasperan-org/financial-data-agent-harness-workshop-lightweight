# DBFS Scratchpad and Oracle MLE Compute

## Introduction

Parts 4 and 5 add two more primitives to the harness — a short-term scratchpad and a deterministic compute sandbox — and neither has a coding TODO.

**Part 4: Oracle DBFS (Database File System).** The image already created a DBFS store `AGENT_SCRATCH` mounted at `/scratch` under the `AGENT` schema. The notebook wraps the PL/SQL `DBMS_DBFS_CONTENT` calls behind a small `DBFS` Python class with `write(path, content)`, `append(path, content)`, and `read(path)`. The agent later uses this scratchpad through the `scratch_write`, `scratch_append`, and `scratch_read` tools for SQL drafts, running logs, and intermediate work. Unlike OAMP memory, the scratchpad is a filesystem-like store inside the database; it shares the database backup, audit, and security model and persists across tool calls and turns.

**Part 5: Oracle Multilingual Engine (MLE).** LLMs are unreliable at arithmetic. The notebook routes percentiles, means, unit conversions, and post-fetch reshaping through Oracle MLE — JavaScript running inside the Oracle process via `DBMS_MLE`. The `exec_js(code)` helper wraps a snippet in a `try`/`catch` with `console.log` capture, evaluates it in a fresh MLE context using `DBMS_MLE.CREATE_CONTEXT`, `EVAL`, and `IMPORT_FROM_MLE`, and returns `{"stdout": ..., "stderr": ..., "ok": ...}`. MLE is a language sandbox, not a privilege sandbox: GraalVM blocks filesystem, network, and native code, while JavaScript inherits the caller's database grants. Python MLE is not enabled on this Free image, so the harness uses JavaScript.

Estimated Time: 10 minutes

### Objectives

In this lab, you will:

* Run the DBFS wrapper cell and its read/write smoke test
* Run the `exec_js` helper cell and its JavaScript percentile smoke test
* Understand how the later tools expose the scratchpad and MLE

### Prerequisites

This lab assumes you have:

* Completed **Hybrid Retrieval with Vector Search, Reranking, and RRF**
* An open `notebook_student.ipynb` with the workshop Python kernel selected

## Task 1: Run the DBFS scratchpad wrapper

1. Find **Part 4, section 4.1 The `DBFS` Python wrapper**.

2. Run the cell.

    The cell sets `DBFS_MOUNT = "/scratch"` and `DBFS_STORE = "AGENT_SCRATCH"`, defines the `DBFS` class, instantiates `scratch = DBFS(agent_conn)`, and runs a smoke test that writes `/scratch/hello.txt` and reads it back. The output should be:

    ```text
    Hello from DBFS!
    ```

3. Read the `write`, `append`, and `read` methods on `DBFS`. You do not need to write any DDL: the store, mount, and grants were created by the image bootstrap.

4. If the cell raises `ORA-22288: file or LOB operation FILEOPEN failed`, the DBFS store is not mounted or the services are not up. Run `fda-status` in a terminal, run `fda-restart` if needed, then reload the notebook and re-run from Part 1.

## Task 2: Run the Oracle MLE compute helper

1. Find **Part 5, section 5.1 The `exec_js` helper**.

2. Run the cell.

    The cell defines `exec_js(code)` and runs a smoke test over the inline list `txn_amounts_cents`, computing the count, mean, median (p50), and p95 in JavaScript inside Oracle. The `console.log` output is returned in `stdout` and printed by the smoke test; it starts with `n=12` followed by the mean, `p50`, and `p95` values.

3. Read the comment in the cell explaining the `DBMS_MLE` calls and the `mle-js-bindings` result import. No DDL is required: the image bootstrap already granted `EXECUTE ON DBMS_MLE` and the related MLE privileges to `AGENT`.

4. If the cell reports `ORA-04101: Multilingual Engine does not support the language PYTHON`, confirm the snippet is JavaScript — Python MLE is not enabled on Oracle AI Database 26ai Free. If the cell returns `ok` false with `ORA-04036`, the database PGA limit is not the expected 4 GB image setting; restart the services with `fda-restart` and re-run the cell.

## Task 3: See where these primitives are exposed

1. Continue to **Tools, Skills, and the Read-Only SQL Tool**. The Part 6 toolset registers `exec_js` and the DBFS tools `scratch_write`, `scratch_append`, and `scratch_read`, making both primitives available to the agent loop in Part 7.

## Learn More

* [Oracle AI Database 26ai documentation](https://docs.oracle.com/en/database/oracle/oracle-database/26/)
* [Oracle AI Agent Memory Package](https://www.oracle.com/database/ai-agent-memory/)
* [Workshop source repository](https://github.com/jasperan-org/financial-data-agent-harness-workshop-lightweight)

## Acknowledgements

* **Author** - Ignacio Martinez, Principal Advocate, Oracle AI Developer Experience
* **Last Updated By/Date** - Ignacio Martinez, December 2026
