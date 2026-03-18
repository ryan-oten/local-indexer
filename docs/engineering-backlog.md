# Engineering Backlog

## 1. Purpose

This backlog translates the implementation plan into delivery-oriented epics, stories, and acceptance checkpoints. It is intended to guide execution after the documentation phase is approved.

## 2. Delivery Milestones

### Milestone 1: Discovery and Registry
- Workspace discovery works on fixture repos.
- Repository metadata persists in SQLite.

### Milestone 2: Indexing Pipeline
- GitNexus indexing is operational for full and incremental modes.
- Index status is visible locally.

### Milestone 3: Retrieval Quality
- Task queries produce useful ranked evidence.
- Core ranking heuristics are implemented and benchmarked.

### Milestone 4: Compression and MCP
- Qwen compression works with deterministic fallback.
- MCP tools expose the main retrieval workflows.

### Milestone 5: Operator Readiness
- CLI, observability, and evaluation flows are available.
- Baseline benchmarks exist for regression tracking.

## 3. Epic 1: Workspace Discovery

### Stories
1. Define scan configuration and nested repo policy.
2. Implement recursive repo scanner.
3. Implement Git metadata reader.
4. Add scanner tests using fixture repositories.

### Exit Criteria
- Scanner returns deterministic results for the same workspace.
- Errors on individual repos do not stop full workspace discovery.

## 4. Epic 2: Repository Registry and Database Setup

### Stories
1. Create initial SQLite migration set.
2. Implement repository upsert logic.
3. Implement list and filter queries.
4. Add index record persistence.
5. Add migration and repository integration tests.

### Exit Criteria
- Repositories persist across runs.
- Registry supports downstream filtering needs.

## 5. Epic 3: GitNexus Adapter and Index Management

### Stories
1. Define provider request and response mapping.
2. Implement health check and submit index operations.
3. Implement index polling and status reconciliation.
4. Add retry policy for transient provider errors.
5. Build workspace-level `index all` orchestration.

### Exit Criteria
- One repo and all repos can be indexed.
- Latest indexed revision is persisted and visible.

## 6. Epic 4: Query Interpretation

### Stories
1. Define supported query intents.
2. Implement deterministic intent classification.
3. Implement entity extraction for services, symbols, and configs.
4. Build retrieval plan generation.
5. Add ambiguity warnings and follow-up question generation.

### Exit Criteria
- Typical engineering queries map to stable retrieval plans.

## 7. Epic 5: Retrieval and Ranking

### Stories
1. Implement task retrieval adapter calls.
2. Normalize provider results into canonical evidence items.
3. Add deduplication.
4. Add ranking heuristics and group evidence.
5. Add benchmark cases for retrieval quality.

### Exit Criteria
- Top evidence is relevant on a baseline benchmark set.
- Ranking results are explainable.

## 8. Epic 6: Qwen Compression

### Stories
1. Finalize local model runtime choice.
2. Implement Qwen client and timeout handling.
3. Implement prompt templates for all compression modes.
4. Parse and validate model output.
5. Implement deterministic fallback summarizer.

### Exit Criteria
- Compression output is grounded and citation-preserving.
- Model outages do not block useful responses.

## 9. Epic 7: MCP Server

### Stories
1. Implement shared response envelope.
2. Implement `list_repositories`.
3. Implement `index_workspace`.
4. Implement `find_task_context`.
5. Implement `get_symbol_context`.
6. Implement `reindex_repository`.
7. Implement `trace_workflow`.
8. Implement `summarize_repository`.

### Exit Criteria
- Tool schemas validate requests and responses.
- External callers can perform the main workflows through MCP.

## 10. Epic 8: CLI and Operator Experience

### Stories
1. Implement CLI bootstrap and shared config loading.
2. Add scan, index, query, and eval commands.
3. Add JSON and human-readable output modes.
4. Add diagnostics command for model and index health.

### Exit Criteria
- Operators can inspect and operate the system locally without MCP clients.

## 11. Epic 9: Observability and Evaluation

### Stories
1. Add structured logging across all major workflows.
2. Add timing and count metrics.
3. Create benchmark cases.
4. Implement evaluation runner and report output.
5. Define minimum acceptable baseline scores.

### Exit Criteria
- Retrieval quality and latency are measurable and comparable over time.

## 12. Epic 10: Runtime Controls and Hardening

### Stories
1. Implement config schema and validation.
2. Add workspace allowlist and safe path resolution.
3. Add request-level limits and truncation logic.
4. Implement error code and warning code conventions.

### Exit Criteria
- Runtime safety controls are in place before broader adoption.

## 13. Recommended Execution Order

1. Epic 1
2. Epic 2
3. Epic 3
4. Epic 4
5. Epic 5
6. Epic 6
7. Epic 7
8. Epic 8
9. Epic 9
10. Epic 10

## 14. Definition of Done for Each Story

- code merged locally
- targeted unit or integration tests exist
- docs updated if interfaces changed
- logging and error handling added where applicable
- acceptance criteria satisfied