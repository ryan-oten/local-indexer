import { DatabaseClient } from './core/database';
import { WorkspaceScanner } from './workspace/scanner';
import { RepoRegistry } from './indexing/registry';
import { GitNexusAdapter } from './indexing/gitnexus_adapter';
import { QueryParser, RetrievalPlanner } from './retrieval/planner';
import { QwenClient } from './compression/qwen_client';
import { ToolHandlers } from './mcp_tools/handlers';
import path from 'path';
import fs from 'fs';

const fixtureRoot = path.resolve(process.cwd(), 'test-fixtures-e2e');
const repoRoot = path.join(fixtureRoot, 'dummy-repo');
const gitDir = path.join(repoRoot, '.git');
const dummyFile = path.join(repoRoot, 'index.js');

describe('Local Indexer MVP E2E', () => {
  let handlers: ToolHandlers;
  let client: DatabaseClient;
  let originalFetch: typeof fetch;

  beforeAll(() => {
    // Setup dummy test fixture dynamically
    if (!fs.existsSync(gitDir)) {
      fs.mkdirSync(gitDir, { recursive: true });
    }
    fs.writeFileSync(dummyFile, 'const test = 1;');

    // Mock global.fetch for GitNexus HTTP integration
    originalFetch = global.fetch;
    global.fetch = jest.fn((url, options) => {
      const urlStr = url.toString();
      if (urlStr.endsWith('/api/index/jobs')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            job_id: 'mock-job-id',
            status: 'succeeded',
            submitted_at: new Date().toISOString()
          })
        } as Response);
      }
      if (urlStr.endsWith('/api/search')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            results: [{
              repository: 'mock-repo',
              file_path: 'src/mock.ts',
              chunk_text: `// Mock evidence for query\nfunction mock() {}`,
              score: 0.95,
              retrieval_method: 'semantic'
            }],
            query_id: 'mock-query-id',
            truncated: false,
            metadata: {}
          })
        } as Response);
      }
      if (urlStr.endsWith('/api/search/symbols')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            results: [{
              repository: 'mock-repo',
              file_path: 'src/mock.ts',
              symbol_name: 'mock',
              symbol_kind: 'function',
              chunk_text: `function mock() {}`,
              score: 0.99
            }]
          })
        } as Response);
      }
      return Promise.reject(new Error(`Unhandled mock URL: ${urlStr}`));
    });

    // Init app
    client = new DatabaseClient(':memory:');
    const scanner = new WorkspaceScanner();
    const registry = new RepoRegistry(client);
    const adapter = new GitNexusAdapter();
    const parser = new QueryParser();
    const planner = new RetrievalPlanner();
    const qwen = new QwenClient();

    handlers = new ToolHandlers(scanner, registry, adapter, planner, parser, qwen);
  });

  afterAll(() => {
    global.fetch = originalFetch;
    client.getDb().close();
    if (fs.existsSync(fixtureRoot)) {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it('should successfully index a small project and retrieve data effectively', async () => {
    // 1. Index the workspace (dummy repo)
    const indexResponse = await handlers.handleIndexWorkspace({ workspace_path: fixtureRoot, mode: 'full' });
    expect(indexResponse.status).toBe('ok');
    expect(indexResponse.data.repositories.length).toBeGreaterThan(0);

    const indexedRepo = indexResponse.data.repositories.find((r: any) => r.name === 'dummy-repo');
    expect(indexedRepo).toBeDefined();

    // 2. Query task context (which simulates GitNexus retrieval and Qwen compression)
    const taskResponse = await handlers.handleFindTaskContext({
      task: 'summarize the dummy repository index file',
      max_evidence: 10
    });

    expect(taskResponse.status).toBe('ok');

    // Validate output properties
    const data = taskResponse.data;
    expect(data.task_interpretation).toContain('intent repository_summary');
    expect(data.summary).toContain('Deterministic fallback summary');

    // Validate evidence citations coming from mocked gitnexus adapter
    expect(data.citations).toBeDefined();
    expect(data.citations.length).toBeGreaterThan(0);
    expect(data.citations[0].file_path).toBe('src/mock.ts');
    expect(data.citations[0].excerpt).toContain('Mock evidence');

    // 3. Test symbol lookup
    const symbolResponse = await handlers.handleGetSymbolContext({
      symbol_name: 'mock',
      max_results: 5
    });

    expect(symbolResponse.status).toBe('ok');
    expect(symbolResponse.data.symbol_name).toBe('mock');
    expect(symbolResponse.data.matches.length).toBeGreaterThan(0);
    expect(symbolResponse.data.citations[0].excerpt).toContain('function mock() {}');
  });
});
