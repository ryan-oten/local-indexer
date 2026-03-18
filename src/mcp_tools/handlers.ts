import { DatabaseClient } from '../core/database';
import { WorkspaceScanner } from '../workspace/scanner';
import { RepoRegistry } from '../indexing/registry';
import { GitNexusAdapter } from '../indexing/gitnexus_adapter';
import { QueryParser, RetrievalPlanner } from '../retrieval/planner';
import { QwenClient } from '../compression/qwen_client';
import { buildEnvelope } from './schemas';
import { IndexMode, IndexJobStatus } from '../core/domain';

export class ToolHandlers {
  constructor(
    private scanner: WorkspaceScanner,
    private registry: RepoRegistry,
    private adapter: GitNexusAdapter,
    private planner: RetrievalPlanner,
    private parser: QueryParser,
    private qwen: QwenClient
  ) {}

  async handleIndexWorkspace(req: any) {
    const root = req.workspace_path || process.cwd();
    const repos = this.scanner.scan(root);

    for (const repo of repos) {
      this.registry.upsertRepository(repo);
    }

    const repositoriesStatus = [];
    for (const repo of repos) {
      const job = await this.adapter.submit_index({
        repository_id: repo.id,
        repository_name: repo.name,
        repository_path: repo.path,
        mode: req.mode === 'full' ? IndexMode.full : IndexMode.incremental
      });

      this.registry.upsertIndexRecord({
        id: job.job_id,
        repository_id: repo.id,
        provider: 'gitnexus',
        mode: req.mode === 'full' ? IndexMode.full : IndexMode.incremental,
        status: job.status,
        requested_at: job.submitted_at,
        metadata_json: '{}'
      });

      repositoriesStatus.push({
        repository_id: repo.id,
        name: repo.name,
        path: repo.path,
        status: repo.status,
        job_id: job.job_id,
        indexed_revision: job.provider_revision
      });
    }

    return buildEnvelope({ repositories: repositoriesStatus });
  }

  async handleListRepositories(req: any) {
    const repos = this.registry.listRepositories(req.limit || 50, {
      status: req.status_filter,
      language: req.language_filter,
      service: req.service_tag
    });

    return buildEnvelope({ repositories: repos });
  }

  async handleReindexRepository(req: any) {
    let repo = null;
    if (req.repository_id) repo = this.registry.getRepositoryById(req.repository_id);
    else if (req.repository_path) repo = this.registry.getRepositoryByPath(req.repository_path);

    if (!repo) {
      return buildEnvelope({}, [], [{ code: 'INVALID_REQUEST', message: 'Repository not found', retryable: false }]);
    }

    const job = await this.adapter.submit_index({
      repository_id: repo.id,
      repository_name: repo.name,
      repository_path: repo.path,
      mode: req.mode === 'full' ? IndexMode.full : IndexMode.incremental
    });

    this.registry.upsertIndexRecord({
      id: job.job_id,
      repository_id: repo.id,
      provider: 'gitnexus',
      mode: req.mode === 'full' ? IndexMode.full : IndexMode.incremental,
      status: job.status,
      requested_at: job.submitted_at,
      metadata_json: '{}'
    });

    return buildEnvelope({
      repository: repo,
      index_status: job.status,
      previous_revision: repo.head_commit || 'unknown',
      job_id: job.job_id
    });
  }

  async handleFindTaskContext(req: any) {
    const parsed = this.parser.parse(req.task);
    const plan = this.planner.plan(parsed);

    const searchRes = await this.adapter.search({
      query_text: req.task,
      repo_filters: req.repo_filters,
      language_filters: req.language_filters,
      max_results: req.max_evidence || 30
    });

    const context = await this.qwen.compressContext({
      task: req.task,
      intent: parsed.intent,
      mode: req.compression_mode || 'balanced',
      evidence: searchRes.results,
      max_tokens: req.max_response_tokens || 2048
    });

    return buildEnvelope(context);
  }

  async handleGetSymbolContext(req: any) {
    const matches = await this.adapter.get_symbol_matches({
      symbol_name: req.symbol_name,
      repo_filters: req.repo_filters,
      language_filters: req.language_filters,
      include_related_symbols: req.include_related_symbols,
      max_results: req.max_results
    });

    return buildEnvelope({
      symbol_name: req.symbol_name,
      matches: matches,
      related_files: Array.from(new Set(matches.map((m: any) => m.file_path))),
      usage_hints: [],
      summary: `Found ${matches.length} matches for symbol ${req.symbol_name}`,
      citations: matches.map((m: any) => ({
        repository: m.repository,
        file_path: m.file_path,
        excerpt: m.chunk_text,
        score: m.score,
        retrieval_method: m.retrieval_method
      }))
    });
  }

  async handleTraceWorkflow(req: any) {
    const parsed = this.parser.parse(req.workflow_query);
    const searchRes = await this.adapter.search({
      query_text: req.workflow_query,
      repo_filters: req.repo_filters,
      max_results: 50
    });

    const context = await this.qwen.compressContext({
      task: req.workflow_query,
      intent: parsed.intent,
      mode: 'detailed',
      evidence: searchRes.results,
      max_tokens: 4096
    });

    return buildEnvelope({
      workflow_query: req.workflow_query,
      likely_entrypoints: context.top_components,
      workflow_steps: context.workflow_notes,
      involved_repositories: context.relevant_repositories,
      involved_files: context.relevant_files,
      involved_symbols: context.relevant_symbols,
      config_notes: context.important_configs,
      uncertainties: context.uncertainties,
      citations: context.citations
    });
  }

  async handleSummarizeRepository(req: any) {
    let repo = null;
    if (req.repository_id) repo = this.registry.getRepositoryById(req.repository_id);
    else if (req.repository_path) repo = this.registry.getRepositoryByPath(req.repository_path);

    if (!repo) {
      return buildEnvelope({}, [], [{ code: 'INVALID_REQUEST', message: 'Repository not found', retryable: false }]);
    }

    const searchRes = await this.adapter.search({
      query_text: 'summarize repository overview entrypoints architecture',
      repo_filters: [repo.id],
      max_results: 20
    });

    return buildEnvelope({
      repository: repo.id,
      summary: `Summary of ${repo.name} based on ${searchRes.results.length} files.`,
      important_directories: [],
      main_entrypoints: [],
      dependencies: [],
      service_boundaries: [],
      citations: searchRes.results.map((m: any) => ({
        repository: m.repository,
        file_path: m.file_path,
        excerpt: m.chunk_text ? m.chunk_text.substring(0, 50) : '',
        score: m.score,
        retrieval_method: m.retrieval_method
      }))
    });
  }
}
