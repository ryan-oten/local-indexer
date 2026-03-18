# Local Indexer Project Proposal

## 1. Executive Summary

This project will build a local context intelligence platform for engineering workflows. The system will scan a workspace for Git repositories, index them with GitNexus, retrieve task-relevant code context, compress the evidence with a local Qwen 3.5 9B model, and expose the result through an MCP server for external LLMs such as GPT, Claude, and Gemini.

The primary output is not a chatbot. It is a grounded retrieval and compression service that returns high-quality, citation-aware context packs for software engineering tasks.

## 2. Goals

### Primary Goals
- Discover all Git repositories in the current workspace.
- Index repositories through GitNexus.
- Retrieve relevant files, symbols, and workflow context for a user task.
- Compress retrieved evidence using local Qwen 3.5 9B.
- Expose tool-based access through an MCP server.

### Non-Goals for MVP
- Full autonomous code generation.
- Replacing GitNexus as the indexing engine.
- Building a complex web UI.
- Large-scale distributed indexing infrastructure.

## 3. Core Design Principles

- Grounded first: all summaries must come from retrieved evidence.
- Task-oriented retrieval: optimize for engineering tasks, not generic search.
- Multi-repo aware: treat the workspace as a set of related repositories.
- Compression for upstream LLMs: outputs must be smaller and clearer than raw retrieval.
- Deterministic interfaces: MCP tools should return structured, machine-friendly payloads.

## 4. Technical Architecture Specification

### 4.1 System Actors
1. Workspace Git repositories.
2. GitNexus as indexing and retrieval backend.
3. Local Qwen 3.5 9B as the compression model.
4. External LLM or agent calling MCP tools.

### 4.2 Logical Architecture

#### Workspace Discovery Layer
- Scan the workspace recursively for Git repositories.
- Normalize repository paths and metadata.
- Detect branch, HEAD commit, and indexing scope.

#### Index Management Layer
- Trigger full and incremental indexing jobs through GitNexus.
- Track index status, indexed revision, and failures.
- Provide index health information to callers.

#### Retrieval Orchestrator
- Accept a task query from the caller.
- Classify task intent such as bug fix, feature work, architecture discovery, or workflow tracing.
- Expand the query into retrieval strategies.
- Collect and rerank relevant results from GitNexus.

#### Context Compression Layer
- Send retrieved evidence to local Qwen 3.5 9B.
- Generate a compact, structured, citation-aware context pack.
- Separate facts from uncertain inferences.

#### MCP API Layer
- Expose tool-based access for indexing, retrieval, and workflow tracing.
- Validate request schema and enforce limits.
- Return structured responses optimized for upstream LLMs.

#### Observability and Evaluation Layer
- Measure indexing duration, retrieval latency, compression latency, and total request time.
- Track query usefulness, evidence count, and token reduction.
- Support a benchmark suite of real engineering tasks.

### 4.3 Runtime Flows

#### Flow A: Workspace Indexing
1. Scan workspace for Git repositories.
2. Register metadata in a local store.
3. Submit repositories to GitNexus for indexing.
4. Persist indexing status and revision metadata.

#### Flow B: Task Context Retrieval
1. Receive a task description.
2. Parse and classify the query intent.
3. Retrieve files, symbols, and chunks from GitNexus.
4. Rerank and group the retrieved evidence.
5. Compress the result with Qwen.
6. Return a structured context pack through MCP.

#### Flow C: Workflow Tracing
1. Receive a workflow-oriented query.
2. Prioritize entrypoints, orchestrators, configs, and tests.
3. Build a likely execution or data flow summary.
4. Return the trace with citations and uncertainty notes.

### 4.4 Core Components
- `workspace_scanner`: discovers Git repositories.
- `repo_registry`: stores repo metadata and index status.
- `gitnexus_adapter`: isolates integration with GitNexus.
- `index_manager`: coordinates indexing lifecycle.
- `query_parser`: extracts intent and entities from tasks.
- `retrieval_planner`: chooses retrieval strategy.
- `result_ranker`: improves relevance and diversity of evidence.
- `qwen_client`: handles local model inference.
- `context_compressor`: produces the final context pack.
- `mcp_server`: exposes tools for external callers.
- `evaluation_runner`: benchmarks system quality.

### 4.5 Data Model

#### Repository
- `id`
- `name`
- `path`
- `branch`
- `head_commit`
- `language_tags`
- `service_tags`
- `status`

#### IndexRecord
- `repository_id`
- `index_provider`
- `indexed_revision`
- `indexed_at`
- `index_status`
- `error_message`

#### RetrievedEvidence
- `repository`
- `file_path`
- `symbol_name`
- `chunk_text`
- `score`
- `retrieval_method`
- `start_line`
- `end_line`

#### ContextPack
- `summary`
- `relevant_repositories`
- `relevant_files`
- `relevant_symbols`
- `workflow_notes`
- `citations`
- `uncertainties`
- `confidence_score`

### 4.6 Storage Recommendation
- Use SQLite for local metadata, evaluation data, and optional cache.
- Treat GitNexus as the source of truth for indexed code retrieval.
- Keep only orchestration metadata locally.

### 4.7 Failure Handling
- If GitNexus is unavailable, return index health and retry guidance.
- If Qwen is unavailable, return raw ranked evidence with a deterministic fallback summary.
- If a query is ambiguous, return partial context plus clarification suggestions.

## 5. Recommended Repository Structure

