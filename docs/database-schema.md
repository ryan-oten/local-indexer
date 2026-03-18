# SQLite Database Schema Design

## 1. Purpose

This document defines the initial SQLite schema for repository metadata, indexing lifecycle, query tracing, and evaluation support. The database is intended to store orchestration state, not full code index content.

## 2. Design Principles

- Keep GitNexus as the source of truth for indexed code retrieval.
- Store only local control-plane metadata and diagnostics.
- Use append-friendly history tables for jobs and evaluations.
- Keep schema evolvable through explicit migrations.

## 3. Database Files

- Primary file: `data/local-indexer.db`
- Migration table: `schema_migrations`
- Optional local cache tables may be added after MVP validation.

## 4. Core Tables

### `repositories`
Stores the canonical repository registry.

Columns:
- `id` TEXT PRIMARY KEY
- `name` TEXT NOT NULL
- `path` TEXT NOT NULL UNIQUE
- `relative_path` TEXT NOT NULL
- `workspace_root` TEXT NOT NULL
- `branch` TEXT
- `head_commit` TEXT
- `default_language` TEXT
- `language_tags_json` TEXT NOT NULL DEFAULT '[]'
- `service_tags_json` TEXT NOT NULL DEFAULT '[]'
- `status` TEXT NOT NULL
- `last_scanned_at` TEXT
- `last_indexed_at` TEXT
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL

Indexes:
- `idx_repositories_status` on `status`
- `idx_repositories_branch` on `branch`

### `index_records`
Stores indexing job history and provider metadata.

Columns:
- `id` TEXT PRIMARY KEY
- `repository_id` TEXT NOT NULL
- `provider` TEXT NOT NULL
- `mode` TEXT NOT NULL
- `status` TEXT NOT NULL
- `job_id` TEXT
- `indexed_revision` TEXT
- `requested_at` TEXT NOT NULL
- `started_at` TEXT
- `completed_at` TEXT
- `error_code` TEXT
- `error_message` TEXT
- `metadata_json` TEXT NOT NULL DEFAULT '{}'

Foreign keys:
- `repository_id` references `repositories(id)`

Indexes:
- `idx_index_records_repository_id` on `repository_id`
- `idx_index_records_status` on `status`
- `idx_index_records_requested_at` on `requested_at`

### `query_runs`
Stores retrieval request metadata for debugging and evaluation.

Columns:
- `id` TEXT PRIMARY KEY
- `request_id` TEXT NOT NULL UNIQUE
- `query_text` TEXT NOT NULL
- `intent` TEXT NOT NULL
- `compression_mode` TEXT NOT NULL
- `repo_filter_json` TEXT NOT NULL DEFAULT '[]'
- `language_filter_json` TEXT NOT NULL DEFAULT '[]'
- `service_filter_json` TEXT NOT NULL DEFAULT '[]'
- `status` TEXT NOT NULL
- `requested_at` TEXT NOT NULL
- `completed_at` TEXT
- `warning_count` INTEGER NOT NULL DEFAULT 0
- `error_count` INTEGER NOT NULL DEFAULT 0
- `meta_json` TEXT NOT NULL DEFAULT '{}'

Indexes:
- `idx_query_runs_intent` on `intent`
- `idx_query_runs_requested_at` on `requested_at`

### `evaluation_cases`
Stores benchmark task definitions.

Columns:
- `id` TEXT PRIMARY KEY
- `name` TEXT NOT NULL
- `query_text` TEXT NOT NULL
- `intent` TEXT NOT NULL
- `expected_repo_json` TEXT NOT NULL DEFAULT '[]'
- `expected_file_json` TEXT NOT NULL DEFAULT '[]'
- `expected_symbol_json` TEXT NOT NULL DEFAULT '[]'
- `notes` TEXT
- `created_at` TEXT NOT NULL

### `evaluation_runs`
Stores each execution of the benchmark suite.

Columns:
- `id` TEXT PRIMARY KEY
- `started_at` TEXT NOT NULL
- `completed_at` TEXT
- `status` TEXT NOT NULL
- `meta_json` TEXT NOT NULL DEFAULT '{}'

### `evaluation_results`
Stores per-case scoring for a benchmark run.

Columns:
- `id` TEXT PRIMARY KEY
- `evaluation_run_id` TEXT NOT NULL
- `evaluation_case_id` TEXT NOT NULL
- `request_id` TEXT
- `relevance_score` REAL
- `completeness_score` REAL
- `compactness_score` REAL
- `citation_quality_score` REAL
- `notes` TEXT
- `created_at` TEXT NOT NULL

Foreign keys:
- `evaluation_run_id` references `evaluation_runs(id)`
- `evaluation_case_id` references `evaluation_cases(id)`

## 5. Table Relationships

- One `repositories` row to many `index_records` rows.
- One `evaluation_runs` row to many `evaluation_results` rows.
- One `evaluation_cases` row to many `evaluation_results` rows.
- `query_runs` can optionally be linked to evaluation results through `request_id`.

## 6. Migration Strategy

- Use incremental numbered migrations.
- Never edit previously applied migrations in place.
- Add new nullable columns before introducing stricter constraints.
- Backfill data in migration scripts when introducing required fields.

## 7. Retention Guidance

- Keep `repositories` and latest `index_records` indefinitely.
- Keep full `index_records` history for at least 30 days in MVP.
- Keep `query_runs` for debugging and quality review; optionally prune by age later.
- Keep benchmark cases and evaluation results as long-term historical records.

## 8. Example Read Patterns

- List indexed repos by status.
- Get the latest successful index record for a repo.
- List recent query runs for a specific intent.
- Compare evaluation runs across time.

## 9. Open Questions

- Whether to persist cached compression outputs in SQLite during MVP.
- Whether query-level evidence summaries need their own history table.