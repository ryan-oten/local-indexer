# Error Handling and Fallback Matrix

## 1. Purpose

This document defines expected failures, caller-visible behavior, internal mitigation, and fallback strategy for the local indexer system.

## 2. Error Handling Principles

- Return structured errors with machine-readable codes.
- Distinguish retryable and terminal failures.
- Prefer degraded useful output over hard failure when safe.
- Preserve observability context for debugging.

## 3. Shared Error Envelope

Every MCP error response should include:
- `status = error`
- `request_id`
- `errors[]`
- `warnings[]`
- `meta`

Each error item should include:
- `code`
- `message`
- `retryable`
- `details`

## 4. Failure Matrix

| Failure | Detection | Caller Response | Internal Action | Retryable | Fallback |
|---|---|---|---|---|---|
| Workspace path invalid | path validation fails | validation error | log request failure | no | none |
| Repo scan permission denied | filesystem access error | partial success with warning | skip repo and continue scan | no | continue with accessible repos |
| Broken Git metadata | Git command or parser error | warning on affected repo | mark repo as failed discovery | no | keep repo excluded until fixed |
| SQLite unavailable | connection open fails | tool error | stop request and log critical state | yes | none for write paths |
| Migration failure | migration runner error | startup error | halt app initialization | no | none |
| GitNexus unavailable | health check or request connection failure | error or warning depending on scope | record provider outage | yes | if cached metadata exists, return limited repo info only |
| GitNexus search timeout | request timeout | warning or error | stop retrieval step | yes | return partial evidence if already collected |
| GitNexus index not ready | provider status indicates stale index | warning | suggest reindex | yes | return metadata without compressed context if evidence is empty |
| Qwen unavailable | runtime health check fails | warning | use deterministic summarizer | yes | return fallback summary |
| Qwen invalid output | parser or schema validation fails | warning | discard invalid model output | yes | deterministic summarizer |
| Query ambiguous | ambiguity detection triggered | success with warning | include follow-up questions | no | partial retrieval with low confidence |
| No evidence found | empty retrieval set | success with warning | record no-hit query | no | return guidance for refining query |
| Evidence too large | token budget exceeded | success with warning | trim evidence by ranking | no | compact summary with truncation metadata |
| MCP schema validation error | request validation fails | validation error | no downstream execution | no | none |

## 5. Fallback Priority

1. Full normal path: retrieval plus Qwen compression.
2. Retrieval plus deterministic summary if Qwen fails.
3. Repository metadata only if retrieval backend is unavailable but registry is available.
4. Structured hard error if core dependencies are unavailable and no safe degraded mode exists.

## 6. Warning Code Suggestions

- `PARTIAL_SCAN`
- `INDEX_STALE`
- `QWEN_FALLBACK_USED`
- `QUERY_AMBIGUOUS`
- `NO_EVIDENCE_FOUND`
- `RESULT_TRUNCATED`

## 7. Error Code Suggestions

- `INVALID_REQUEST`
- `WORKSPACE_ACCESS_DENIED`
- `DATABASE_UNAVAILABLE`
- `MIGRATION_FAILED`
- `GITNEXUS_UNAVAILABLE`
- `GITNEXUS_TIMEOUT`
- `INDEX_NOT_READY`
- `QWEN_UNAVAILABLE`
- `QWEN_INVALID_OUTPUT`
- `INTERNAL_ERROR`

## 8. Operational Guidance

- Log provider outage events once per window to avoid noise.
- Attach request IDs to every downstream operation.
- Capture enough metadata to reproduce failures without storing excessive raw content.

## 9. Open Questions

- Whether deterministic summaries should be cached.
- How long partial-failure events should be retained for troubleshooting.