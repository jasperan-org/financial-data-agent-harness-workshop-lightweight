# Introduction

## About this Workshop

In this workshop you build and run a memory-aware financial data agent for Meridian Bank's fraud and AML analysts on Oracle AI Database 26ai. You build the agent harness from database primitives in `workshop/notebook_student.ipynb`, then open the Flask + React chat application that runs the same harness against the same Oracle database.

The central idea is:

```
Agent = Model + Harness
```

The model emits tokens. Everything else — durable memory, retrieval, tool dispatch, sandboxed compute, budgets, retry logic, and logging — is harness code. The notebook builds that harness in nine parts with eight hands-on coding TODOs; each TODO has a hard-stop assert immediately below it. The reference solution is `notebook_complete.ipynb` (and `notebook_complete_with_setup_code.ipynb` includes the full Oracle DDL for deploying against another database).

### What you build

| Notebook part | What you add | Coding TODO |
| --- | --- | --- |
| Part 1 | Imports, an `AGENT` connection, and a chat helper for OCI Generative AI | — |
| Part 2 | Long-term memory with OAMP and a scanner that turns Oracle catalog views into searchable facts | **TODO 1** — `_scan_tables` |
| Part 3 | Retrieval: in-database ONNX embeddings, cross-encoder rerank, Oracle Text, and hybrid Reciprocal Rank Fusion | **TODO 2** — `retrieve_knowledge`; **TODO 3** — `hybrid_rrf_search_memories` |
| Part 4 | DBFS scratchpad — a filesystem inside Oracle for mid-task drafts and logs | — |
| Part 5 | Oracle MLE — JavaScript compute inside the database for deterministic math | — |
| Part 6 | Vector-indexed toolbox (`@register`) and skillbox (prose playbooks), plus the read-only SQL tool | **TODO 4** — `tool_run_sql` |
| Part 7 | The `agent_turn` loop: context, tool dispatch, budgets, and forced final answer | **TODO 5** — `agent_turn` |
| Part 9 | JSON Relational Duality Views — document-shaped reads of the relational schema | **TODO 7** — `tool_get_document` |
| Part 11 | Tool-output offload — persist full outputs in OAMP, inline a 600-byte preview with a recovery hint | **TODO 8** — `log_tool`; **TODO 9** — `tool_fetch_tool_output` |

TODO numbers follow the TODO cells and checkpoints in `notebook_student.ipynb` and the checklist in `docs/TODO-checklist.md`.

The Meridian Bank demo data lives in the `FINANCE` schema: 25 branches and 40 merchants with `SDO_GEOMETRY` locations, about 200 customers, 250 accounts, 285 cards, 1,200 transactions with seeded AML patterns, 60 loans, and 15 Suspicious Activity Reports. Two duality views — `account_dv` and `customer_dv` — expose the same rows as nested JSON documents.

After the notebook, you open the chat UI on `http://localhost:3000`. It is a reference deployment of the same harness: same Oracle database, same OAMP memory store, same `toolbox` and `skillbox`, plus a live context pane that shows the memories, tool schemas, skill manifest, and tool outputs that entered the model's context on each turn.

### Architecture

![Oracle-native architecture of the Meridian Bank financial data agent](images/cover-oracle-native-arch.png " ")

The workshop runs on an Oracle Linux desktop reached through noVNC. The repository is at `/home/oracle/financial-data-agent` and its Python virtual environment is `/home/oracle/financial-data-agent/.venv`.

| Component | What runs | Where |
| --- | --- | --- |
| Oracle AI Database 26ai Free | Docker container `oracle-free`, listener `localhost:1521/FREEPDB1` | systemd service `fda-oracle` |
| Chat LLM | OCI Generative AI OpenAI-compatible endpoint, default model `xai.grok-4.3`, default endpoint `https://inference.generativeai.us-phoenix-1.oci.oraclecloud.com` | configured in `app/.env` |
| Agent API | Flask + Socket.IO backend | `http://localhost:8000`, service `fda-backend` |
| Chat UI | React + Vite frontend | `http://localhost:3000`, service `fda-frontend` |
| Notebook | JupyterLab with root directory `/home/oracle/financial-data-agent/workshop` | `http://localhost:8888/lab`, service `fda-jupyter` |
| First-boot configuration | One-shot metadata reader that writes `app/.env` | service `fda-firstboot` |

Database users and passwords used by the image:

| User | Password | What it owns or reads |
| --- | --- | --- |
| `AGENT` | `AgentPwd_2025` | Harness state: OAMP memory tables, `toolbox`, `skillbox`, DBFS scratchpad, ONNX models |
| `FINANCE` | `FinancePwd_2025` | Meridian Bank business data and the `account_dv` / `customer_dv` views |
| `sys` | `OraclePwd_2025` | One-time administration only (already done during bootstrap) |

The one-time database setup already ran before you open the notebook: the `AGENT` user and grants, `vector_memory_size` and `pga_aggregate_limit`, the `ALL_MINILM_L12_V2` embedder and `RERANKER_ONNX` reranker, the `FINANCE` seed, the duality views, the skillbox from `oracle/skills`, and the Oracle Text index on the OAMP memory table.

The harness uses these Oracle primitives:

| Harness function | Oracle primitive |
| --- | --- |
| Long-term memory | Oracle AI Agent Memory Package (OAMP) — memories, threads, context cards |
| Embeddings and reranking | In-database ONNX models via `DBMS_VECTOR.LOAD_ONNX_MODEL`, `VECTOR_EMBEDDING`, and `PREDICTION` |
| Semantic tool and skill lookup | HNSW vector indexes over `toolbox` and `skillbox` |
| Hybrid retrieval | `VECTOR_DISTANCE` plus Oracle Text `CONTAINS` / `SCORE`, fused with Reciprocal Rank Fusion in one SQL statement |
| Scratchpad | Oracle DBFS mounted at `/scratch` |
| Sandboxed compute | Oracle Multilingual Engine (MLE) with JavaScript via `DBMS_MLE` |
| Document reads | JSON Relational Duality Views `account_dv` and `customer_dv` |

### Workshop paths

* **LiveLabs sandbox** — the compute instance, Oracle database, services, and notebook are already provisioned. Start at **Lab 1: Environment Setup** (verify compute and noVNC access), then **Initialize Environment**.
* **Run on your own tenancy** — **Lab 1: Prepare Setup** and **Lab 2: Deploy the Stack** download and apply the Resource Manager stack `financial-data-agent-26ai-stack.zip`, then open the `remote_desktop` output. Afterwards continue with the same notebook labs and the chat app.

The noVNC desktop opens the workshop guide on the left and two Chrome tabs on the right: JupyterLab with `notebook_student.ipynb` and the chat UI. An OCI Generative AI API key may be pre-injected through instance metadata in a LiveLabs sandbox. If `fda-status` reports no LLM key, set one with `fda-set-llm-key`; every cell and step except the chat/LLM cells works without a key.

Estimated Workshop Time: 2 hours (2 hours 30 minutes on the tenancy path, including stack provisioning)

### Objectives

By the end of this workshop, you will:

* Build the Meridian Bank AML analyst agent harness in `workshop/notebook_student.ipynb`
* Scan the `FINANCE` schema catalog into OAMP long-term memories
* Implement vector retrieval with reranking and hybrid retrieval with Oracle Text and Reciprocal Rank Fusion
* Use the DBFS scratchpad and Oracle MLE for in-database JavaScript compute
* Register a read-only SQL tool in a vector-indexed toolbox and build the agent loop
* Read nested documents from JSON Relational Duality Views and offload full tool outputs to OAMP
* Run the Flask + React chat UI and trace how its context pane maps to the notebook harness

### Prerequisites

This workshop assumes you have:

* A LiveLabs sandbox reservation for this workshop, or an Oracle Cloud tenancy where you can create the Resource Manager stack
* A web browser with access to the noVNC remote desktop
* Basic familiarity with Python and SQL
* An OCI Generative AI API key for the chat/LLM cells (optional if you only run the non-LLM cells; in a sandbox the key may already be configured through instance metadata)

## Learn More

* [Oracle AI Agent Memory Package](https://www.oracle.com/database/ai-agent-memory/)
* [Oracle AI Database 26ai documentation](https://docs.oracle.com/en/database/oracle/oracle-database/26/)
* [JSON-Relational Duality Views](https://docs.oracle.com/en/database/oracle/oracle-database/26/jsnvu/)
* [Oracle Skills repository](https://github.com/oracle/skills)
* [Workshop source repository](https://github.com/jasperan-org/financial-data-agent-harness-workshop-lightweight)

## Acknowledgements

* **Author** - Ignacio Martinez, Principal Advocate, Oracle AI Developer Experience
* **Last Updated By/Date** - Ignacio Martinez, December 2026
