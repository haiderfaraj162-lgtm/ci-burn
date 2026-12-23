import { execFile } from 'node:child_process';
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';

const execFileAsync = promisify(execFile);
const repoRoot = path.resolve(import.meta.dirname, '..');
const cliBundlePath = path.join(repoRoot, 'action-dist', 'cli.mjs');
const indexBundlePath = path.join(repoRoot, 'action-dist', 'index.mjs');
const bloatedFixturePath = path.join(repoRoot, 'tests', 'fixtures', 'bloated-ci.yml');
const cleanFixturePath = path.join(repoRoot, 'tests', 'fixtures', 'clean-ci.yml');

const tempDirs: string[] = [];

async function makeIsolatedTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ci-burn-bundle-'));
  tempDirs.push(dir);
  return dir;
}

function findNonBuiltinImports(code: string): string[] {
  const nonBuiltin: string[] = [];
  const staticImportRe = /\b(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  for (const match of code.matchAll(staticImportRe)) {
    const spec = match[1];
    if (!spec.startsWith('node:')) {
      nonBuiltin.push(spec);
    }
  }
  return nonBuiltin;
}

async function runNode(
  args: string[],
  cwd: string,
): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(process.execPath, args, {
      cwd,
      env: { ...process.env, NO_COLOR: '1' },
    });
    return { exitCode: 0, stdout, stderr };
  } catch (err) {
    const execErr = err as { code?: number; stdout?: string; stderr?: string };
    return {
      exitCode: typeof execErr.code === 'number' ? execErr.code : 1,
      stdout: execErr.stdout ?? '',
      stderr: execErr.stderr ?? '',
    };
  }
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe('action-dist self-contained esbuild bundles', () => {
  it('bundles cli.mjs and index.mjs with LF endings, clean shebangs, and zero non-builtin imports', async () => {
    const [cliCode, indexCode] = await Promise.all([
      readFile(cliBundlePath, 'utf8'),
      readFile(indexBundlePath, 'utf8'),
    ]);

    // Deterministic LF endings (critical for cross-OS git diff --exit-code)
    expect(cliCode.includes('\r\n')).toBe(false);
    expect(indexCode.includes('\r\n')).toBe(false);

    // Exact single shebang on CLI, none on library bundle
    const cliLines = cliCode.split('\n');
    expect(cliLines[0]).toBe('#!/usr/bin/env node');
    expect(cliLines[1]?.startsWith('#!')).toBe(false);
    expect(indexCode.startsWith('#!')).toBe(false);

    // Zero external third-party imports (only node:* built-ins)
    expect(findNonBuiltinImports(cliCode)).toEqual([]);
    expect(findNonBuiltinImports(indexCode)).toEqual([]);
  });

  it('executes cli.mjs from an isolated temp directory with zero node_modules', async () => {
    const tempDir = await makeIsolatedTempDir();
    const isolatedCli = path.join(tempDir, 'cli.mjs');
    const isolatedBloated = path.join(tempDir, 'bloated-ci.yml');
    const isolatedClean = path.join(tempDir, 'clean-ci.yml');

    await Promise.all([
      copyFile(cliBundlePath, isolatedCli),
      copyFile(bloatedFixturePath, isolatedBloated),
      copyFile(cleanFixturePath, isolatedClean),
    ]);

    const versionRun = await runNode([isolatedCli, '--version'], tempDir);
    expect(versionRun.exitCode).toBe(0);
    expect(versionRun.stdout.trim()).toBe('ci-burn v1.0.1');
    expect(versionRun.stderr).toBe('');

    const bloatedRun = await runNode([isolatedCli, isolatedBloated, '--no-color'], tempDir);
    expect(bloatedRun.exitCode).toBe(1);
    expect(bloatedRun.stdout).toContain('CB001');
    expect(bloatedRun.stdout).toContain('CB003');
    expect(bloatedRun.stdout).toContain('CB008');
    expect(bloatedRun.stdout).toContain('$0.062/min');
    expect(bloatedRun.stdout).toContain('CB014');
    expect(bloatedRun.stdout).toContain('$904.32/mo');

    const cleanRun = await runNode(
      [isolatedCli, isolatedClean, '--fail-on', 'info', '--no-color'],
      tempDir,
    );
    expect(cleanRun.exitCode).toBe(0);
    expect(cleanRun.stdout).toContain('100/100');
  });

  it('imports index.mjs from an isolated temp directory and runs full static analysis', async () => {
    const tempDir = await makeIsolatedTempDir();
    const isolatedIndex = path.join(tempDir, 'index.mjs');
    const isolatedBloated = path.join(tempDir, 'bloated-ci.yml');

    await Promise.all([
      copyFile(indexBundlePath, isolatedIndex),
      copyFile(bloatedFixturePath, isolatedBloated),
    ]);

    const mod = (await import(pathToFileURL(isolatedIndex).href)) as Record<string, unknown>;

    expect(typeof mod.analyzeTarget).toBe('function');
    expect(typeof mod.runLiveProfile).toBe('function');
    expect(typeof mod.formatStaticTerminalReport).toBe('function');
    expect(typeof mod.formatLiveTerminalReport).toBe('function');
    expect(typeof mod.formatSarifReport).toBe('function');
    expect(typeof mod.formatMarkdownReport).toBe('function');
    expect(typeof mod.shouldFail).toBe('function');
    expect(Array.isArray(mod.ALL_RULES)).toBe(true);
    expect((mod.ALL_RULES as unknown[]).length).toBe(15);

    const analyzeTarget = mod.analyzeTarget as (target: string) => Promise<{
      filesScanned: number;
      diagnostics: unknown[];
      healthScore: number;
    }>;
    const report = await analyzeTarget(isolatedBloated);
    expect(report.filesScanned).toBe(1);
    expect(report.diagnostics.length).toBe(21);
    expect(report.healthScore).toBe(0);

    const formatSarif = mod.formatSarifReport as (r: unknown) => string;
    const sarif = JSON.parse(formatSarif(report)) as { version: string; runs: unknown[] };
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs).toHaveLength(1);
  });
});
