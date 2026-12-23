import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_CONFIG,
  computeHealthScore,
  filterDiagnostics,
  getEffectiveRuleSeverity,
  loadConfig,
  mergeConfig,
  shouldFail,
} from '../src/config.js';
import {
  discoverWorkflowFiles,
  parseIgnoreDirectives,
  parseWorkflowFile,
  parseWorkflowString,
} from '../src/parser.js';
import type { Diagnostic } from '../src/types.js';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ci-burn-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

const SAMPLE_WORKFLOW = `name: CI Pipeline

on:
  push:
    branches: [main]
    paths-ignore:
      - '**.md'
  pull_request:
  schedule:
    - cron: '*/15 * * * *'

concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: true

jobs:
  lint:
    name: Lint Code
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - name: Run lint
        run: npm run lint
        working-directory: packages/app

  test:
    needs: lint
    runs-on: \${{ matrix.os }}
    strategy:
      fail-fast: false
      max-parallel: 4
      matrix:
        os: [ubuntu-latest, macos-14]
        node: [20, 22]
        exclude:
          - os: macos-14
            node: 20
        include:
          - os: windows-latest
            node: 22
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: \${{ matrix.node }}
          cache: npm
      - run: npm test
`;

describe('parseWorkflowString AST & exact source locations', () => {
  it('parses triggers, concurrency, jobs, strategy.matrix, and steps with 1-based line/column positions', () => {
    const wf = parseWorkflowString(
      SAMPLE_WORKFLOW,
      '/repo/.github/workflows/ci.yml',
      '.github/workflows/ci.yml',
    );

    expect(wf.parseErrors).toEqual([]);
    expect(wf.name).toBe('CI Pipeline');
    expect(wf.file).toBe('.github/workflows/ci.yml');
    expect(wf.relativePath).toBe('.github/workflows/ci.yml');
    expect(wf.loc.line).toBe(1);
    expect(wf.loc.column).toBe(1);
    expect(wf.loc.endLine).toBe(wf.lineCount);

    // `on:` starts on line 3
    expect(wf.onLoc?.line).toBe(3);
    expect(wf.onLoc?.column).toBe(1);
    expect(Object.keys(wf.on)).toEqual(['push', 'pull_request', 'schedule']);
    expect(wf.on['push'].loc.line).toBe(4);
    expect(wf.on['push'].branches).toEqual(['main']);
    expect(wf.on['push'].pathsIgnore).toEqual(['**.md']);
    expect(wf.on['pull_request'].loc.line).toBe(8);
    expect(wf.on['schedule'].loc.line).toBe(9);
    expect(wf.on['schedule'].crons).toHaveLength(1);
    expect(wf.on['schedule'].crons?.[0].expression).toBe('*/15 * * * *');
    expect(wf.on['schedule'].crons?.[0].loc.line).toBe(10);

    // `concurrency:` starts on line 12
    expect(wf.concurrency?.loc.line).toBe(12);
    expect(wf.concurrency?.group).toBe('ci-${{ github.ref }}');
    expect(wf.concurrency?.cancelInProgress).toBe(true);

    // Jobs
    expect(wf.jobs).toHaveLength(2);
    const lint = wf.jobsById['lint'];
    expect(lint).toBeDefined();
    expect(lint.loc.line).toBe(17);
    expect(lint.loc.column).toBe(3);
    expect(lint.runsOn).toEqual(['ubuntu-latest']);
    expect(lint.runsOnLoc?.line).toBe(19);
    expect(lint.runsOnLoc?.column).toBe(5);
    expect(lint.timeoutMinutes).toBe(10);
    expect(lint.timeoutMinutesLoc?.line).toBe(20);
    expect(lint.needs).toEqual([]);

    // Steps inside lint
    expect(lint.steps).toHaveLength(2);
    expect(lint.steps[0].uses).toBe('actions/checkout@v4');
    expect(lint.steps[0].usesLoc?.line).toBe(22);
    expect(lint.steps[0].with['fetch-depth']).toBe(0);
    expect(lint.steps[0].withLocs['fetch-depth'].line).toBe(24);
    expect(lint.steps[1].name).toBe('Run lint');
    expect(lint.steps[1].run).toBe('npm run lint');
    expect(lint.steps[1].runLoc?.line).toBe(26);
    expect(lint.steps[1].workingDirectory).toBe('packages/app');

    // Matrix job
    const testJob = wf.jobsById['test'];
    expect(testJob.loc.line).toBe(29);
    expect(testJob.needs).toEqual(['lint']);
    expect(testJob.runsOn).toEqual(['${{ matrix.os }}']);
    expect(testJob.strategy?.loc.line).toBe(32);
    expect(testJob.strategy?.failFast).toBe(false);
    expect(testJob.strategy?.maxParallel).toBe(4);
    expect(testJob.strategy?.matrix?.loc.line).toBe(35);
    // 2x2 = 4, minus 1 exclude = 3, plus 1 new include = 4
    expect(testJob.strategy?.matrix?.estimatedCombinations).toBe(4);
    expect(testJob.steps[1].with['cache']).toBe('npm');
  });

  it('handles string & array `on:` triggers, array/object `runs-on`, and reusable workflows', () => {
    const yamlText = `on: [push, workflow_dispatch]
concurrency: release-lock
jobs:
  call-reusable:
    uses: org/repo/.github/workflows/reusable.yml@main
  group-runner:
    runs-on:
      group: ubuntu-runners
      labels:
        - ubuntu-24.04-8-cores
    needs: [call-reusable]
    steps:
      - run: echo ok
`;
    const wf = parseWorkflowString(yamlText);
    expect(wf.parseErrors).toEqual([]);
    expect(Object.keys(wf.on)).toEqual(['push', 'workflow_dispatch']);
    expect(wf.concurrency?.group).toBe('release-lock');
    expect(wf.concurrency?.cancelInProgress).toBeUndefined();
    expect(wf.jobsById['call-reusable'].uses).toBe('org/repo/.github/workflows/reusable.yml@main');
    expect(wf.jobsById['call-reusable'].runsOn).toEqual([]);
    expect(wf.jobsById['group-runner'].runsOn).toEqual(['ubuntu-24.04-8-cores']);
    expect(wf.jobsById['group-runner'].needs).toEqual(['call-reusable']);
  });

  it('handles malformed YAML gracefully without throwing', () => {
    const broken = `name: Broken
on: push
jobs:
  build:
    runs-on: [ubuntu-latest, unclosed
    steps:
      - run: echo hi
`;
    const wf = parseWorkflowString(broken, 'broken.yml');
    expect(wf.parseErrors.length).toBeGreaterThan(0);
    expect(wf.parseErrors[0].line).toBeGreaterThanOrEqual(1);
    expect(wf.parseErrors[0].column).toBeGreaterThanOrEqual(1);
  });

  it('reports structural error when root YAML document is not a mapping', () => {
    const wf = parseWorkflowString('- just\n- a\n- list\n', 'list.yml');
    expect(wf.parseErrors).toHaveLength(1);
    expect(wf.parseErrors[0].code).toBe('NON_MAPPING_ROOT');
  });
});

