import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';

import { DatabaseClient } from './core/database';
import { WorkspaceScanner } from './workspace/scanner';
import { RepoRegistry } from './indexing/registry';
import { GitNexusAdapter } from './indexing/gitnexus_adapter';
import { QueryParser, RetrievalPlanner } from './retrieval/planner';
import { QwenClient } from './compression/qwen_client';
import { ToolHandlers } from './mcp_tools/handlers';
import * as schemas from './mcp_tools/schemas';

const dbClient = new DatabaseClient();
const scanner = new WorkspaceScanner();
const registry = new RepoRegistry(dbClient);
const adapter = new GitNexusAdapter();
const parser = new QueryParser();
const planner = new RetrievalPlanner();
const qwen = new QwenClient();

const handlers = new ToolHandlers(scanner, registry, adapter, planner, parser, qwen);

class LocalIndexerServer {
  private server: Server;

  constructor() {
    this.server = new Server(
      {
        name: 'local-indexer',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupToolHandlers();

    // Error handling
    this.server.onerror = (error) => console.error('[MCP Error]', error);
    process.on('SIGINT', async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  private setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: 'index_workspace',
          description: 'Discover and index all Git repositories in the workspace.',
          inputSchema: {
            type: 'object',
            properties: {
              workspace_path: { type: 'string' },
              mode: { type: 'string', enum: ['full', 'incremental'] },
              repo_globs: { type: 'array', items: { type: 'string' } },
              force: { type: 'boolean' }
            }
          }
        },
        {
          name: 'list_repositories',
          description: 'List discovered or indexed repositories and metadata.',
          inputSchema: {
            type: 'object',
            properties: {
              status_filter: { type: 'string' },
              language_filter: { type: 'string' },
              service_tag: { type: 'string' },
              limit: { type: 'integer' }
            }
          }
        },
        {
          name: 'reindex_repository',
          description: 'Reindex a single repository.',
          inputSchema: {
            type: 'object',
            properties: {
              repository_id: { type: 'string' },
              repository_path: { type: 'string' },
              mode: { type: 'string', enum: ['full', 'incremental'] },
              force: { type: 'boolean' }
            }
          }
        },
        {
          name: 'find_task_context',
          description: 'Primary retrieval tool for software engineering tasks.',
          inputSchema: {
            type: 'object',
            properties: {
              task: { type: 'string' },
              repo_filters: { type: 'array', items: { type: 'string' } },
              language_filters: { type: 'array', items: { type: 'string' } },
              service_filters: { type: 'array', items: { type: 'string' } },
              max_evidence: { type: 'integer' },
              max_response_tokens: { type: 'integer' },
              include_raw_evidence: { type: 'boolean' },
              compression_mode: { type: 'string', enum: ['compact', 'balanced', 'detailed'] }
            },
            required: ['task']
          }
        },
        {
          name: 'get_symbol_context',
          description: 'Return focused context for a function, class, module, or symbol.',
          inputSchema: {
            type: 'object',
            properties: {
              symbol_name: { type: 'string' },
              repo_filters: { type: 'array', items: { type: 'string' } },
              language_filters: { type: 'array', items: { type: 'string' } },
              include_related_symbols: { type: 'boolean' },
              max_results: { type: 'integer' }
            },
            required: ['symbol_name']
          }
        },
        {
          name: 'trace_workflow',
          description: 'Trace likely execution or data flow across repositories or services.',
          inputSchema: {
            type: 'object',
            properties: {
              workflow_query: { type: 'string' },
              repo_filters: { type: 'array', items: { type: 'string' } },
              entrypoint_hint: { type: 'string' },
              depth: { type: 'integer' },
              include_configs: { type: 'boolean' },
              include_tests: { type: 'boolean' }
            },
            required: ['workflow_query']
          }
        },
        {
          name: 'summarize_repository',
          description: 'Provide a concise overview of a repository.',
          inputSchema: {
            type: 'object',
            properties: {
              repository_id: { type: 'string' },
              repository_path: { type: 'string' },
              include_entrypoints: { type: 'boolean' },
              include_dependencies: { type: 'boolean' }
            }
          }
        }
      ]
    }));

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      try {
        switch (request.params.name) {
          case 'index_workspace':
            if (!schemas.isIndexWorkspaceRequest(request.params.arguments)) {
              throw new McpError(ErrorCode.InvalidParams, 'Invalid index_workspace args');
            }
            return {
              content: [{ type: 'text', text: JSON.stringify(await handlers.handleIndexWorkspace(request.params.arguments)) }]
            };
          case 'list_repositories':
            if (!schemas.isListRepositoriesRequest(request.params.arguments)) {
              throw new McpError(ErrorCode.InvalidParams, 'Invalid list_repositories args');
            }
            return {
              content: [{ type: 'text', text: JSON.stringify(await handlers.handleListRepositories(request.params.arguments)) }]
            };
          case 'reindex_repository':
            if (!schemas.isReindexRepositoryRequest(request.params.arguments)) {
              throw new McpError(ErrorCode.InvalidParams, 'Invalid reindex_repository args');
            }
            return {
              content: [{ type: 'text', text: JSON.stringify(await handlers.handleReindexRepository(request.params.arguments)) }]
            };
          case 'find_task_context':
            if (!schemas.isFindTaskContextRequest(request.params.arguments)) {
              throw new McpError(ErrorCode.InvalidParams, 'Invalid find_task_context args');
            }
            return {
              content: [{ type: 'text', text: JSON.stringify(await handlers.handleFindTaskContext(request.params.arguments)) }]
            };
          case 'get_symbol_context':
            if (!schemas.isGetSymbolContextRequest(request.params.arguments)) {
              throw new McpError(ErrorCode.InvalidParams, 'Invalid get_symbol_context args');
            }
            return {
              content: [{ type: 'text', text: JSON.stringify(await handlers.handleGetSymbolContext(request.params.arguments)) }]
            };
          case 'trace_workflow':
            if (!schemas.isTraceWorkflowRequest(request.params.arguments)) {
              throw new McpError(ErrorCode.InvalidParams, 'Invalid trace_workflow args');
            }
            return {
              content: [{ type: 'text', text: JSON.stringify(await handlers.handleTraceWorkflow(request.params.arguments)) }]
            };
          case 'summarize_repository':
            if (!schemas.isSummarizeRepositoryRequest(request.params.arguments)) {
              throw new McpError(ErrorCode.InvalidParams, 'Invalid summarize_repository args');
            }
            return {
              content: [{ type: 'text', text: JSON.stringify(await handlers.handleSummarizeRepository(request.params.arguments)) }]
            };
          default:
            throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${request.params.name}`);
        }
      } catch (error: any) {
        if (error instanceof McpError) throw error;
        return {
          content: [{ type: 'text', text: JSON.stringify(schemas.buildEnvelope({}, [], [{ code: 'INTERNAL_ERROR', message: error.message, retryable: false }])) }],
          isError: true,
        };
      }
    });
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Local Indexer MCP server running on stdio');
  }
}

const server = new LocalIndexerServer();
server.run().catch(console.error);
