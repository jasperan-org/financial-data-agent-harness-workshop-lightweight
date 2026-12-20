# JSON Relational Duality Views

## Introduction

Parts 1 through 7 give the agent SQL access to the relational `FINANCE` schema. Part 9 adds a second projection of the same data: **JSON Relational Duality Views**. A duality view exposes rows from several joined tables as nested JSON documents while the relational tables remain the single source of truth.

The image seeded two read-only duality views in the `FINANCE` schema:

| View | Document shape | Typical question |
| --- | --- | --- |
| `account_dv` | Account with its customer, branch, `cards[]`, and `transactions[]` (each transaction includes its merchant) | "Give me the complete picture of account 7" |
| `customer_dv` | Customer with `accounts[]` and `loans[]`, and each account's branch | "Which accounts and loans does customer Y hold?" |

Both views are read-only — they have no `WITH UPDATE` clause, so the database kernel rejects DML through them. Reading a document takes one query instead of a multi-table JOIN plus client-side reshaping:

```sql
SELECT JSON_SERIALIZE(data RETURNING CLOB PRETTY)
  FROM FINANCE.account_dv
 WHERE JSON_VALUE(data, '$._id') = 7
```

This lab has one coding TODO. The TODO cell and its checkpoint label it **TODO 7**; the notebook's at-a-glance table labels this same task **TODO 6**.

> **Note:** The student notebook covers read-only duality views. The full-source `notebook_complete_with_setup_code.ipynb` also demonstrates a writable `txn_status_dv` view with a `WITH UPDATE` clause and `_metadata.etag` optimistic concurrency (`ORA-42699` on a stale write). The harness intentionally does not expose write tools to the agent; `run_sql` remains read-only.

![JSON Relational Duality Views serving relational rows and documents from one source](images/cover-duality-view.png " ")

Estimated Time: 10 minutes

### Objectives

In this lab, you will:

* Understand the `account_dv` and `customer_dv` JSON Relational Duality Views
* Implement TODO 7 (`tool_get_document`) and pass its checkpoint assert
* Run the pre-built companion tool `tool_query_documents`
* Run the duality view demo with the agent

### Prerequisites

This lab assumes you have:

* Completed **The Agent Loop** with TODO 5 passing
* The `FINANCE` seed and its duality views present in the workshop image
* An OCI Generative AI API key if you want to run the agent demo in Task 3 (Tasks 1 and 2 work without one)

## Task 1: Implement TODO 7 — register `tool_get_document`

In **Part 9, section 9.1 Register `tool_get_document`**, implement a tool that reads one complete document from a duality view by primary key.

1. Open the TODO 7 cell in **Part 9, section 9.1**.

2. Complete and decorate `tool_get_document(view: str, key: str) -> str` with `@register`.

    Use these hints:

    * Keep the descriptive docstring: `@register` embeds it for tool retrieval, and the model reads it when deciding whether to call the tool.
    * Whitelist the view names to `{"account_dv", "customer_dv"}`. For any other view, return `json.dumps({"error": ...})`.
    * Query `SELECT JSON_SERIALIZE(data RETURNING CLOB PRETTY) FROM {DEMO_USER}.{view} WHERE JSON_VALUE(data, '$._id') = :k` on `agent_conn`. The JSON column is named `DATA`, and `DEMO_USER` is `FINANCE`. `RETURNING CLOB` matters: account documents exceed the default 4000-byte `VARCHAR2` result (ORA-40478).
    * Bind `key` as an integer when `str(key).isdigit()`, otherwise as a string.
    * If no row is returned, return a JSON error such as `{"error": "no document with _id=..."}`.
    * Return the document body as a string; read CLOB values with `row[0].read()` when the value has a `read` attribute.
    * Catch exceptions and return JSON with an `"error"` key.
    * `register` strips the `tool_` prefix, so the tool is registered under the name `get_document`.

3. Run the cell to register the tool.

4. Run the pre-built companion cell immediately after the TODO cell (it defines and registers `tool_query_documents(view, where="1=1", max_rows=10)`). This tool filters a duality view with a SQL predicate and returns `{"count": ..., "documents": [...]}`. You do not need to edit it.

5. Run the cell headed `# Hard-stop checkpoint: TODO 7`.

    The checkpoint asserts `"get_document" in TOOLS`, calls `tool_get_document(view="account_dv", key="1")`, parses the JSON, asserts there is no `"error"` key, and asserts the returned document has `_id == 1`. It prints:

    ```text
    ✅ TODO 7 passed — tool_get_document fetches a real document.
    ```

    followed by the first 400 characters of the document. If the document returns `ORA-00904`, check that the JSON column in the query is named `DATA` and that the view name is used in `FINANCE`.

6. If the assert fails, compare with **Part 9, section 9.1** in `notebook_complete.ipynb`.

## Task 2: Read the duality view query tool

1. Read the `tool_query_documents` cell you ran after the TODO cell.

    It validates the view name, runs `SELECT JSON_SERIALIZE(data RETURNING CLOB) FROM FINANCE.{view} WHERE {where} FETCH FIRST :n ROWS ONLY`, reads each CLOB, parses the documents, and returns a JSON object with `count` and `documents`. The agent can use it for filtered document reads such as `query_documents("account_dv", where=...)`.

## Task 3: Run the duality view demo

1. Confirm an OCI Generative AI API key is configured. If not, skip this task; the TODO 7 checkpoint in Task 1 already verifies the tool.

2. Run the cell in **Part 9, section 9.2 Duality view demo (just run)**.

    The prompt asks for a complete picture of account 7 — its customer, branch, cards, and recent transactions — and suggests using the duality view. The agent should call `get_document` with `account_dv` and `7` and return the nested document instead of composing a four-table JOIN.

3. Compare the tool trace with the result. One `get_document` call returns the same nested JSON shape that `SELECT JSON_SERIALIZE(data PRETTY)` produces in SQL.

## Learn More

* [JSON-Relational Duality Views](https://docs.oracle.com/en/database/oracle/oracle-database/26/jsnvu/)
* [Creating Duality Views](https://docs.oracle.com/en/database/oracle/oracle-database/26/jsnvu/creating-duality-views.html)
* [Oracle AI Database 26ai documentation](https://docs.oracle.com/en/database/oracle/oracle-database/26/)

## Acknowledgements

* **Author** - Ignacio Martinez, Principal Advocate, Oracle AI Developer Experience
* **Last Updated By/Date** - Ignacio Martinez, December 2026
