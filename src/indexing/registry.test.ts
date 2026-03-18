import { RepoRegistry } from './registry';
import { DatabaseClient } from '../core/database';
import { Repository, RepositoryStatus, IndexRecord, IndexMode, IndexJobStatus } from '../core/domain';
import crypto from 'crypto';

describe('RepoRegistry', () => {
  let client: DatabaseClient;
  let registry: RepoRegistry;

  beforeAll(() => {
    // SQLite in memory database
    client = new DatabaseClient(':memory:');
    registry = new RepoRegistry(client);
  });

  afterAll(() => {
    client.getDb().close();
  });

  it('should upsert and retrieve a repository', () => {
    const repoId = crypto.randomUUID();
    const repo: Repository = {
      id: repoId,
      name: 'test-repo',
      path: '/path/to/test-repo',
      relative_path: 'test-repo',
      workspace_root: '/path/to',
      language_tags: ['ts'],
      service_tags: [],
      status: RepositoryStatus.discovered,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    registry.upsertRepository(repo);

    const fetched = registry.getRepositoryById(repoId);
    expect(fetched).toBeDefined();
    expect(fetched!.name).toBe('test-repo');
    expect(fetched!.language_tags).toEqual(['ts']);

    // Update repository
    repo.status = RepositoryStatus.indexing;
    registry.upsertRepository(repo);

    const updated = registry.getRepositoryByPath('/path/to/test-repo');
    expect(updated).toBeDefined();
    expect(updated!.status).toBe(RepositoryStatus.indexing);
  });

  it('should list repositories with filters', () => {
    const repo1Id = crypto.randomUUID();
    registry.upsertRepository({
      id: repo1Id,
      name: 'failed-repo',
      path: '/path/to/failed-repo',
      relative_path: 'failed-repo',
      workspace_root: '/path/to',
      language_tags: [],
      service_tags: [],
      status: RepositoryStatus.failed,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    const repos = registry.listRepositories(10, { status: RepositoryStatus.failed });
    expect(repos.length).toBe(1);
    expect(repos[0].name).toBe('failed-repo');
  });

  it('should upsert and retrieve index records and update repo status', () => {
    const repoId = crypto.randomUUID();
    registry.upsertRepository({
      id: repoId,
      name: 'index-repo',
      path: '/path/to/index-repo',
      relative_path: 'index-repo',
      workspace_root: '/path/to',
      language_tags: [],
      service_tags: [],
      status: RepositoryStatus.discovered,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    const recordId = crypto.randomUUID();
    const record: IndexRecord = {
      id: recordId,
      repository_id: repoId,
      provider: 'gitnexus',
      mode: IndexMode.full,
      status: IndexJobStatus.succeeded,
      requested_at: new Date().toISOString(),
      metadata_json: '{}'
    };

    registry.upsertIndexRecord(record);

    const fetchedRecord = registry.getIndexRecordById(recordId);
    expect(fetchedRecord).toBeDefined();
    expect(fetchedRecord!.status).toBe(IndexJobStatus.succeeded);

    // Repo status should have been updated to 'indexed'
    const fetchedRepo = registry.getRepositoryById(repoId);
    expect(fetchedRepo!.status).toBe(RepositoryStatus.indexed);
  });
});
