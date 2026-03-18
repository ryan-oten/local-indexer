import { QueryParser, RetrievalPlanner } from './planner';
import { QueryIntent, RetrievalMethod } from '../core/domain';

describe('QueryParser and RetrievalPlanner', () => {
  it('should classify workflow trace query correctly', () => {
    const parser = new QueryParser();
    const planner = new RetrievalPlanner();

    const parsed = parser.parse('trace the execution flow of the login process');
    expect(parsed.intent).toBe(QueryIntent.workflow_trace);

    const plan = planner.plan(parsed);
    expect(plan.intent).toBe(QueryIntent.workflow_trace);
    expect(plan.strategies).toContain(RetrievalMethod.graph_expansion);
    expect(plan.max_evidence).toBe(50);
    expect(plan.boost_entrypoints).toBe(true);
  });

  it('should classify default task context query correctly', () => {
    const parser = new QueryParser();
    const planner = new RetrievalPlanner();

    const parsed = parser.parse('fix bug in the button component');
    expect(parsed.intent).toBe(QueryIntent.task_context);

    const plan = planner.plan(parsed);
    expect(plan.strategies).toContain(RetrievalMethod.semantic);
    expect(plan.max_evidence).toBe(30);
  });

  it('should classify symbol lookup query correctly', () => {
    const parser = new QueryParser();
    const planner = new RetrievalPlanner();

    const parsed = parser.parse('what does function foo do?');
    expect(parsed.intent).toBe(QueryIntent.symbol_lookup);

    const plan = planner.plan(parsed);
    expect(plan.strategies).toContain(RetrievalMethod.symbol);
    expect(plan.max_evidence).toBe(10);
  });
});