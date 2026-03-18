# Detailed Implementation Plan

## 1. Document Purpose

This document translates the project proposal into feature-by-feature implementation plans. Each feature includes scope, responsibilities, implementation steps, dependencies, validation strategy, and acceptance criteria so documentation is ready before coding begins.

## 2. Planning Rules for All Features

- Build thin vertical slices before adding advanced capabilities.
- Keep provider-specific logic behind adapters.
- Preserve citations and evidence lineage through every layer.
- Default to deterministic fallbacks when LLM components fail.
- Validate each feature with targeted tests and small benchmark cases.

## 3. Feature 1: Workspace Discovery

### Objective
Discover all Git repositories in the workspace reliably and normalize them into a consistent registry input.

### Scope
- Recursive workspace scan.
- Detect `.git` repositories.
- Handle nested repositories safely.
- Normalize names and absolute paths.
- Extract branch and HEAD commit.

### Main Components
- `WorkspaceScanner`
- `RepoPathNormalizer`
- `GitMetadataReader`

### Detailed Implementation Steps
1. Define repository discovery config: root path, ignore patterns, max depth, nested repo policy.
2. Implement scanner to walk the workspace and find `.git` directories.
3. Add path normalization and duplicate detection.
4. Read Git metadata using local Git commands or a Git library.
5. Return a structured `RepositoryDiscoveryResult` list.
6. Add logging for skipped, invalid, or inaccessible directories.

### Data Contracts
- Input: workspace root path and scan config.
- Output: repository name, path, branch, head commit, scan timestamp, discovery warnings.

### Dependencies
- Local filesystem access.
- Git executable or Git library.

### Test Plan
- Unit tests for path normalization.
- Unit tests for nested repo handling.
- Integration test with fixture repos.
- Failure test for missing permissions or broken `.git` state.

### Acceptance Criteria
- All valid repos in the workspace are discovered.
- Duplicate or nested repos are handled consistently.
- Invalid directories do not crash the scan.
- Metadata output is stable and machine-readable.

## 4. Feature 2: Repository Registry and Metadata Store

### Objective
Persist repository metadata and indexing state so the system can track repository lifecycle over time.

### Scope
- Store repository metadata in SQLite.
- Track index status, revision, and timestamps.
- Support updates on rescan and reindex.
- Provide query methods for downstream services.

### Main Components
- `RepoRegistry`
- `RepositoryRepository` or DAO layer
- `RegistryMigrationManager`

### Detailed Implementation Steps
1. Define SQLite schema for repositories and index records.
2. Add migration support for schema evolution.
3. Implement upsert logic keyed by normalized repo path.
4. Add methods for status transitions: discovered, indexing, indexed, failed.
5. Add read APIs for listing and filtering repositories.
6. Add audit fields such as created and updated timestamps.

### Data Contracts
- `Repository` entity.
- `IndexRecord` entity.
- Status enums for discovery and indexing.

### Dependencies
- SQLite driver.
- Workspace discovery output.

### Test Plan
- Unit tests for upsert and status transitions.
- Migration test from empty database.
- Integration test covering rescan and metadata refresh.

### Acceptance Criteria
- Repository metadata persists across runs.
- Registry supports list and filter operations.
- Repeated scans update records without duplicates.
- Index state changes are traceable.

## 5. Feature 3: GitNexus Index Management

### Objective
Coordinate full and incremental indexing of repositories through GitNexus and track job state locally.

### Scope
- Full indexing.
- Incremental reindexing.
- Index health checks.
- Error capture and retry support.

### Main Components
- `GitNexusAdapter`
- `IndexManager`
- `IndexJobTracker`

### Detailed Implementation Steps
1. Define the GitNexus integration contract and expected request or response shapes.
2. Implement adapter methods for create index, refresh index, and status lookup.
3. Build `IndexManager` orchestration for single repo and workspace-wide indexing.
4. Persist job state and indexed revision in SQLite.
5. Add retry rules for transient failures.
6. Add guardrails to skip unnecessary full reindex if revision has not changed.

### Data Contracts
- Index job request.
- Index job result.
- Indexed revision metadata.

### Dependencies
- Repository registry.
- GitNexus availability.

### Test Plan
- Adapter contract tests with mocked GitNexus responses.
- Integration test for index-all flow.
- Failure test for timeout and error propagation.

### Acceptance Criteria
- Repositories can be indexed individually and in bulk.
- Failed jobs are visible with actionable error messages.
- Successful jobs update indexed revision metadata.
- Incremental mode avoids unnecessary work where possible.

## 6. Feature 4: Query Interpretation and Retrieval Planning

### Objective
Turn a user task into an explicit retrieval strategy that improves relevance before evidence retrieval begins.

### Scope
- Task intent classification.
- Entity extraction.
- Repo and language scoping.
- Retrieval plan generation.

