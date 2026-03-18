import { DatabaseClient } from './src/core/database';
import { WorkspaceScanner } from './src/workspace/scanner';
import { RepoRegistry } from './src/indexing/registry';
import { GitNexusAdapter } from './src/indexing/gitnexus_adapter';
import { QueryParser, RetrievalPlanner } from './src/retrieval/planner';
import { QwenClient } from './src/compression/qwen_client';
import { ToolHandlers } from './src/mcp_tools/handlers';

async function main() {
  const dbClient = new DatabaseClient();
  const scanner = new WorkspaceScanner();
  const registry = new RepoRegistry(dbClient);
  const adapter = new GitNexusAdapter();
  const parser = new QueryParser();
  const planner = new RetrievalPlanner();
  const qwen = new QwenClient();

  const handlers = new ToolHandlers(scanner, registry, adapter, planner, parser, qwen);

  console.log("Testing index_workspace...");
  const resIndex = await handlers.handleIndexWorkspace({ workspace_path: process.cwd(), mode: 'full' });
  console.log("Index Workspace Result:", resIndex.status);

  console.log("Testing find_task_context...");
  const resContext = await handlers.handleFindTaskContext({ task: "Fix the bug in the main page", max_evidence: 10 });
  console.log("Find Task Context Summary:", resContext.data.summary);

  console.log("End-to-end tests completed successfully.");
}

main().catch(console.error);