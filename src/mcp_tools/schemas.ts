import crypto from 'crypto';

export function isIndexWorkspaceRequest(req: any): boolean {
  return typeof req === 'object' && req !== null;
}

export function isListRepositoriesRequest(req: any): boolean {
  return typeof req === 'object' && req !== null;
}

export function isReindexRepositoryRequest(req: any): boolean {
  return typeof req === 'object' && req !== null && (typeof req.repository_id === 'string' || typeof req.repository_path === 'string');
}

export function isFindTaskContextRequest(req: any): boolean {
  return typeof req === 'object' && req !== null && typeof req.task === 'string' && req.task.length > 0;
}

export function isGetSymbolContextRequest(req: any): boolean {
  return typeof req === 'object' && req !== null && typeof req.symbol_name === 'string' && req.symbol_name.length > 0;
}

export function isTraceWorkflowRequest(req: any): boolean {
  return typeof req === 'object' && req !== null && typeof req.workflow_query === 'string' && req.workflow_query.length > 0;
}

export function isSummarizeRepositoryRequest(req: any): boolean {
  return typeof req === 'object' && req !== null && (typeof req.repository_id === 'string' || typeof req.repository_path === 'string');
}

export function buildEnvelope(data: any, warnings: any[] = [], errors: any[] = [], meta: any = {}) {
  const status = errors.length > 0 ? 'error' : 'ok';
  return {
    status,
    request_id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    data,
    warnings,
    errors,
    meta
  };
}