### Main Components
- `QueryParser`
- `IntentClassifier`
- `EntityExtractor`
- `RetrievalPlanner`

### Detailed Implementation Steps
1. Define supported query intents such as feature work, bug triage, workflow trace, symbol lookup, and repo summary.
2. Create a parser that extracts candidate entities: service names, symbols, configs, endpoints, and business terms.
3. Build a retrieval planning object with search modes, filters, and result limits.
4. Add ambiguity detection and recommended follow-up questions.
5. Store parsed query metadata for evaluation and debugging.

### Data Contracts
- `QueryRequest`
- `ParsedQuery`
- `RetrievalPlan`

### Dependencies
- Repository metadata for filters.
- Prompt templates if an LLM-assisted parser is used later.

### Test Plan
- Unit tests for intent classification.
- Fixture-based tests for entity extraction.
- Regression set using real engineering queries.

### Acceptance Criteria
- Common engineering task types map to predictable retrieval plans.
- Parsed entities improve search precision.
- Ambiguous queries produce warnings instead of silent low-quality results.

## 7. Feature 5: Evidence Retrieval and Ranking

### Objective
Retrieve the most useful code evidence from GitNexus and rank it for downstream compression.

### Scope
- Semantic, keyword, and symbol retrieval.
- Deduplication.
- Ranking heuristics.
- Grouping by repo, file, and workflow role.

### Main Components
- `EvidenceRetriever`
- `GitNexusSearchClient`
- `ResultRanker`
- `EvidenceGrouper`

### Detailed Implementation Steps
1. Implement raw retrieval calls based on the `RetrievalPlan`.
2. Normalize GitNexus responses into a shared `RetrievedEvidence` model.
3. Add deduplication across overlapping chunks and repeated symbols.
4. Add ranking heuristics to boost entrypoints, orchestrators, interfaces, configs, and tests.
5. Group evidence for compression by repository and workflow relevance.
6. Cap evidence volume to keep latency and token usage under control.

### Data Contracts
- `RetrievedEvidence`
- `RankedEvidenceSet`
- `EvidenceGroup`

### Dependencies
- GitNexus index availability.
- Retrieval plan from Feature 4.

### Test Plan
- Unit tests for ranking heuristics.
- Integration test with mocked GitNexus results.
- Relevance evaluation against a small benchmark query set.

### Acceptance Criteria
- Top-ranked evidence is meaningfully related to the task.
- Duplicate evidence is reduced.
- Ranking rules are explainable and deterministic.
- Evidence sets remain within configured limits.

## 8. Feature 6: Context Compression with Local Qwen 3.5 9B

### Objective
Compress ranked evidence into a small, grounded context pack suitable for upstream LLMs.

### Scope
- Local model integration.
- Prompt design.
- Citation-preserving summaries.
- Fallback behavior when model is unavailable.

### Main Components
- `QwenClient`
- `CompressionPromptBuilder`
- `ContextCompressor`
- `FallbackSummaryBuilder`

### Detailed Implementation Steps
1. Choose the local runtime for Qwen and document operational assumptions.
2. Define prompt templates for compact, balanced, and detailed compression modes.
3. Implement the model client with timeout, retry, and token budgeting.
4. Build a context pack assembler that merges summary sections with citations.
5. Add deterministic fallback summaries using ranked evidence only.
6. Add guardrails instructing the model to avoid unsupported claims.

### Data Contracts
- `CompressionRequest`
- `CompressionMode`
- `ContextPack`

### Dependencies
- Ranked evidence from Feature 5.
- Local Qwen runtime.

### Test Plan
- Unit tests for prompt assembly and response parsing.
- Contract test for fallback behavior.
- Quality review using a benchmark set of engineering tasks.

### Acceptance Criteria
- Output is shorter and clearer than raw evidence.
- Citations are preserved in the final response.
- Model failures degrade gracefully to a deterministic summary.
- Unsupported claims are minimized by prompt and parser checks.

## 9. Feature 7: MCP Server and Tool Handlers

### Objective
Expose indexing and retrieval functionality through a stable MCP interface for external LLMs and agents.

### Scope
- MCP server bootstrap.
- Tool registration.
- Input validation.
- Structured output envelopes.

### Main Components
- `McpServer`
- `ToolRegistry`
- tool handlers in `packages/mcp_tools`
- request and response schema validators

### Detailed Implementation Steps
1. Choose the MCP server framework or implement the minimal protocol layer.
2. Define shared response envelope and error shape.
3. Implement tools in order: `list_repositories`, `index_workspace`, `find_task_context`, `get_symbol_context`, `reindex_repository`, `trace_workflow`, `summarize_repository`.
4. Add schema validation for all tool inputs.
5. Add request IDs, timing metadata, and warning fields to responses.
6. Add rate or timeout controls if required for local stability.

