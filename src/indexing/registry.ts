import { DatabaseClient } from '../core/database';
import { Repository, IndexRecord, RepositoryStatus } from '../core/domain';
import Database from 'better-sqlite3';

export class RepoRegistry {
  private db: Database.Database;

  constructor(client: DatabaseClient) {
    this.db = client.getDb();
  }

  public upsertRepository(repo: Repository): void {
    const existing = this.getRepositoryByPath(repo.path);
    if (existing) {
      const stmt = this.db.prepare(`
        UPDATE repositories
        SET name = ?, relative_path = ?, workspace_root = ?, branch = ?, head_commit = ?, default_language = ?, language_tags_json = ?, service_tags_json = ?, status = ?, last_scanned_at = ?, last_indexed_at = ?, updated_at = ?
        WHERE path = ?
      `);
      stmt.run(
        repo.name,
        repo.relative_path,
        repo.workspace_root,
        repo.branch || null,
        repo.head_commit || null,
        repo.default_language || null,
        JSON.stringify(repo.language_tags),
        JSON.stringify(repo.service_tags),
        repo.status,
        repo.last_scanned_at || null,
        repo.last_indexed_at || null,
        repo.updated_at,
        repo.path
      );
    } else {
      const stmt = this.db.prepare(`
        INSERT INTO repositories (id, name, path, relative_path, workspace_root, branch, head_commit, default_language, language_tags_json, service_tags_json, status, last_scanned_at, last_indexed_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      stmt.run(
        repo.id,
        repo.name,
        repo.path,
        repo.relative_path,
        repo.workspace_root,
        repo.branch || null,
        repo.head_commit || null,
        repo.default_language || null,
        JSON.stringify(repo.language_tags),
        JSON.stringify(repo.service_tags),
        repo.status,
        repo.last_scanned_at || null,
        repo.last_indexed_at || null,
        repo.created_at,
        repo.updated_at
      );
    }
  }

  public getRepositoryByPath(path: string): Repository | null {
    const row: any = this.db.prepare('SELECT * FROM repositories WHERE path = ?').get(path);
    if (!row) return null;
    return this.mapRowToRepository(row);
  }

  public getRepositoryById(id: string): Repository | null {
    const row: any = this.db.prepare('SELECT * FROM repositories WHERE id = ?').get(id);
    if (!row) return null;
    return this.mapRowToRepository(row);
  }

  public listRepositories(limit: number = 50, filters?: { status?: string; language?: string; service?: string }): Repository[] {
    let query = 'SELECT * FROM repositories WHERE 1=1';
    const params: any[] = [];

    if (filters?.status) {
      query += ' AND status = ?';
      params.push(filters.status);
    }

    query += ' LIMIT ?';
    params.push(limit);

    const rows: any[] = this.db.prepare(query).all(...params);
    return rows.map(r => this.mapRowToRepository(r));
  }

  public upsertIndexRecord(record: IndexRecord): void {
    const existing = this.getIndexRecordById(record.id);
    if (existing) {
      const stmt = this.db.prepare(`
        UPDATE index_records
        SET status = ?, job_id = ?, indexed_revision = ?, started_at = ?, completed_at = ?, error_code = ?, error_message = ?, metadata_json = ?
        WHERE id = ?
      `);
      stmt.run(
        record.status,
        record.job_id || null,
        record.indexed_revision || null,
        record.started_at || null,
        record.completed_at || null,
        record.error_code || null,
        record.error_message || null,
        record.metadata_json,
        record.id
      );
    } else {
      const stmt = this.db.prepare(`
        INSERT INTO index_records (id, repository_id, provider, mode, status, job_id, indexed_revision, requested_at, started_at, completed_at, error_code, error_message, metadata_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      stmt.run(
        record.id,
        record.repository_id,
        record.provider,
        record.mode,
        record.status,
        record.job_id || null,
        record.indexed_revision || null,
        record.requested_at,
        record.started_at || null,
        record.completed_at || null,
        record.error_code || null,
        record.error_message || null,
        record.metadata_json
      );
    }

    if (record.status === 'succeeded') {
      this.db.prepare('UPDATE repositories SET status = ?, last_indexed_at = ? WHERE id = ?')
        .run(RepositoryStatus.indexed, new Date().toISOString(), record.repository_id);
    } else if (record.status === 'failed') {
      this.db.prepare('UPDATE repositories SET status = ? WHERE id = ?')
        .run(RepositoryStatus.failed, record.repository_id);
    } else if (record.status === 'running') {
      this.db.prepare('UPDATE repositories SET status = ? WHERE id = ?')
        .run(RepositoryStatus.indexing, record.repository_id);
    }
  }

  public getIndexRecordById(id: string): IndexRecord | null {
    const row: any = this.db.prepare('SELECT * FROM index_records WHERE id = ?').get(id);
    if (!row) return null;
    return this.mapRowToIndexRecord(row);
  }

  public getLatestIndexRecord(repositoryId: string): IndexRecord | null {
    const row: any = this.db.prepare('SELECT * FROM index_records WHERE repository_id = ? ORDER BY requested_at DESC LIMIT 1').get(repositoryId);
    if (!row) return null;
    return this.mapRowToIndexRecord(row);
  }

  private mapRowToRepository(row: any): Repository {
    return {
      id: row.id,
      name: row.name,
      path: row.path,
      relative_path: row.relative_path,
      workspace_root: row.workspace_root,
      branch: row.branch,
      head_commit: row.head_commit,
      default_language: row.default_language,
      language_tags: JSON.parse(row.language_tags_json),
      service_tags: JSON.parse(row.service_tags_json),
      status: row.status as RepositoryStatus,
      last_scanned_at: row.last_scanned_at,
      last_indexed_at: row.last_indexed_at,
      created_at: row.created_at,
      updated_at: row.updated_at
    };
  }

  private mapRowToIndexRecord(row: any): IndexRecord {
    return {
      id: row.id,
      repository_id: row.repository_id,
      provider: row.provider,
      mode: row.mode,
      status: row.status,
      job_id: row.job_id,
      indexed_revision: row.indexed_revision,
      requested_at: row.requested_at,
      started_at: row.started_at,
      completed_at: row.completed_at,
      error_code: row.error_code,
      error_message: row.error_message,
      metadata_json: row.metadata_json
    };
  }
}