```text
apps/
  mcp_server/
  index_worker/
  cli/
packages/
  core/
  workspace/
  indexing/
  retrieval/
  compression/
  mcp_tools/
  evaluation/
  observability/
configs/
  prompts/
  app/
scripts/
tests/
  unit/
  integration/
  e2e/
  fixtures/
docs/
  architecture/
  api/
  evaluation/
data/
```

### Folder Responsibilities
- `apps/mcp_server`: MCP bootstrap, transport wiring, tool registration.
- `apps/index_worker`: background indexing and scheduled reindexing.
- `apps/cli`: local admin commands such as scan, index, and evaluation.
- `packages/core`: shared domain models and DTOs.
- `packages/workspace`: workspace scanning and repo discovery.
- `packages/indexing`: repo registry, index manager, and GitNexus integration.
- `packages/retrieval`: query parsing, retrieval planning, and reranking.
- `packages/compression`: Qwen client, prompt templates, and context building.
- `packages/mcp_tools`: MCP schemas and tool handlers.
- `packages/evaluation`: benchmark tasks and scoring.
- `packages/observability`: logging, metrics, and tracing helpers.

## 6. MCP API and Tool Schema Proposal

### 6.1 Shared Response Envelope
All MCP tools should return:
- `status`
- `request_id`
- `timestamp`
- `data`
- `warnings`
- `errors`
- `meta`

### 6.2 Tool: `index_workspace`

#### Purpose
Discover and index all Git repositories in the workspace.

#### Input
- `workspace_path` optional
- `mode`: `full` or `incremental`
- `repo_globs` optional
- `force` optional boolean

#### Output
- discovered repositories
- indexing jobs submitted
- per-repo status
- failures if any

### 6.3 Tool: `list_repositories`

#### Purpose
List discovered or indexed repositories and metadata.

#### Input
- `status_filter` optional
- `language_filter` optional
- `service_tag` optional
- `limit` optional

#### Output
- repository list
- branch
- head commit
- last indexed time
- index status

### 6.4 Tool: `reindex_repository`

#### Purpose
Reindex a single repository.

#### Input
- `repository_id` or `repository_path`
- `mode`: `full` or `incremental`
- `force` optional boolean

#### Output
- repository metadata
- previous revision
- new indexing status

### 6.5 Tool: `find_task_context`

#### Purpose
Primary retrieval tool for software engineering tasks.

#### Input
- `task`
- `repo_filters` optional
- `language_filters` optional
- `service_filters` optional
- `max_evidence` optional
- `max_response_tokens` optional
- `include_raw_evidence` optional
- `compression_mode`: `compact`, `balanced`, or `detailed`

#### Output
- `task_interpretation`
- `summary`
- `relevant_repositories`
- `relevant_files`
- `relevant_symbols`
- `workflow_notes`
- `citations`
- `uncertainties`
- `confidence_score`
- optional `raw_evidence`

### 6.6 Tool: `get_symbol_context`

#### Purpose
Return focused context for a function, class, module, or symbol.

#### Input
- `symbol_name`
- `repo_filters` optional
- `language_filters` optional
- `include_related_symbols` optional
- `max_results` optional

#### Output
- matched symbols
- definitions
- related files
- usage hints
- summary
- citations

### 6.7 Tool: `trace_workflow`

#### Purpose
Trace likely execution or data flow across repositories or services.

#### Input
- `workflow_query`
- `repo_filters` optional
- `entrypoint_hint` optional
- `depth` optional
- `include_configs` optional
- `include_tests` optional

#### Output
- likely entrypoints
- ordered workflow steps
- involved repositories, files, and symbols
- config and dependency notes
- uncertainties
- citations

### 6.8 Tool: `summarize_repository`

#### Purpose
Provide a concise overview of a repository.

#### Input
- `repository_id` or `repository_path`
- `include_entrypoints` optional
- `include_dependencies` optional

#### Output
- repository purpose
- important directories
- main entrypoints
- key configs
- service boundaries
- citations

### 6.9 Citation Schema
Each citation should include:
- `repository`
- `file_path`
- `symbol_name` optional
- `start_line` optional
- `end_line` optional
- `excerpt`
- `score`
- `retrieval_method`

### 6.10 Response Modes
- `compact`: small handoff for outer LLMs.
- `balanced`: default summary plus key workflow context.
- `detailed`: richer evidence for deeper analysis.

## 7. Recommended MVP Scope

Build the first version with:
- workspace Git repo discovery
- GitNexus full indexing
- one primary retrieval flow
- Qwen-based context compression
- MCP server with core retrieval tools
- SQLite metadata store

## 8. Success Criteria

The MVP is successful if it:
- finds relevant code context for common engineering tasks,
- returns citation-grounded summaries,
- reduces context size for upstream LLMs,
- supports multi-repo understanding,
- is trusted by engineers more than naive semantic search alone.

## 9. Recommended Next Deliverables

After this proposal, the next implementation artifacts should be:
1. domain model and DTO definitions,
2. JSON schema for MCP tools,
3. starter repository scaffold,
4. week-by-week engineering backlog.

## 10. Related Planning Documents

- Detailed feature implementation plan: `docs/implementation-plan.md`
- Domain model and DTO spec: `docs/domain-model-and-dto-spec.md`
- SQLite schema design: `docs/database-schema.md`
- GitNexus adapter contract: `docs/gitnexus-adapter-contract.md`
- Qwen prompt specification: `docs/qwen-prompt-spec.md`
- MCP schema guide: `docs/mcp-schemas.md`
- Error handling and fallback matrix: `docs/error-handling-and-fallback-matrix.md`
- Engineering backlog: `docs/engineering-backlog.md`