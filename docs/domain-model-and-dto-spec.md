# Domain Model and DTO Specification

## 1. Purpose

This document defines the core domain entities, value objects, enums, and transport DTOs for the local indexer system. The goal is to stabilize boundaries between workspace discovery, indexing, retrieval, compression, and MCP delivery before implementation begins.

## 2. Modeling Principles

- Keep domain entities independent from external providers.
- Separate persistent models from request or response DTOs.
- Preserve evidence lineage from GitNexus retrieval through Qwen compression.
- Prefer explicit enums over free-form strings for workflow-critical states.
- Keep MCP transport envelopes stable even if internal models evolve.

## 3. Core Enums

### `RepositoryStatus`
- `discovered`
- `indexing`
- `indexed`
- `stale`
- `failed`
- `disabled`

### `IndexMode`
- `full`
- `incremental`

### `IndexJobStatus`
- `queued`
- `running`
- `succeeded`
- `failed`
- `cancelled`

### `QueryIntent`
- `task_context`
- `symbol_lookup`
- `workflow_trace`
- `repository_summary`
- `architecture_discovery`
- `bug_investigation`

### `RetrievalMethod`
- `semantic`
- `keyword`
- `symbol`
- `path_hint`
- `graph_expansion`
- `heuristic_boost`

### `CompressionMode`
- `compact`
- `balanced`
- `detailed`

### `ConfidenceLevel`
- `low`
- `medium`
- `high`

## 4. Persistent Domain Entities

### `Repository`
Represents a Git repository discovered in the workspace.

Fields:
- `id`: stable internal identifier
- `name`: repository display name
- `path`: absolute normalized path
- `relative_path`: path relative to workspace root
- `workspace_root`: normalized workspace root
- `branch`: current branch name
- `head_commit`: current HEAD commit SHA
- `default_language`: primary language if known
- `language_tags`: list of detected languages
- `service_tags`: optional domain or service tags
- `status`: `RepositoryStatus`
- `last_scanned_at`
- `last_indexed_at`
- `created_at`
- `updated_at`

Rules:
- `path` must be unique.
- `head_commit` may be null before Git metadata is resolved.
- `service_tags` should be curated or inferred, never required for MVP.

### `IndexRecord`
Tracks the state of indexing for a repository.

Fields:
- `id`
- `repository_id`
- `provider`: expected value `gitnexus`
- `mode`: `IndexMode`
- `status`: `IndexJobStatus`
- `job_id`: provider job identifier if available
- `indexed_revision`: commit SHA or provider revision token
- `requested_at`
- `started_at`
- `completed_at`
- `error_code`
- `error_message`
- `metadata_json`: provider-specific diagnostics

Rules:
- One repository can have many index records.
- The latest successful record defines the active indexed revision.

### `QueryRun`
Represents a retrieval request submitted by a caller.

Fields:
- `id`
- `request_id`
- `query_text`
- `intent`: `QueryIntent`
- `compression_mode`: `CompressionMode`
- `repo_filter_json`
- `language_filter_json`
- `service_filter_json`
- `status`
- `requested_at`
- `completed_at`
- `warning_count`
- `error_count`
- `meta_json`

### `EvaluationCase`
Stores a benchmark case used for quality measurement.

Fields:
- `id`
- `name`
- `query_text`
- `intent`
- `expected_repo_json`
- `expected_file_json`
- `expected_symbol_json`
- `notes`
- `created_at`

## 5. Runtime Value Objects

### `ParsedQuery`
Structured understanding of a user request.

Fields:
- `raw_query`
- `intent`
- `entities`: service names, symbols, config names, endpoints, business terms
- `repo_filters`
- `language_filters`
- `service_filters`
- `ambiguity_notes`
- `suggested_follow_up_questions`

### `RetrievalPlan`
Execution plan for evidence retrieval.

Fields:
- `intent`
- `strategies`: ordered list of retrieval methods
- `repo_scope`
- `language_scope`
- `max_evidence`
- `max_chunks_per_repo`
- `boost_entrypoints`
- `boost_tests`
- `include_configs`
- `include_related_symbols`

### `RetrievedEvidence`
Canonical evidence item normalized from GitNexus responses.

Fields:
- `repository`
- `file_path`
- `symbol_name`
- `symbol_kind`
- `chunk_text`
- `start_line`
- `end_line`
- `score`
- `retrieval_method`
- `provider_metadata`

Rules:
- `chunk_text` should remain unchanged from provider output except safe trimming.
- `score` must be normalized to a documented range.

### `EvidenceGroup`
Represents grouped evidence for summarization.

Fields:
- `group_id`
- `group_label`
- `repository`
- `role`: entrypoint, orchestrator, config, test, helper, contract
- `evidence_items`
- `group_score`

### `ContextPack`
Final high-signal context bundle returned to the caller.

Fields:
- `task_interpretation`
- `summary`
- `top_components`
- `relevant_repositories`
- `relevant_files`
- `relevant_symbols`
- `workflow_notes`
- `important_configs`
- `uncertainties`
- `suggested_follow_up_queries`
- `citations`
- `confidence_score`
- `confidence_level`

## 6. MCP Request DTOs

### `IndexWorkspaceRequest`
- `workspace_path?`
- `mode?`
- `repo_globs?`
- `force?`

### `ListRepositoriesRequest`
- `status_filter?`
- `language_filter?`
- `service_tag?`
- `limit?`

### `ReindexRepositoryRequest`
- `repository_id?`
- `repository_path?`
- `mode?`
- `force?`

Validation rule: exactly one of `repository_id` or `repository_path` must be present.

### `FindTaskContextRequest`
- `task`
- `repo_filters?`
- `language_filters?`
- `service_filters?`
- `max_evidence?`
- `max_response_tokens?`
- `include_raw_evidence?`
- `compression_mode?`

### `GetSymbolContextRequest`
- `symbol_name`
- `repo_filters?`
- `language_filters?`
- `include_related_symbols?`
- `max_results?`

### `TraceWorkflowRequest`
- `workflow_query`
- `repo_filters?`
- `entrypoint_hint?`
- `depth?`
- `include_configs?`
- `include_tests?`

### `SummarizeRepositoryRequest`
- `repository_id?`
- `repository_path?`
- `include_entrypoints?`
- `include_dependencies?`

## 7. Shared MCP Response DTOs

### `ToolResponseEnvelope<T>`
- `status`: `ok` or `error`
- `request_id`
- `timestamp`
- `data`: generic payload
- `warnings`: array of warning items
- `errors`: array of error items
- `meta`: timing, counts, truncation, model information

### `WarningItem`
- `code`
- `message`
- `details?`

### `ErrorItem`
- `code`
- `message`
- `retryable`
- `details?`

### `Citation`
- `repository`
- `file_path`
- `symbol_name?`
- `start_line?`
- `end_line?`
- `excerpt`
- `score`
- `retrieval_method`

## 8. DTO Mapping Rules

- Database entities should not be returned directly from MCP handlers.
- `RetrievedEvidence` must map into `Citation` without losing file and line information.
- `ContextPack` is the source for `find_task_context` response payloads.
- Provider-specific fields belong in metadata objects, not primary DTOs.

## 9. Open Questions

- Whether `service_tags` are manually configured or inferred.
- Whether query intent is fully deterministic or partially model-assisted.
- Whether provider score normalization should be global or retrieval-method-specific.