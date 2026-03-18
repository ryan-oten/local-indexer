import crypto from 'crypto';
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
  async health_check(): Promise<any> {
    return {
      status: 'ok',
      version: 'mock-1.0',
      latency_ms: 5,
    };
  }

  async submit_index(request: SubmitIndexRequest): Promise<any> {
    return {
      job_id: crypto.randomUUID(),
      status: IndexJobStatus.succeeded,
      provider_revision: request.head_commit || 'unknown',
      submitted_at: new Date().toISOString(),
      metadata: {},
    };
  }

  async get_index_status(job_id: string): Promise<any> {
    return {
      job_id,
      status: IndexJobStatus.succeeded,
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
      indexed_revision: 'some-commit-sha',
      metadata: {},
    };
  }

  async search(request: SearchRequest): Promise<{
    results: RetrievedEvidence[];
    provider_query_id: string;
    latency_ms: number;
    truncated: boolean;
    metadata: any;
  }> {
    return {
      results: [
        {
          repository: 'mock-repo',
          file_path: 'src/mock.ts',
          chunk_text: `// Mock evidence for query: ${request.query_text}\nfunction mock() {}`,
          score: 0.95,
          retrieval_method: RetrievalMethod.semantic,
          start_line: 1,
          end_line: 2,
        },
      ],
      provider_query_id: crypto.randomUUID(),
      latency_ms: 12,
      truncated: false,
      metadata: {},
    };
  }

  async get_symbol_matches(request: GetSymbolMatchesRequest): Promise<any> {
    return [
      {
        repository: 'mock-repo',
        file_path: 'src/mock.ts',
        symbol_name: request.symbol_name,
        symbol_kind: 'function',
        chunk_text: `function ${request.symbol_name}() {}`,
        score: 0.99,
        retrieval_method: RetrievalMethod.symbol,
        start_line: 1,
        end_line: 1,
      },
    ];
  }

  async list_indexed_repositories(): Promise<any> {
    return [];
  }
}
