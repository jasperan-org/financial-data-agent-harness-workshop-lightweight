# Hybrid Retrieval with Vector Search, Reranking, and RRF

## Introduction

Part 3 builds the read path on top of the OAMP memories from Part 2. Storage without retrieval is a write-only log; the agent needs to surface the right memory for a question by meaning, by exact token, and by both at once.

Two retrieval surfaces run server-side inside Oracle:

| Surface | What it does | Good for |
| --- | --- | --- |
| Vector search plus rerank | Cosine similarity over OAMP memory embeddings from the in-database ONNX model, then cross-encoder reranking with `RERANKER_ONNX` | Semantic questions such as "where are transaction amounts stored?" |
| Hybrid search (vector + Oracle Text + RRF) | Cosine candidates and Oracle Text `CONTAINS` candidates fused with Reciprocal Rank Fusion in one SQL statement | Mixed queries such as "amount_cents in cents" — a concept plus a precise token |

The vector leg oversamples `k * 4` candidates so the reranker has signal to reorder, then keeps the top `k`. The cross-encoder is called inside Oracle through `PREDICTION(RERANKER_ONNX USING :q AS DATA1, doc AS DATA2)`. When a reranker is not loaded, `rerank()` falls back to cosine ordering with the same call signature.

Hybrid search uses Reciprocal Rank Fusion. Each leg assigns a 1-based rank to its candidates (`r_vec` and `r_txt`, with sentinel `999999` when a memory is missing from that list), and the fused score is:

```text
score = 1 / (k + r_vec) + 1 / (k + r_txt)
```

with the standard smoothing constant `k = 60`. RRF combines ranks instead of raw scores, so cosine distances and Oracle Text scores never need to be normalized against each other. Both legs exclude `kind = "tool_output"` memories.

Estimated Time: 15 minutes

### Objectives

In this lab, you will:

* Understand the two-stage vector retrieval and reranking flow
* Implement TODO 2 (`retrieve_knowledge`) and pass its checkpoint assert
* Read the Oracle Text keyword search helper
* Implement TODO 3 (`hybrid_rrf_search_memories`) and pass its checkpoint assert
* Run the three-way retrieval probe and compare vector, keyword, and hybrid rankings

### Prerequisites

This lab assumes you have:

* Completed **Long-Term Memory with OAMP and the Schema Scanner**
* TODO 1 passed its checkpoint and section 2.5 scanned the `FINANCE` schema into OAMP

## Task 1: Run the rerank helper

1. Locate **Part 3, section 3.1 `rerank()` — cross-encoder rescoring**.

2. Run the cell.

    It defines `RERANKER_MODEL = "RERANKER_ONNX"`, `_reranker_loaded()`, and `rerank(query, candidates, top_k=5, content_key="body")`. The helper checks `user_mining_models`, sends candidates to the database as `JSON_TABLE`, scores them with `PREDICTION(RERANKER_ONNX USING :q AS DATA1, t.content AS DATA2)`, and returns the top results. The printed line shows whether the reranker is loaded.

## Task 2: Implement TODO 2 — `retrieve_knowledge`

In **Part 3, section 3.2 Implement `retrieve_knowledge`**, build the two-stage retrieval function used by `search_knowledge` and the agent context.

1. Open the TODO 2 cell in **Part 3, section 3.2**.

2. Implement `retrieve_knowledge(query: str, k: int = 5, kinds: list[str] | None = None) -> list[dict]`.

    Use these hints:

    * Oversample by 4×: call `memory_client.search(query, user_id=USER_ID, agent_id=AGENT_ID, record_types=["memory"], max_results=k * 4)`.
    * Convert each hit to a candidate dict with `kind`, `subject`, `body` (the hit content), `metadata`, and `distance`.
    * Drop any memory whose metadata `kind` is `"tool_output"`.
    * Apply the optional `kinds` filter; accept a comma-separated string defensively by splitting it into a list.
    * Finish with `rerank(query, candidates, top_k=k, content_key="body")` so the returned hits keep their `body` key.
    * The assert checks that the result is non-empty and that every hit has a `body` key.

3. Run the cell immediately below the TODO cell, headed `# Hard-stop checkpoint: TODO 2`.

    The checkpoint calls `retrieve_knowledge("which table holds transaction amounts", k=3)` and asserts that hits come back with a `body` key. It prints:

    ```text
    ✅ TODO 2 passed — retrieve_knowledge returns 3 reranked hits.
    ```

    followed by the top hits with their `kind`, `subject`, and `body`. If you get no hits, confirm Task 4 of the previous lab scanned the schema into OAMP.

4. If the assert fails, compare with **Part 3, section 3.2** in `notebook_complete.ipynb`.

## Task 3: Read the Oracle Text keyword search helper

1. Run the cell in **Part 3, section 3.3 Keyword search**.

