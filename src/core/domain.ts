export enum RepositoryStatus {
  discovered = 'discovered',
  indexing = 'indexing',
  indexed = 'indexed',
  stale = 'stale',
  failed = 'failed',
  disabled = 'disabled'
}

export enum IndexMode {
  full = 'full',
  incremental = 'incremental'
}

export enum IndexJobStatus {
  queued = 'queued',
  running = 'running',
  succeeded = 'succeeded',
  failed = 'failed',
  cancelled = 'cancelled'
}

export enum QueryIntent {
  task_context = 'task_context',
  symbol_lookup = 'symbol_lookup',
  workflow_trace = 'workflow_trace',
  repository_summary = 'repository_summary',
  architecture_discovery = 'architecture_discovery',
  bug_investigation = 'bug_investigation'
}

export enum RetrievalMethod {
  semantic = 'semantic',
  keyword = 'keyword',
  symbol = 'symbol',
  path_hint = 'path_hint',
  graph_expansion = 'graph_expansion',
  heuristic_boost = 'heuristic_boost'
}

export enum CompressionMode {
  compact = 'compact',
  balanced = 'balanced',
  detailed = 'detailed'
}

export enum ConfidenceLevel {
  low = 'low',
  medium = 'medium',
  high = 'high'
}

export interface Repository {
  id: string;
  name: string;
  path: string;
  relative_path: string;
  workspace_root: string;
  branch?: string;
  head_commit?: string;
  default_language?: string;
  language_tags: string[];
  service_tags: string[];
  status: RepositoryStatus;
  last_scanned_at?: string;
  last_indexed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface IndexRecord {
  id: string;
  repository_id: string;
  provider: string; // expected 'gitnexus'
  mode: IndexMode;
  status: IndexJobStatus;
  job_id?: string;
  indexed_revision?: string;
  requested_at: string;
  started_at?: string;
  completed_at?: string;
  error_code?: string;
  error_message?: string;
  metadata_json: string;
}

export interface QueryRun {
  id: string;
  request_id: string;
  query_text: string;
  intent: QueryIntent;
  compression_mode: CompressionMode;
  repo_filter_json: string;
  language_filter_json: string;
  service_filter_json: string;
  status: string;
  requested_at: string;
  completed_at?: string;
  warning_count: number;
  error_count: number;
  meta_json: string;
}

export interface EvaluationCase {
  id: string;
  name: string;
  query_text: string;
  intent: string;
  expected_repo_json: string;
  expected_file_json: string;
  expected_symbol_json: string;
  notes?: string;
  created_at: string;
}

export interface ParsedQuery {
  raw_query: string;
  intent: QueryIntent;
  entities: string[];
  repo_filters: string[];
  language_filters: string[];
  service_filters: string[];
  ambiguity_notes: string[];
  suggested_follow_up_questions: string[];
}

export interface RetrievalPlan {
  intent: QueryIntent;
  strategies: RetrievalMethod[];
  repo_scope: string[];
  language_scope: string[];
  max_evidence: number;
  max_chunks_per_repo: number;
  boost_entrypoints: boolean;
  boost_tests: boolean;
  include_configs: boolean;
  include_related_symbols: boolean;
}

export interface RetrievedEvidence {
  repository: string;
  file_path: string;
  symbol_name?: string;
  symbol_kind?: string;
  chunk_text?: string;
  start_line?: number;
  end_line?: number;
  score: number;
  retrieval_method: string;
  provider_metadata?: any;
}

export interface EvidenceGroup {
  group_id: string;
  group_label: string;
  repository: string;
  role: string;
  evidence_items: RetrievedEvidence[];
  group_score: number;
}

export interface Citation {
  repository: string;
  file_path: string;
  symbol_name?: string;
  start_line?: number;
  end_line?: number;
  excerpt: string;
  score: number;
  retrieval_method: string;
}

export interface ContextPack {
  task_interpretation?: string;
  summary?: string;
  top_components?: string[];
  relevant_repositories?: string[];
  relevant_files?: string[];
  relevant_symbols?: string[];
  workflow_notes?: string[];
  important_configs?: string[];
  uncertainties?: string[];
  suggested_follow_up_queries?: string[];
  citations?: Citation[];
  confidence_score?: number;
  confidence_level?: ConfidenceLevel;
}

export interface WarningItem {
  code: string;
  message: string;
  details?: any;
}

export interface ErrorItem {
  code: string;
  message: string;
  retryable: boolean;
  details?: any;
}

export interface ToolResponseEnvelope<T> {
  status: 'ok' | 'error';
  request_id: string;
  timestamp: string;
  data: T;
  warnings: WarningItem[];
  errors: ErrorItem[];
  meta: any;
}