describe('parseIgnoreDirectives', () => {
  it('parses file-level, inline, next-line, and reason directives while ignoring quoted #', () => {
    const text = `# ci-burn-ignore-file CB004 -- docs-only repo
name: "Workflow # ci-burn-ignore CB001"
on: push
jobs:
  # ci-burn-ignore CB002 -- long deploy job
  deploy:
    runs-on: macos-14 # ci-burn-ignore CB008, cb010
    steps:
      # ci-burn-ignore-next-line
      - run: npm install
`;
    const directives = parseIgnoreDirectives(text);
    expect(directives).toHaveLength(4);

    expect(directives[0]).toMatchObject({
      scope: 'file',
      line: 1,
      rules: ['CB004'],
      reason: 'docs-only repo',
    });

    // Line 2 has `# ci-burn-ignore` inside double quotes — MUST NOT be parsed as a directive!
    expect(directives[1]).toMatchObject({
      scope: 'next-line',
      line: 5,
      targetLine: 6,
      rules: ['CB002'],
      reason: 'long deploy job',
    });

    expect(directives[2]).toMatchObject({
      scope: 'line',
      line: 7,
      targetLine: 7,
      rules: ['CB008', 'CB010'],
    });

    expect(directives[3]).toMatchObject({
      scope: 'next-line',
      line: 9,
      targetLine: 10,
      rules: 'all',
    });
  });

  it('does not treat unknown rule IDs as wildcard all', () => {
    const directives = parseIgnoreDirectives('runs-on: macos-14 # ci-burn-ignore CB999\n');
    expect(directives).toHaveLength(1);
    expect(directives[0].rules).toEqual([]);
  });
});

