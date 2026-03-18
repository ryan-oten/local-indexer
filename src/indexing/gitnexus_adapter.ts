import { IndexMode, IndexJobStatus, RetrievedEvidence, RetrievalMethod } from '../core/domain';

export interface SubmitIndexRequest {
  repository_id: string;
  repository_name: string;
  repository_path: string;
  mode: IndexMode;
  head_commit?: string;
  force?: boolean;
}

export interface SearchRequest {
  query_text: string;
  repo_filters?: string[];
  language_filters?: string[];
  search_modes?: string[];
  max_results?: number;
  include_symbols?: boolean;
  include_chunks?: boolean;
  include_paths?: boolean;
}

export interface GetSymbolMatchesRequest {
  symbol_name: string;
  repo_filters?: string[];
  language_filters?: string[];
  include_related_symbols?: boolean;
  max_results?: number;
}

export class GitNexusAdapter {
  private endpoint: string;
  private apiKey?: string;

  constructor() {
    this.endpoint = process.env.GITNEXUS_ENDPOINT || 'http://localhost:8080';
    this.apiKey = process.env.GITNEXUS_API_KEY;
  }

  private async fetchGitNexus(path: string, options: RequestInit = {}): Promise<any> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {})
    };

    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    try {
      const response = await fetch(`${this.endpoint}${path}`, {
        ...options,
        headers,
        signal: AbortSignal.timeout(options.signal ? 30000 : 10000) // Default timeouts: 10s for general, overridden if needed
      });

      if (!response.ok) {
        throw await this.mapHttpError(response);
      }

      return await response.json();
    } catch (err: any) {
      if (err.code && err.message) {
        throw err; // Already mapped
      }
      if (err.name === 'AbortError' || err.name === 'TimeoutError') {
        throw { code: 'GITNEXUS_TIMEOUT', message: 'Request to GitNexus timed out', retryable: true, details: err };
      }
      if (err.message && err.message.includes('fetch')) {
         throw { code: 'GITNEXUS_UNAVAILABLE', message: 'GitNexus is unreachable', retryable: true, details: err };
      }
      throw { code: 'GITNEXUS_UNKNOWN_ERROR', message: err.message, retryable: false, details: err };
    }
  }

  private async mapHttpError(response: Response): Promise<any> {
    let details = {};
    try { details = await response.json(); } catch(e) {}

    if (response.status === 401 || response.status === 403) {
      return { code: 'GITNEXUS_AUTH_ERROR', message: 'Authentication failed with GitNexus', retryable: false, details };
    }
    if (response.status === 400) {
      return { code: 'GITNEXUS_INVALID_REQUEST', message: 'Invalid request payload sent to GitNexus', retryable: false, details };
    }
    if (response.status === 503 || response.status === 502) {
      return { code: 'GITNEXUS_UNAVAILABLE', message: 'GitNexus service is temporarily unavailable', retryable: true, details };
    }
    if (response.status === 409) {
      return { code: 'GITNEXUS_INDEX_NOT_READY', message: 'GitNexus index is not ready', retryable: true, details };
    }
    return { code: 'GITNEXUS_UNKNOWN_ERROR', message: `GitNexus returned status ${response.status}`, retryable: false, details };
  }

  async health_check(): Promise<any> {
    const start = Date.now();
    const res = await this.fetchGitNexus('/api/health');
    return {
      status: res.status || 'ok',
      version: res.version || 'unknown',
      latency_ms: Date.now() - start,
    };
  }

  async submit_index(request: SubmitIndexRequest): Promise<any> {
    const res = await this.fetchGitNexus('/api/index/jobs', {
      method: 'POST',
      body: JSON.stringify({
        repository_id: request.repository_id,
        repository_path: request.repository_path,
        mode: request.mode,
        head_commit: request.head_commit,
        force: request.force
      })
    });

    return {
      job_id: res.job_id,
      status: res.status || IndexJobStatus.queued,
      provider_revision: request.head_commit || 'unknown',
      submitted_at: res.submitted_at || new Date().toISOString(),
      metadata: res.metadata || {},
    };
  }

  async get_index_status(job_id: string): Promise<any> {
    const res = await this.fetchGitNexus(`/api/index/jobs/${job_id}`);
    return {
      job_id,
      status: res.status,
      started_at: res.started_at,
      completed_at: res.completed_at,
      indexed_revision: res.indexed_revision,
      error_code: res.error_code,
      error_message: res.error_message,
      metadata: res.metadata || {},
    };
  }

  async search(request: SearchRequest): Promise<{
    results: RetrievedEvidence[];
    provider_query_id: string;
    latency_ms: number;
    truncated: boolean;
    metadata: any;
  }> {
    const start = Date.now();
    const res = await this.fetchGitNexus('/api/search', {
      method: 'POST',
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(30000) // Search can take longer
    });

    return {
      results: (res.results || []).map((r: any) => ({
        repository: r.repository,
        file_path: r.file_path,
        symbol_name: r.symbol_name,
        symbol_kind: r.symbol_kind,
        chunk_text: r.chunk_text,
        start_line: r.start_line,
        end_line: r.end_line,
        score: r.score,
        retrieval_method: r.retrieval_method || RetrievalMethod.semantic,
        provider_metadata: r.metadata
      })),
      provider_query_id: res.query_id || crypto.randomUUID(),
      latency_ms: Date.now() - start,
      truncated: res.truncated || false,
      metadata: res.metadata || {},
    };
  }

  async get_symbol_matches(request: GetSymbolMatchesRequest): Promise<any> {
    const res = await this.fetchGitNexus('/api/search/symbols', {
      method: 'POST',
      body: JSON.stringify(request)
    });

    return (res.results || []).map((r: any) => ({
        repository: r.repository,
        file_path: r.file_path,
        symbol_name: r.symbol_name,
        symbol_kind: r.symbol_kind,
        chunk_text: r.chunk_text,
        score: r.score,
        retrieval_method: RetrievalMethod.symbol,
        start_line: r.start_line,
        end_line: r.end_line,
    }));
  }

  async list_indexed_repositories(): Promise<any> {
    const res = await this.fetchGitNexus('/api/repositories');
    return res.repositories || [];
  }
}