### Data Contracts
- Tool input and output schemas.
- Shared envelope with `status`, `data`, `warnings`, `errors`, and `meta`.

### Dependencies
- Registry, indexing, retrieval, and compression features.

### Test Plan
- Unit tests for each handler.
- Contract tests for schema validation.
- End-to-end MCP tests calling tool handlers with fixture data.

### Acceptance Criteria
- External callers can invoke tools deterministically.
- Invalid inputs return structured validation errors.
- Main retrieval tools return citation-rich responses.
- Tool latency and metadata are visible in responses.

## 10. Feature 8: CLI and Operator Workflows

### Objective
Provide a local operator interface for setup, indexing, diagnostics, and evaluation before broader automation is added.

### Scope
- Scan workspace command.
- Index all or single repo command.
- Query inspection command.
- Evaluation runner command.

### Main Components
- `CliApp`
- command modules for scan, index, query, and eval

### Detailed Implementation Steps
1. Define CLI command surface and help text.
2. Reuse application services from indexing and retrieval layers.
3. Add human-readable and JSON output modes.
4. Add a diagnostics command for index health and model availability.
5. Document common operator workflows in `docs/`.

### Dependencies
- All core services.

### Test Plan
- Command parser tests.
- Smoke tests for CLI subcommands.

### Acceptance Criteria
- Core workflows can be exercised without the MCP client.
- Operators can diagnose index and model issues locally.

## 11. Feature 9: Observability and Evaluation

### Objective
Measure retrieval quality, latency, and operational health so the system can improve safely over time.

### Scope
- Structured logs.
- Metrics for indexing and retrieval.
- Benchmark dataset.
- Quality scoring and regression detection.

### Main Components
- `LoggerFactory`
- `MetricsCollector`
- `EvaluationRunner`
- benchmark fixtures and report generator

### Detailed Implementation Steps
1. Define structured log fields for scans, indexing, retrieval, compression, and MCP requests.
2. Add timers and counters for major operations.
3. Create a benchmark set of internal engineering tasks.
4. Define a scoring rubric for relevance, completeness, compactness, and citation quality.
5. Implement report generation for repeated evaluation runs.
6. Add thresholds to flag regressions in latency or quality.

### Dependencies
- Instrumentation hooks in all runtime features.

### Test Plan
- Unit tests for metric and report aggregation.
- Integration test for benchmark execution pipeline.

### Acceptance Criteria
- Team can measure whether retrieval quality is improving.
- Slow or failing stages are visible in logs and metrics.
- Evaluation can be rerun on the same task set for comparison.

## 12. Feature 10: Configuration, Security, and Runtime Controls

### Objective
Keep the local system predictable, safe, and configurable as it grows.

### Scope
- Application config loading.
- Workspace allowlist.
- Runtime limits.
- Local-only data handling assumptions.

### Main Components
- `ConfigLoader`
- `RuntimePolicy`
- `WorkspaceAccessGuard`

### Detailed Implementation Steps
1. Define config schema for workspace root, database path, GitNexus endpoint, Qwen endpoint, and default limits.
2. Add environment and file-based config loading.
3. Implement workspace allowlist and safe path resolution.
4. Add request-level limits for evidence count, token budget, and timeout.
5. Document local data handling guarantees and future permission model.

### Dependencies
- Shared configuration usage across all features.

### Test Plan
- Unit tests for config validation.
- Negative tests for invalid paths and invalid limits.

### Acceptance Criteria
- System can be configured without code changes.
- Unsafe workspace paths are rejected.
- Runtime limits protect latency and model cost.

## 13. Suggested Delivery Sequence

1. Workspace Discovery
2. Repository Registry and Metadata Store
3. GitNexus Index Management
4. Query Interpretation and Retrieval Planning
5. Evidence Retrieval and Ranking
6. Context Compression with Local Qwen
7. MCP Server and Tool Handlers
8. CLI and Operator Workflows
9. Observability and Evaluation
10. Configuration, Security, and Runtime Controls

## 14. Documentation Deliverables Before Coding

Before implementation starts, produce these design artifacts:
- domain model and DTO definitions
- database schema document
- GitNexus adapter contract
- Qwen prompt specification
- MCP JSON schemas
- benchmark task set
- error handling and fallback matrix
- rollout checklist for local setup

## 15. Definition of Ready

Each feature is ready to implement when:
- scope is approved,
- inputs and outputs are documented,
- dependencies are identified,
- acceptance criteria are defined,
- test approach is agreed,
- open questions are tracked explicitly.

## 16. Supporting Design Documents

- `docs/domain-model-and-dto-spec.md`
- `docs/database-schema.md`
- `docs/gitnexus-adapter-contract.md`
- `docs/qwen-prompt-spec.md`
- `docs/mcp-schemas.md`
- `docs/error-handling-and-fallback-matrix.md`
- `docs/engineering-backlog.md`