describe('discoverWorkflowFiles & parseWorkflowFile', () => {
  it('discovers .github/workflows/*.{yml,yaml}, supports single file, direct dir, and ignorePaths', async () => {
    const repoDir = await makeTempDir();
    const wfDir = path.join(repoDir, '.github', 'workflows');
    await mkdir(wfDir, { recursive: true });
    await writeFile(path.join(wfDir, 'ci.yml'), 'on: push\njobs:\n  a:\n    runs-on: ubuntu-latest\n');
    await writeFile(path.join(wfDir, 'release.yaml'), 'on: push\njobs:\n  b:\n    runs-on: ubuntu-latest\n');
    await writeFile(path.join(wfDir, 'notes.txt'), 'not a workflow');

    // Repo root scan
    const fromRoot = await discoverWorkflowFiles(repoDir);
    expect(fromRoot.map((f) => path.basename(f))).toEqual(['ci.yml', 'release.yaml']);

    // Ignore pattern
    const filtered = await discoverWorkflowFiles(repoDir, ['*release*']);
    expect(filtered.map((f) => path.basename(f))).toEqual(['ci.yml']);

    // Direct workflows directory scan
    const fromDir = await discoverWorkflowFiles(wfDir);
    expect(fromDir.map((f) => path.basename(f))).toEqual(['ci.yml', 'release.yaml']);

    // Single file scan
    const singleFile = path.join(wfDir, 'ci.yml');
    const fromFile = await discoverWorkflowFiles(singleFile);
    expect(fromFile).toEqual([singleFile]);

    // parseWorkflowFile populates POSIX relativePath
    const parsed = await parseWorkflowFile(singleFile, repoDir);
    expect(parsed.relativePath).toBe('.github/workflows/ci.yml');
    expect(parsed.jobs).toHaveLength(1);

    // parseWorkflowFile handles missing file gracefully
    const missing = await parseWorkflowFile(path.join(wfDir, 'does-not-exist.yml'), repoDir);
    expect(missing.parseErrors).toHaveLength(1);
    expect(missing.parseErrors[0].code).toBe('READ_ERROR');
  });
});

describe('config loading & filterDiagnostics', () => {
  it('loads .ciburnrc.json, merges defaults, overrides severities, and filters inline ignores', async () => {
    const repoDir = await makeTempDir();
    await writeFile(
      path.join(repoDir, '.ciburnrc.json'),
      JSON.stringify({
        disabledRules: ['CB004'],
        rules: { CB002: 'error', CB013: 'off' },
        failOn: 'warning',
        monthlyRunEstimate: 250,
        customRunnerRates: { 'my-runner': 0.015 },
      }),
    );

    const cfg = await loadConfig(repoDir);
    expect(cfg.disabledRules).toEqual(['CB004']);
    expect(cfg.rules).toEqual({ CB002: 'error', CB013: 'off' });
    expect(cfg.failOn).toBe('warning');
    expect(cfg.monthlyRunEstimate).toBe(250);
    expect(cfg.customRunnerRates).toEqual({ 'my-runner': 0.015 });
    expect(cfg.configPath).toBe(path.join(repoDir, '.ciburnrc.json'));

    expect(getEffectiveRuleSeverity({ id: 'CB002', defaultSeverity: 'warning' }, cfg)).toBe('error');
    expect(getEffectiveRuleSeverity({ id: 'CB004', defaultSeverity: 'info' }, cfg)).toBe('off');
    expect(getEffectiveRuleSeverity({ id: 'CB013', defaultSeverity: 'warning' }, cfg)).toBe('off');

    const wf = parseWorkflowString(
      `on: push
jobs:
  build:
    runs-on: macos-14 # ci-burn-ignore CB008
    steps:
      - run: npm install
`,
      path.join(repoDir, '.github', 'workflows', 'ci.yml'),
      '.github/workflows/ci.yml',
    );

    const rawDiagnostics: Diagnostic[] = [
      {
        ruleId: 'CB002',
        severity: 'warning',
        category: 'reliability',
        file: '.github/workflows/ci.yml',
        line: 3,
        column: 3,
        message: 'Missing timeout-minutes',
        why: 'Stuck jobs burn up to 360 minutes.',
      },
      {
        ruleId: 'CB004',
        severity: 'info',
        category: 'billing',
        file: '.github/workflows/ci.yml',
        line: 1,
        column: 1,
        message: 'Missing paths-ignore',
        why: 'Docs-only commits trigger full CI.',
      },
      {
        ruleId: 'CB008',
        severity: 'warning',
        category: 'billing',
        file: '.github/workflows/ci.yml',
        line: 4,
        column: 5,
        message: 'macOS runner used for OS-agnostic job',
        why: 'macOS costs 10x Linux.',
      },
      {
        ruleId: 'CB013',
        severity: 'warning',
        category: 'speed',
        file: '.github/workflows/ci.yml',
        line: 6,
        column: 9,
        message: 'Use npm ci instead of npm install',
        why: 'Slower and non-deterministic.',
      },
    ];

    const result = filterDiagnostics(rawDiagnostics, [wf], cfg);
    expect(result.suppressedCount).toBe(3); // CB004 (disabled), CB008 (inline ignore), CB013 (rules: off)
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0].ruleId).toBe('CB002');
    expect(result.diagnostics[0].severity).toBe('error'); // overridden from warning -> error

    expect(shouldFail(result.diagnostics, 'error')).toBe(true);
    expect(shouldFail(result.diagnostics, 'none')).toBe(false);
    expect(computeHealthScore(result.diagnostics, 1)).toBe(85);
    expect(computeHealthScore([], 1)).toBe(100);

    const merged = mergeConfig(DEFAULT_CONFIG, { failOn: 'info' });
    expect(merged.failOn).toBe('info');
    expect(DEFAULT_CONFIG.failOn).toBe('error');
  });
});
