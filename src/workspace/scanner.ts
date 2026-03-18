import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Repository, RepositoryStatus } from '../core/domain';

export class WorkspaceScanner {
  public scan(workspaceRoot: string): Repository[] {
    const rootPath = path.resolve(workspaceRoot);
    if (!fs.existsSync(rootPath)) {
      throw new Error(`Workspace root does not exist: ${rootPath}`);
    }

    const gitPaths = this.findGitDirectories(rootPath);
    return gitPaths.map(gitPath => this.createRepositoryMetadata(rootPath, gitPath));
  }

  private findGitDirectories(currentDir: string, maxDepth: number = 5, currentDepth: number = 0): string[] {
    if (currentDepth > maxDepth) return [];

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch (e) {
      // Permission issues or missing dirs
      return [];
    }

    const result: string[] = [];

    const isGitDir = entries.some(e => e.isDirectory() && e.name === '.git');
    if (isGitDir) {
      result.push(currentDir);
      // Depending on nested repo policy, we might stop or continue. For MVP, we stop at the first .git found per tree branch.
      return result;
    }

    for (const entry of entries) {
      if (entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.')) {
        const nested = this.findGitDirectories(path.join(currentDir, entry.name), maxDepth, currentDepth + 1);
        result.push(...nested);
      }
    }

    return result;
  }

  private createRepositoryMetadata(workspaceRoot: string, repoPath: string): Repository {
    const relativePath = path.relative(workspaceRoot, repoPath) || '.';
    const name = path.basename(repoPath) || path.basename(workspaceRoot);

    // In a real implementation, we'd use `simple-git` or similar to get branch and head_commit

    return {
      id: crypto.randomUUID(),
      name,
      path: repoPath,
      relative_path: relativePath,
      workspace_root: workspaceRoot,
      language_tags: [],
      service_tags: [],
      status: RepositoryStatus.discovered,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      last_scanned_at: new Date().toISOString()
    };
  }
}
