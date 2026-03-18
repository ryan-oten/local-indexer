import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

export class DatabaseClient {
  private db: Database.Database;

  constructor(dbPath?: string) {
    if (!dbPath) {
      const dataDir = path.join(process.cwd(), 'data');
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      dbPath = path.join(dataDir, 'local-indexer.db');
    }
    this.db = new Database(dbPath);
    this.initSchema();
  }

  private initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS repositories (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        path TEXT NOT NULL UNIQUE,
        relative_path TEXT NOT NULL,
        workspace_root TEXT NOT NULL,
        branch TEXT,
        head_commit TEXT,
        default_language TEXT,
        language_tags_json TEXT NOT NULL DEFAULT '[]',
        service_tags_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL,
        last_scanned_at TEXT,
        last_indexed_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_repositories_status ON repositories(status);
      CREATE INDEX IF NOT EXISTS idx_repositories_branch ON repositories(branch);

      CREATE TABLE IF NOT EXISTS index_records (
        id TEXT PRIMARY KEY,
        repository_id TEXT NOT NULL,
        provider TEXT NOT NULL,
        mode TEXT NOT NULL,
        status TEXT NOT NULL,
        job_id TEXT,
        indexed_revision TEXT,
        requested_at TEXT NOT NULL,
        started_at TEXT,
        completed_at TEXT,
        error_code TEXT,
        error_message TEXT,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        FOREIGN KEY (repository_id) REFERENCES repositories(id)
      );

      CREATE INDEX IF NOT EXISTS idx_index_records_repository_id ON index_records(repository_id);
      CREATE INDEX IF NOT EXISTS idx_index_records_status ON index_records(status);
      CREATE INDEX IF NOT EXISTS idx_index_records_requested_at ON index_records(requested_at);

      CREATE TABLE IF NOT EXISTS query_runs (
        id TEXT PRIMARY KEY,
        request_id TEXT NOT NULL UNIQUE,
        query_text TEXT NOT NULL,
        intent TEXT NOT NULL,
        compression_mode TEXT NOT NULL,
        repo_filter_json TEXT NOT NULL DEFAULT '[]',
        language_filter_json TEXT NOT NULL DEFAULT '[]',
        service_filter_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL,
        requested_at TEXT NOT NULL,
        completed_at TEXT,
        warning_count INTEGER NOT NULL DEFAULT 0,
        error_count INTEGER NOT NULL DEFAULT 0,
        meta_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE INDEX IF NOT EXISTS idx_query_runs_intent ON query_runs(intent);
      CREATE INDEX IF NOT EXISTS idx_query_runs_requested_at ON query_runs(requested_at);

      CREATE TABLE IF NOT EXISTS evaluation_cases (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        query_text TEXT NOT NULL,
        intent TEXT NOT NULL,
        expected_repo_json TEXT NOT NULL DEFAULT '[]',
        expected_file_json TEXT NOT NULL DEFAULT '[]',
        expected_symbol_json TEXT NOT NULL DEFAULT '[]',
        notes TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS evaluation_runs (
        id TEXT PRIMARY KEY,
        started_at TEXT NOT NULL,
        completed_at TEXT,
        status TEXT NOT NULL,
        meta_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS evaluation_results (
        id TEXT PRIMARY KEY,
        evaluation_run_id TEXT NOT NULL,
        evaluation_case_id TEXT NOT NULL,
        request_id TEXT,
        relevance_score REAL,
        completeness_score REAL,
        compactness_score REAL,
        citation_quality_score REAL,
        notes TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (evaluation_run_id) REFERENCES evaluation_runs(id),
        FOREIGN KEY (evaluation_case_id) REFERENCES evaluation_cases(id)
      );
    `);
  }

  public getDb(): Database.Database {
    return this.db;
  }
}
