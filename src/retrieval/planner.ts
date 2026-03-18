import { ParsedQuery, QueryIntent, RetrievalPlan, RetrievalMethod } from '../core/domain';

export class QueryParser {
  public parse(query: string): ParsedQuery {
    // Basic heuristic fallback parser for MVP
    let intent = QueryIntent.task_context;

    if (query.toLowerCase().includes('trace') || query.toLowerCase().includes('flow')) {
      intent = QueryIntent.workflow_trace;
    } else if (query.toLowerCase().includes('summarize') || query.toLowerCase().includes('overview')) {
      intent = QueryIntent.repository_summary;
    } else if (query.toLowerCase().includes('symbol') || query.toLowerCase().includes('function') || query.toLowerCase().includes('class')) {
      intent = QueryIntent.symbol_lookup;
    }

    return {
      raw_query: query,
      intent,
      entities: [],
      repo_filters: [],
      language_filters: [],
      service_filters: [],
      ambiguity_notes: [],
      suggested_follow_up_questions: []
    };
  }
}

export class RetrievalPlanner {
  public plan(parsed: ParsedQuery): RetrievalPlan {
    const strategies: RetrievalMethod[] = [];
    let maxEvidence = 30;
    let boostEntrypoints = false;

    switch(parsed.intent) {
      case QueryIntent.task_context:
        strategies.push(RetrievalMethod.semantic, RetrievalMethod.keyword);
        break;
      case QueryIntent.symbol_lookup:
        strategies.push(RetrievalMethod.symbol, RetrievalMethod.semantic);
        maxEvidence = 10;
        break;
      case QueryIntent.workflow_trace:
        strategies.push(RetrievalMethod.graph_expansion, RetrievalMethod.semantic);
        maxEvidence = 50;
        boostEntrypoints = true;
        break;
      case QueryIntent.repository_summary:
        strategies.push(RetrievalMethod.heuristic_boost);
        boostEntrypoints = true;
        maxEvidence = 20;
        break;
      default:
        strategies.push(RetrievalMethod.semantic);
    }

    return {
      intent: parsed.intent,
      strategies,
      repo_scope: parsed.repo_filters,
      language_scope: parsed.language_filters,
      max_evidence: maxEvidence,
      max_chunks_per_repo: 10,
      boost_entrypoints: boostEntrypoints,
      boost_tests: false,
      include_configs: true,
      include_related_symbols: true
    };
  }
}