2. Read `keyword_search_memories(query, k=5)`.

    It queries `eda_onnx_memory` using the pre-created Oracle Text index on the memory body: `CONTAINS(m.content, :kw, 1) > 0`, ordered by `SCORE(1) DESC`. It also filters by `user_id` and `agent_id` and excludes `tool_output` memories. There is no TODO here; Task 4 fuses this keyword leg with the vector leg.

## Task 4: Implement TODO 3 — `hybrid_rrf_search_memories`

In **Part 3, section 3.4 Implement `hybrid_rrf_search_memories`**, write the single SQL statement that fuses the vector and keyword rankings with Reciprocal Rank Fusion.

1. Open the TODO 3 cell in **Part 3, section 3.4**. The comment above the stub describes the query shape and the required return keys.

2. Implement `hybrid_rrf_search_memories(query, k=5, per_list=30, rrf_k=60)`.

    Use these hints:

    * Use one SQL statement with two CTEs. The `q_emb` CTE computes the query vector with `VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING :q AS DATA)`, cast to `TO_VECTOR(..., 384, FLOAT32)` to match the OAMP chunk embeddings.
    * The `vec` CTE joins `eda_onnx_memory m` to `eda_onnx_record_chunks c` on `c.source_id = m.record_id`, orders by `VECTOR_DISTANCE(c.embedding, q_emb.emb, COSINE)`, and assigns `ROW_NUMBER() ... AS r_vec`. Limit it with `FETCH FIRST :n ROWS ONLY`.
    * The `txt` CTE selects from `eda_onnx_memory m` where `CONTAINS(m.content, :kw, 1) > 0`, assigns `ROW_NUMBER() OVER (ORDER BY SCORE(1) DESC) AS r_txt`, and limits with `FETCH FIRST :n ROWS ONLY`.
    * Both CTEs filter by `m.user_id = :u` and `m.agent_id = :a`, exclude rows whose `metadata.kind` is `tool_output`, and select `DBMS_LOB.SUBSTR(m.content, 4000, 1)` plus `m.metadata`.
    * `FULL OUTER JOIN` the two CTEs on `record_id`. Compute `rrf_score` as `1.0/(:rrf_k + NVL(v.r_vec, 999999)) + 1.0/(:rrf_k + NVL(t.r_txt, 999999))`, order by `rrf_score DESC`, and `FETCH FIRST :k ROWS ONLY`.
    * For multi-word queries, phrase-quote the keyword bind for Oracle Text (`kw = f'"{query}"'` when the query contains a space); otherwise use the query as-is.
    * Bind `u=USER_ID`, `a=AGENT_ID`, `n=per_list`, `rrf_k=rrf_k`, and `k=k`. Return a list of dicts with keys `record_id`, `kind`, `subject`, `content` (truncated to 500 characters), `r_vec` (int), `r_txt` (int), and `rrf_score` (float).
    * Handle CLOB content values by calling `.read()` when the returned value has a `read` attribute.

3. Run the cell immediately below the TODO cell, headed `# Hard-stop checkpoint: TODO 3`.

    The checkpoint calls `hybrid_rrf_search_memories("amount_cents transaction amounts stored in USD CENTS, never dollars", k=3)` and asserts that the result is a non-empty list whose dicts contain `record_id`, `kind`, `subject`, `content`, `r_vec`, `r_txt`, and `rrf_score`, with integer `r_vec` and `r_txt`. It prints:

    ```text
    ✅ TODO 3 passed — hybrid_rrf_search_memories returns RRF-fused results.
    ```

    plus the top result's `rrf`, `r_vec`, and `r_txt` values.

4. If the assert fails, compare with **Part 3, section 3.4** in `notebook_complete.ipynb`. A common issue is an unquoted multi-word Oracle Text bind returning no keyword rows.

## Task 5: Run the three-way retrieval probe

1. Run the cell in **Part 3, section 3.5 Three-way probe (just run)**.

    It uses `probe_q = "amount_cents transaction amounts stored in USD CENTS, never dollars"` and prints three ranked lists:

    * **A) VECTOR + RERANK** — `retrieve_knowledge(probe_q, k=3)`
    * **B) KEYWORD ONLY** — `keyword_search_memories(probe_q, k=3)` with `score_txt`
    * **C) HYBRID via RRF** — `hybrid_rrf_search_memories(probe_q, k=3)` with `rrf`, `r_vec`, and `r_txt`

2. Compare the rankings. Rows that appear in both the vector and keyword lists receive the highest combined RRF score; a row ranked low by one leg but missing from the other gets a sentinel rank of `999999` on the missing side and still scores from the leg that found it.

## Learn More

* [Oracle AI Agent Memory Package](https://www.oracle.com/database/ai-agent-memory/)
* [Oracle AI Database 26ai documentation](https://docs.oracle.com/en/database/oracle/oracle-database/26/)
* [Oracle AI Developer Hub](https://github.com/oracle-devrel/oracle-ai-developer-hub)

## Acknowledgements

* **Author** - Ignacio Martinez, Principal Advocate, Oracle AI Developer Experience
* **Last Updated By/Date** - Ignacio Martinez, December 2026
