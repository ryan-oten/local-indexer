import { WorkspaceScanner } from './scanner';
import path from 'path';
import fs from 'fs';

const fixtureRoot = path.resolve(process.cwd(), 'test-fixtures-scanner');
const repoRoot = path.join(fixtureRoot, 'dummy-repo');
const gitDir = path.join(repoRoot, '.git');
const dummyFile = path.join(repoRoot, 'index.js');

describe('WorkspaceScanner', () => {
  beforeAll(() => {
    if (!fs.existsSync(gitDir)) {
      fs.mkdirSync(gitDir, { recursive: true });
    }
    fs.writeFileSync(dummyFile, 'const x = 1;');
  });

  afterAll(() => {
    if (fs.existsSync(fixtureRoot)) {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it('should find the dummy repository in test-fixtures', () => {
    const scanner = new WorkspaceScanner();
    const repos = scanner.scan(fixtureRoot);

    expect(repos).toBeDefined();
    expect(repos.length).toBeGreaterThan(0);

    const dummyRepo = repos.find(r => r.name === 'dummy-repo');
    expect(dummyRepo).toBeDefined();
    expect(dummyRepo!.path.endsWith('dummy-repo')).toBeTruthy();
  });

  it('should throw if workspace root does not exist', () => {
    const scanner = new WorkspaceScanner();
    expect(() => scanner.scan('/path/that/does/not/exist/123')).toThrow();
  });
});
