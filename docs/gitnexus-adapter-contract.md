# GitNexus Adapter Contract

## 1. Purpose

This document defines the local abstraction around GitNexus so the rest of the system can remain provider-agnostic. The adapter is responsible for indexing operations, search operations, health checks, and response normalization.

## 2. Design Goals

- Isolate GitNexus-specific payloads and terminology.
- Return normalized application-level objects.
- Surface retryable versus terminal failures clearly.
- Keep operations idempotent where possible.

## 3. Adapter Interface

### `health_check()`
Purpose:
- Validate that GitNexus is reachable and ready.

Returns:
- availability state
- version or provider metadata if available
- latency measurement

### `submit_index(request)`
Purpose:
- Start a full or incremental indexing job for a repository.

Request fields:
- `repository_id`
- `repository_name`
- `repository_path`
- `mode`
- `head_commit`
- `force`

Normalized response:
- `job_id`
- `status`
- `provider_revision`
- `submitted_at`
- `metadata`

### `get_index_status(job_id)`
Purpose:
- Query the current state of an indexing job.

Normalized response:
- `job_id`
- `status`
- `started_at`
- `completed_at`
- `indexed_revision`
- `error_code`
- `error_message`
- `metadata`

### `search(request)`
Purpose:
- Execute a retrieval request against indexed repositories.

Request fields:
- `query_text`
- `repo_filters`
- `language_filters`
- `search_modes`
- `max_results`
- `include_symbols`
- `include_chunks`
- `include_paths`

Normalized response:
- `results`: array of normalized evidence candidates
- `provider_query_id`
- `latency_ms`
- `truncated`
- `metadata`

### `get_symbol_matches(request)`
Purpose:
- Perform focused symbol retrieval when symbol lookup is the primary intent.

Request fields:
- `symbol_name`
- `repo_filters`
- `language_filters`
- `include_related_symbols`
- `max_results`

### `list_indexed_repositories()`
Purpose:
- Return provider-visible repository indexing state when reconciliation is needed.

## 4. Normalized Result Shape

Each search result returned by the adapter should include:
- `repository`
- `file_path`
- `symbol_name?`
- `symbol_kind?`
- `chunk_text?`
- `start_line?`
- `end_line?`
- `score`
- `retrieval_method`
- `provider_metadata`

## 5. Timeouts and Retries

- Health check timeout: short and strict.
- Search timeout: moderate, configurable.
- Index status polling timeout: small and repeatable.
- Retry only transient failures such as connection resets, 5xx provider errors, or throttling.
- Never retry invalid request payloads without modification.

## 6. Idempotency Rules

- `submit_index` should be safe to retry if the provider supports idempotent job submission.
- Repeated requests for the same repo and revision should not create uncontrolled duplicate work.
- Search methods are read-only and naturally idempotent.

## 7. Error Mapping

Map provider failures into local error categories:
- `GITNEXUS_UNAVAILABLE`
- `GITNEXUS_TIMEOUT`
- `GITNEXUS_AUTH_ERROR`
- `GITNEXUS_INVALID_REQUEST`
- `GITNEXUS_INDEX_NOT_READY`
- `GITNEXUS_UNKNOWN_ERROR`

Each mapped error should include:
- machine-readable code
- human-readable message
- retryable flag
- raw provider details in metadata

## 8. Contract Validation Checklist

- Can the adapter detect provider readiness?
- Can it submit and monitor index jobs?
- Can it return normalized evidence for both task and symbol retrieval?
- Can it distinguish empty results from provider errors?
- Can it preserve provider metadata for debugging without leaking it into core DTOs?

## 9. Open Questions

- Exact GitNexus search modes and score semantics.
- Whether GitNexus exposes workflow or graph primitives directly.
- Whether provider-side pagination requires local continuation handling.