import { ContextPack, RetrievedEvidence, ConfidenceLevel, Citation } from '../core/domain';

export interface CompressionRequest {
  task: string;
  intent: string;
  mode: string;
  evidence: RetrievedEvidence[];
  max_tokens: number;
}

export class QwenClient {
  public async compressContext(request: CompressionRequest): Promise<ContextPack> {
    // Simulate Qwen 3.5 9B being unavailable and use deterministic fallback summary.
    // The fallback preserves citations and extracts the top components.

    const citations: Citation[] = request.evidence.map(e => ({
      repository: e.repository,
      file_path: e.file_path,
      symbol_name: e.symbol_name,
      start_line: e.start_line,
      end_line: e.end_line,
      excerpt: e.chunk_text ? e.chunk_text.substring(0, 150) + '...' : 'No excerpt',
      score: e.score,
      retrieval_method: e.retrieval_method
    }));

    const uniqueFiles = Array.from(new Set(request.evidence.map(e => e.file_path)));
    const uniqueSymbols = Array.from(new Set(request.evidence.map(e => e.symbol_name).filter(Boolean))) as string[];
    const uniqueRepos = Array.from(new Set(request.evidence.map(e => e.repository)));

    return {
      task_interpretation: `Interpreted task "${request.task}" as intent ${request.intent}.`,
      summary: `Deterministic fallback summary: Found ${request.evidence.length} evidence pieces across ${uniqueRepos.length} repositories.`,
      top_components: uniqueFiles.slice(0, 3),
      relevant_repositories: uniqueRepos,
      relevant_files: uniqueFiles,
      relevant_symbols: uniqueSymbols,
      workflow_notes: ["Workflow notes unavailable in fallback mode."],
      important_configs: [],
      uncertainties: ["Model unavailable, using deterministic fallback."],
      suggested_follow_up_queries: [],
      citations: citations,
      confidence_score: 0.5,
      confidence_level: ConfidenceLevel.medium
    };
  }
}
