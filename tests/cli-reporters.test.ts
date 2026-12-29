import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CliUsageError, parseCliArgs, runCli } from '../src/cli.js';
import {
  CI_BURN_MARKDOWN_MARKER,
  SARIF_SCHEMA_URI,
  SARIF_VERSION,
  buildSarifLog,
  escapeCsvCell,
  formatCsvReport,
  formatJsonReport,
  formatLiveCsvReport,
  formatStaticCsvReport,
  formatLiveMarkdownReport,
  formatLiveTerminalReport,
  formatMarkdownReport,
  formatRulesListTerminal,
  formatSarifReport,
  formatStaticMarkdownReport,
  formatStaticTerminalReport,
  formatTerminalReport,
  mapSeverityToSarifLevel,
  shouldUseColor,
  toRelativePosixUri,
} from '../src/reporters/index.js';
import { ALL_RULES } from '../src/rules/index.js';
import { ALL_RULE_IDS } from '../src/types.js';
import type { Diagnostic, LiveReport, StaticReport } from '../src/types.js';

// eslint-disable-next-line no-control-regex
const ANSI_ESCAPE_RE = /\x1b\[[0-9;]*m/;

function createMockStaticReport(overrides: Partial<StaticReport> = {}): StaticReport {
  const diagnostics: Diagnostic[] = [
    {
      ruleId: 'CB002',
      severity: 'warning',
      category: 'reliability',
      file: '.github/workflows/ci.yml',
      line: 14,
      column: 3,
      endLine: 30,
      jobId: 'test',
      message: 'Job "test" has no timeout-minutes (defaults to 360 minutes)',
      why: 'A hung process burns up to 6 hours of runner minutes before GitHub kills it.',
      fixYaml: 'jobs:\n  test:\n    timeout-minutes: 15',
      estimatedSavings: 'Prevents up to 345 wasted minutes per hung run',
    },
    {
      ruleId: 'CB001',
      severity: 'error',
      category: 'billing',
      file: '.github/workflows/ci.yml',
      line: 1,
      column: 1,
      message: 'Missing concurrency group with cancel-in-progress: true',
      why: 'New pushes to the same PR branch leave stale runs burning minutes.',
      fixYaml:
        'concurrency:\n  group: ${{ github.workflow }}-${{ github.ref }}\n  cancel-in-progress: true',
      estimatedSavings: '~30-50% fewer redundant PR runs',
    },
    {
      ruleId: 'CB012',
      severity: 'info',
      category: 'storage',
      file: '.github/workflows/build.yml',
      line: 22,
      column: 9,
      jobId: 'package',
      message: 'actions/upload-artifact missing retention-days (defaults to 90 days)',
      why: 'Artifacts default to 90-day retention and inflate GitHub storage billing.',
      fixYaml: 'with:\n  retention-days: 7',
      estimatedSavings: '~92% lower artifact storage footprint',
    },
  ];

  return {
    targetPath: '.',
    generatedAt: '2026-06-01T12:00:00.000Z',
    filesScanned: 2,
    workflows: [],
    diagnostics,
    summary: {
      total: diagnostics.length,
      bySeverity: { error: 1, warning: 1, info: 1 },
      byCategory: { billing: 1, speed: 0, storage: 1, reliability: 1 },
      parseErrors: 0,
      suppressedCount: 1,
    },
    healthScore: 68,
    ...overrides,
  };
}

function createMockLiveReport(overrides: Partial<LiveReport> = {}): LiveReport {
  return {
    repo: 'acme/web-app',
    daysAnalyzed: 30,
    runsAnalyzed: 40,
    jobsAnalyzed: 120,
    generatedAt: '2026-06-01T12:00:00.000Z',
    totalActualSeconds: 3600, // 60 actual minutes
    totalBilledMinutes: 150,
    roundUpTaxMinutes: 90,
    roundUpTaxPercent: 60.0,
    supersededBurnMinutes: 18,
    rerunBurnMinutes: 12,
    totalCostUsd: 2.4,
    totalWasteCostUsd: 1.82,
    estimatedMonthlyCostUsd: 24.0,
    estimatedMonthlyWasteUsd: 18.2,
    workflows: [
      {
        workflowId: 101,
        workflowName: 'CI Lint & Typecheck',
        workflowPath: '.github/workflows/ci.yml',
        runCount: 30,
        jobCount: 90,
        totalActualSeconds: 1800,
        totalBilledMinutes: 90,
        roundUpTaxMinutes: 60,
        roundUpTaxPercent: 66.7,
        supersededBurnMinutes: 12,
        rerunBurnMinutes: 6,
        totalCostUsd: 0.54,
        wasteCostUsd: 0.468,
        estimatedMonthlyCostUsd: 5.4,
        estimatedMonthlyWasteUsd: 4.68,
        avgJobActualSeconds: 20,
        subMinuteJobCount: 90,
      },
      {
        workflowId: 102,
        workflowName: 'macOS Desktop Check',
        workflowPath: '.github/workflows/macos.yml',
        runCount: 10,
        jobCount: 30,
        totalActualSeconds: 1800,
        totalBilledMinutes: 60,
        roundUpTaxMinutes: 30,
        roundUpTaxPercent: 50.0,
        supersededBurnMinutes: 6,
        rerunBurnMinutes: 6,
        totalCostUsd: 1.86,
        wasteCostUsd: 1.352,
        estimatedMonthlyCostUsd: 18.6,
        estimatedMonthlyWasteUsd: 13.52,
        avgJobActualSeconds: 60,
        subMinuteJobCount: 24,
      },
    ],
    topOffenders: [
      {
        workflowName: 'macOS Desktop Check',
        jobName: 'lint-docs',
        runnerLabel: 'macos-14',
        executions: 30,
        avgActualSeconds: 18,
        totalBilledMinutes: 30,
        roundUpTaxMinutes: 21,
        roundUpTaxPercent: 70.0,
        estimatedMonthlyCostUsd: 18.6,
        estimatedMonthlyWasteUsd: 13.02,
        reason: '70% 60s round-up tax on $0.062/min macOS runner',
      },
    ],
    samples: [
      {
        runId: 1,
        jobId: 10,
        workflowId: 101,
        workflowName: 'CI Lint & Typecheck',
        jobName: 'lint',
        runnerLabel: 'ubuntu-latest',
        ratePerMinuteUsd: 0.006,
        conclusion: 'success',
        status: 'completed',
        runAttempt: 1,
        event: 'pull_request',
        startedAt: '2026-05-20T10:00:00Z',
        completedAt: '2026-05-20T10:00:12Z',
        actualSeconds: 12,
        billedMinutes: 1,
        roundUpTaxSeconds: 48,
        roundUpTaxMinutes: 0.8,
        billedCostUsd: 0.006,
        roundUpTaxCostUsd: 0.0048,
        isSuperseded: false,
        isRerun: false,
      },
    ],
    ...overrides,
  };
}

function createCleanStaticReport(): StaticReport {
  return {
    targetPath: 'tests/fixtures/clean-ci.yml',
    generatedAt: '2026-06-01T12:00:00.000Z',
    filesScanned: 1,
    workflows: [],
    diagnostics: [],
    summary: {
      total: 0,
      bySeverity: { error: 0, warning: 0, info: 0 },
      byCategory: { billing: 0, speed: 0, storage: 0, reliability: 0 },
      parseErrors: 0,
      suppressedCount: 0,
    },
    healthScore: 100,
  };
}

describe('Terminal Reporter', () => {
  it('respects explicit color flag, NO_COLOR, FORCE_COLOR, TERM=dumb, and TTY', () => {
    expect(shouldUseColor(false, true, { FORCE_COLOR: '1' })).toBe(false);
    expect(shouldUseColor(true, false, { NO_COLOR: '1' })).toBe(true);
    expect(shouldUseColor(undefined, true, { NO_COLOR: '1' })).toBe(false);
    expect(shouldUseColor(undefined, true, { NO_COLOR: '' })).toBe(true);
    expect(shouldUseColor(undefined, false, { FORCE_COLOR: '1' })).toBe(true);
    expect(shouldUseColor(undefined, true, { FORCE_COLOR: '0' })).toBe(false);
    expect(shouldUseColor(undefined, true, { TERM: 'dumb' })).toBe(false);
    expect(shouldUseColor(undefined, false, {})).toBe(false);
    expect(shouldUseColor(undefined, true, {})).toBe(true);
  });

  it('renders StaticReport cleanly without ANSI escapes when color is disabled', () => {
    const report = createMockStaticReport();
    const out = formatStaticTerminalReport(report, { color: false });

    expect(ANSI_ESCAPE_RE.test(out)).toBe(false);
    expect(out).toContain('ci-burn v1.0.1');
    expect(out).toContain('68/100');
    expect(out).toContain('.github/workflows/ci.yml');
    expect(out).toContain('.github/workflows/ci.yml:1:1');
    expect(out).toContain('.github/workflows/ci.yml:14:3');
    expect(out).toContain('.github/workflows/build.yml:22:9');
    expect(out).toContain('[CB001]');
    expect(out).toContain('[CB002]');
    expect(out).toContain('[CB012]');
    expect(out).toContain('Why:');
    expect(out).toContain('Fix:');
    expect(out).toContain('cancel-in-progress: true');
    expect(out).toContain('1 error, 1 warning, 1 info');
    expect(out).toContain('billing: 1');
    expect(out).toContain('storage: 1');
    expect(out).toContain('Suppressed: 1 finding');
  });

  it('emits ANSI escape codes when color is enabled', () => {
    const out = formatStaticTerminalReport(createMockStaticReport(), { color: true });
    expect(ANSI_ESCAPE_RE.test(out)).toBe(true);
    expect(out).toContain('ci-burn v1.0.1');
  });

  it('respects NO_COLOR env var automatically', () => {
    const out = formatStaticTerminalReport(createMockStaticReport(), {
      isTTY: true,
      env: { NO_COLOR: '1' },
    });
    expect(ANSI_ESCAPE_RE.test(out)).toBe(false);
  });

  it('renders clean 100/100 report and empty repo report cleanly', () => {
    const cleanOut = formatStaticTerminalReport(createCleanStaticReport(), { color: false });
    expect(cleanOut).toContain('100/100');
    expect(cleanOut).toContain('No workflow waste detected');

    const emptyOut = formatStaticTerminalReport(
      createCleanStaticReport(),
      { color: false },
    );
    expect(emptyOut).toContain('Healthy');

    const zeroFilesOut = formatStaticTerminalReport(
      { ...createCleanStaticReport(), filesScanned: 0 },
      { color: false },
    );
    expect(zeroFilesOut).toContain('No workflow YAML files found');
  });

  it('renders LiveReport with 60s round-up tax bar, ASCII table, and Top Offenders', () => {
    const report = createMockLiveReport();
    const out = formatLiveTerminalReport(report, { color: false });

    expect(ANSI_ESCAPE_RE.test(out)).toBe(false);
    expect(out).toContain('acme/web-app');
    expect(out).toContain('Last 30d');
    expect(out).toContain('40 runs / 120 jobs');
    expect(out).toContain('60s Round-Up Tax:');
    expect(out).toContain('90.0m');
    expect(out).toContain('60.0%');
    // Clean ASCII proportion bar
    expect(out).toMatch(/\[#+.*\]/);
    expect(out).toContain('Superseded / Cancelled:');
    expect(out).toContain('18.0m');
    expect(out).toContain('Rerun / Flaky Burn:');
    expect(out).toContain('12.0m');
    expect(out).toContain('$24.00/mo');
    expect(out).toContain('$18.20/mo');
    // Per-workflow ASCII table
    expect(out).toContain('+---');
    expect(out).toContain('CI Lint & Typecheck');
    expect(out).toContain('macOS Desktop Check');
    // Top Offenders
    expect(out).toContain('Top Offenders');
    expect(out).toContain('lint-docs');
    expect(out).toContain('[macos-14]');
  });

  it('renders combined static + live terminal report and rules catalog', () => {
    const combined = formatTerminalReport(
      { static: createMockStaticReport(), live: createMockLiveReport() },
      { color: false },
    );
    expect(combined).toContain('Health Score:');
    expect(combined).toContain('60s Round-Up Tax:');

    const rulesOut = formatRulesListTerminal(ALL_RULES, { color: false });
    expect(rulesOut).toContain('Built-in Rules (15)');
    for (const id of ALL_RULE_IDS) {
      expect(rulesOut).toContain(id);
    }
  });
});

describe('JSON Reporter', () => {
  it('serializes StaticReport deterministically regardless of input diagnostic order', () => {
    const reportA = createMockStaticReport();
    const reportB = createMockStaticReport({
      diagnostics: [...reportA.diagnostics].reverse(),
    });

    const jsonA = formatJsonReport(reportA);
    const jsonB = formatJsonReport(reportB);
    expect(jsonA).toBe(jsonB);

    const parsed = JSON.parse(jsonA);
    expect(parsed.tool).toBe('ci-burn');
    expect(parsed.version).toBe('1.0.1');
    expect(parsed.healthScore).toBe(68);
    expect(parsed.filesScanned).toBe(2);
    expect(parsed.summary.total).toBe(3);
    expect(parsed.diagnostics).toHaveLength(3);
    // Sorted by file then line: build.yml comes before ci.yml
    expect(parsed.diagnostics[0].file).toBe('.github/workflows/build.yml');
    expect(parsed.diagnostics[1].line).toBe(1);
    expect(parsed.diagnostics[2].line).toBe(14);
  });

  it('serializes LiveReport and combined { static, live } as valid JSON', () => {
    const liveJson = formatJsonReport(createMockLiveReport());
    const liveParsed = JSON.parse(liveJson);
    expect(liveParsed.repo).toBe('acme/web-app');
    expect(liveParsed.roundUpTaxPercent).toBe(60);
    expect(liveParsed.workflows).toHaveLength(2);
    expect(liveParsed.topOffenders).toHaveLength(1);
    expect(liveParsed.samples).toBeUndefined();

    const withSamples = JSON.parse(
      formatJsonReport(createMockLiveReport(), { includeSamples: true }),
    );
    expect(withSamples.samples).toHaveLength(1);

    const combined = JSON.parse(
      formatJsonReport({
        static: createMockStaticReport(),
        live: createMockLiveReport(),
      }),
    );
    expect(combined.static.healthScore).toBe(68);
    expect(combined.live.repo).toBe('acme/web-app');
  });
});

describe('SARIF 2.1.0 Reporter', () => {
  it('maps severities and normalizes Windows/POSIX paths properly without leaking cwd', () => {
    expect(mapSeverityToSarifLevel('error')).toBe('error');
    expect(mapSeverityToSarifLevel('warning')).toBe('warning');
    expect(mapSeverityToSarifLevel('info')).toBe('note');

    expect(toRelativePosixUri('.github\\workflows\\ci.yml')).toBe('.github/workflows/ci.yml');
    expect(toRelativePosixUri('./.github/workflows/ci.yml')).toBe('.github/workflows/ci.yml');
    expect(toRelativePosixUri('/.github/workflows/ci.yml')).toBe('.github/workflows/ci.yml');

    // Absolute path inside process.cwd() must relativize cleanly instead of leaking machine path
    expect(toRelativePosixUri(path.resolve('.github/workflows/ci.yml'))).toBe(
      '.github/workflows/ci.yml',
    );
    expect(
      toRelativePosixUri(
        'C:\\workspace\\repo\\.github\\workflows\\release.yml',
        'C:\\workspace\\repo',
      ),
    ).toBe('.github/workflows/release.yml');
    expect(
      toRelativePosixUri(
        '/workspace/repo/.github/workflows/ci.yml',
        '/workspace/repo',
      ),
    ).toBe('.github/workflows/ci.yml');
    // Absolute path outside baseDir falls back to stripping drive letter / leading slash
    expect(
      toRelativePosixUri('C:\\external\\dir\\ci.yml', 'C:\\workspace\\repo'),
    ).toBe('external/dir/ci.yml');
  });

  it('relativizes absolute diagnostic file paths in buildSarifLog via baseDir', () => {
    const absFile = path.resolve('.github/workflows/ci.yml');
    const report = createMockStaticReport({
      diagnostics: [
        {
          ...createMockStaticReport().diagnostics[0],
          file: absFile,
        },
      ],
    });
    const sarif = buildSarifLog(report);
    expect(sarif.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri).toBe(
      '.github/workflows/ci.yml',
    );
  });

  it('produces spec-compliant SARIF 2.1.0 JSON with full rule definitions and results', () => {
    const report = createMockStaticReport();
    const raw = formatSarifReport(report);
    const sarif = JSON.parse(raw);

    expect(sarif.$schema).toBe(SARIF_SCHEMA_URI);
    expect(sarif.version).toBe(SARIF_VERSION);
    expect(Array.isArray(sarif.runs)).toBe(true);
    expect(sarif.runs).toHaveLength(1);

    const driver = sarif.runs[0].tool.driver;
    expect(driver.name).toBe('ci-burn');
    expect(driver.version).toBe('1.0.1');
    expect(driver.rules).toHaveLength(ALL_RULES.length);
    const ruleIds = driver.rules.map((r: { id: string }) => r.id);
    for (const id of ALL_RULE_IDS) {
      expect(ruleIds).toContain(id);
    }

    const results = sarif.runs[0].results;
    expect(results).toHaveLength(3);

    // build.yml (CB012, info -> note)
    const noteResult = results.find((r: { ruleId: string }) => r.ruleId === 'CB012');
    expect(noteResult.level).toBe('note');
    expect(noteResult.locations[0].physicalLocation.artifactLocation.uri).toBe(
      '.github/workflows/build.yml',
    );
    expect(noteResult.locations[0].physicalLocation.region.startLine).toBe(22);
    expect(noteResult.locations[0].physicalLocation.region.startColumn).toBe(9);

    // ci.yml (CB001, error -> error)
    const errResult = results.find((r: { ruleId: string }) => r.ruleId === 'CB001');
    expect(errResult.level).toBe('error');
    expect(errResult.message.text).toContain('Missing concurrency group');
    expect(errResult.locations[0].physicalLocation.region.startLine).toBe(1);
    expect(errResult.locations[0].physicalLocation.region.startColumn).toBe(1);

    // ci.yml (CB002, warning -> warning, with endLine)
    const warnResult = results.find((r: { ruleId: string }) => r.ruleId === 'CB002');
    expect(warnResult.level).toBe('warning');
    expect(warnResult.locations[0].physicalLocation.region.endLine).toBe(30);

    // Verify buildSarifLog matches parsed JSON
    expect(buildSarifLog(report)).toEqual(sarif);
  });
});

describe('Markdown Reporter', () => {
  it('renders sticky PR comment marker, summary table, and collapsible YAML fixes', () => {
    const md = formatStaticMarkdownReport(createMockStaticReport());

    expect(md.startsWith(CI_BURN_MARKDOWN_MARKER)).toBe(true);
    expect(md).toContain('68/100');
    expect(md).toContain('| Workflows scanned | 2 |');
    expect(md).toContain('| Total findings | 3 |');
    expect(md).toContain('<details>');
    expect(md).toContain('<summary>');
    expect(md).toContain('[CB001]');
    expect(md).toContain('```yaml');
    expect(md).toContain('cancel-in-progress: true');
    expect(md).toContain('</details>');
  });

  it('renders live-only and combined static + live Markdown with 60s round-up section', () => {
    const liveMd = formatLiveMarkdownReport(createMockLiveReport());
    expect(liveMd.startsWith(CI_BURN_MARKDOWN_MARKER)).toBe(true);
    expect(liveMd).toContain('acme/web-app');
    expect(liveMd).toContain('60s Round-Up Tax');
    expect(liveMd).toContain('60.0%');
    expect(liveMd).toContain('Per-Workflow Summary');
    expect(liveMd).toContain('Top Offenders');

    const combinedMd = formatMarkdownReport({
      static: createMockStaticReport(),
      live: createMockLiveReport(),
    });
    expect(combinedMd.startsWith(CI_BURN_MARKDOWN_MARKER)).toBe(true);
    expect(combinedMd).toContain('ci-burn Report');
    expect(combinedMd).toContain('Live 60-Second Round-Up Tax');
  });
});

describe('CLI Argument Parser & runCli', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('parses all supported flags, shorthands, and = syntax cleanly', () => {
    const parsed = parseCliArgs([
      '.github/workflows',
      '--format=sarif',
      '-o',
      'out/ci-burn.sarif',
      '--live',
      '--repo',
      'acme/repo',
      '--days',
      '14',
      '--limit=25',
      '--token',
      'ghp_test',
      '--config',
      '.ciburnrc.json',
      '--fail-on',
      'warning',
      '--disable',
      'cb001,CB004',
      '--no-color',
    ]);

    expect(parsed.targetPath).toBe('.github/workflows');
    expect(parsed.hasExplicitPath).toBe(true);
    expect(parsed.format).toBe('sarif');
    expect(parsed.outputPath).toBe('out/ci-burn.sarif');
    expect(parsed.live).toBe(true);
    expect(parsed.repo).toBe('acme/repo');
    expect(parsed.days).toBe(14);
    expect(parsed.limit).toBe(25);
    expect(parsed.token).toBe('ghp_test');
    expect(parsed.configPath).toBe('.ciburnrc.json');
    expect(parsed.failOn).toBe('warning');
    expect(parsed.disabledRules).toEqual(['CB001', 'CB004']);
    expect(parsed.color).toBe(false);
  });

  it('rejects invalid options and arguments with CliUsageError', () => {
    expect(() => parseCliArgs(['--does-not-exist'])).toThrow(CliUsageError);
    expect(() => parseCliArgs(['--format', 'xml'])).toThrow(CliUsageError);
    expect(() => parseCliArgs(['--fail-on', 'fatal'])).toThrow(CliUsageError);
    expect(() => parseCliArgs(['--days', '0'])).toThrow(CliUsageError);
    expect(() => parseCliArgs(['--days', 'abc'])).toThrow(CliUsageError);
    expect(() => parseCliArgs(['--limit', '-5'])).toThrow(CliUsageError);
    expect(() => parseCliArgs(['--repo', 'not-a-valid-slug'])).toThrow(CliUsageError);
    expect(() => parseCliArgs(['--disable', 'CB999'])).toThrow(CliUsageError);
    expect(() => parseCliArgs(['--output'])).toThrow(CliUsageError);
    expect(() => parseCliArgs(['a.yml', 'b.yml'])).toThrow(CliUsageError);
  });

  it('handles --help, --version, and --rules with exit code 0', async () => {
    const capture = () => {
      let out = '';
      let err = '';
      return {
        io: {
          stdout: (s: string) => { out += s; },
          stderr: (s: string) => { err += s; },
          isTTY: false,
        },
        get out() { return out; },
        get err() { return err; },
      };
    };

    const helpCap = capture();
    expect(await runCli(['--help'], helpCap.io)).toBe(0);
    expect(helpCap.out).toContain('Usage:');
    expect(helpCap.out).toContain('--fail-on');
    expect(helpCap.err).toBe('');

    const verCap = capture();
    expect(await runCli(['--version'], verCap.io)).toBe(0);
    expect(verCap.out.trim()).toBe('ci-burn v1.0.1');

    const rulesCap = capture();
    expect(await runCli(['--rules', '--no-color'], rulesCap.io)).toBe(0);
    for (const id of ALL_RULE_IDS) {
      expect(rulesCap.out).toContain(id);
    }

    const rulesJsonCap = capture();
    expect(await runCli(['--rules', '--format', 'json'], rulesJsonCap.io)).toBe(0);
    const rulesParsed = JSON.parse(rulesJsonCap.out);
    expect(rulesParsed.rules).toHaveLength(15);
  });

  it('returns exit code 2 on CLI usage errors or live-only SARIF', async () => {
    let err = '';
    const code = await runCli(['--unknown'], {
      stdout: () => {},
      stderr: (s) => { err += s; },
    });
    expect(code).toBe(2);
    expect(err).toContain('Unknown option');

    let sarifErr = '';
    const sarifCode = await runCli(['--live', '--repo', 'acme/app', '--format', 'sarif'], {
      stdout: () => {},
      stderr: (s) => { sarifErr += s; },
    });
    expect(sarifCode).toBe(2);
    expect(sarifErr).toContain('--format sarif');
  });

  it('enforces --fail-on exit codes (0 vs 1) and forwards --disable into config', async () => {
    const report = createMockStaticReport();
    const analyzeSpy = vi.fn().mockResolvedValue(report);

    let out = '';
    const errCode = await runCli(['.', '--no-color'], {
      stdout: (s) => { out += s; },
      stderr: () => {},
      analyzeTarget: analyzeSpy,
    });
    // Default --fail-on is error, and report has 1 error -> exit 1
    expect(errCode).toBe(1);
    expect(out).toContain('[CB001]');

    const passNone = await runCli(['.', '--fail-on', 'none', '--disable', 'CB001,CB012', '--no-color'], {
      stdout: () => {},
      stderr: () => {},
      analyzeTarget: analyzeSpy,
    });
    expect(passNone).toBe(0);
    const passedConfig = analyzeSpy.mock.calls[1][1];
    expect(passedConfig.disabledRules).toEqual(['CB001', 'CB012']);
    expect(passedConfig.failOn).toBe('none');

    // Warning-only report passes default --fail-on error, fails --fail-on warning
    const warnOnly = createMockStaticReport({
      diagnostics: [report.diagnostics[0]],
      summary: {
        total: 1,
        bySeverity: { error: 0, warning: 1, info: 0 },
        byCategory: { billing: 0, speed: 0, storage: 0, reliability: 1 },
        parseErrors: 0,
        suppressedCount: 0,
      },
    });
    const warnSpy = vi.fn().mockResolvedValue(warnOnly);

    expect(
      await runCli(['.', '--no-color'], {
        stdout: () => {},
        stderr: () => {},
        analyzeTarget: warnSpy,
      }),
    ).toBe(0);

    expect(
      await runCli(['.', '--fail-on', 'warning', '--no-color'], {
        stdout: () => {},
        stderr: () => {},
        analyzeTarget: warnSpy,
      }),
    ).toBe(1);
  });

  it('writes formatted reports to --output file cleanly', async () => {
    const tmp = await mkdtemp(path.join(os.tmpdir(), 'ci-burn-cli-test-'));
    tempDirs.push(tmp);

    let stdoutBuf = '';
    const outFile = path.join(tmp, 'nested', 'ci-burn.sarif');

    const code = await runCli(
      ['.', '--format', 'sarif', '--output', outFile, '--fail-on', 'none'],
      {
        stdout: (s) => { stdoutBuf += s; },
        stderr: () => {},
        cwd: tmp,
        analyzeTarget: vi.fn().mockResolvedValue(createMockStaticReport()),
      },
    );

    expect(code).toBe(0);
    expect(stdoutBuf).toBe('');
    const written = JSON.parse(await readFile(outFile, 'utf8'));
    expect(written.version).toBe('2.1.0');
    expect(written.runs[0].results).toHaveLength(3);
  });

  it('supports --live standalone and combined with static scan', async () => {
    const liveSpy = vi.fn().mockResolvedValue(createMockLiveReport());
    const staticSpy = vi.fn().mockResolvedValue(createCleanStaticReport());

    // Live-only (no explicit path)
    let liveOut = '';
    const liveCode = await runCli(['--live', '--repo', 'acme/web-app', '--days', '14', '--no-color'], {
      stdout: (s) => { liveOut += s; },
      stderr: () => {},
      runLiveProfile: liveSpy,
      analyzeTarget: staticSpy,
    });
    expect(liveCode).toBe(0);
    expect(staticSpy).not.toHaveBeenCalled();
    expect(liveSpy).toHaveBeenCalledWith(expect.objectContaining({ repo: 'acme/web-app', days: 14 }));
    expect(liveOut).toContain('60s Round-Up Tax');

    // Combined static + live (explicit path + --live)
    let combinedOut = '';
    const combinedCode = await runCli(
      ['.', '--live', '--format', 'json', '--fail-on', 'none'],
      {
        stdout: (s) => { combinedOut += s; },
        stderr: () => {},
        detectGitHubRepo: vi.fn().mockResolvedValue('acme/web-app'),
        runLiveProfile: liveSpy,
        analyzeTarget: staticSpy,
      },
    );
    expect(combinedCode).toBe(0);
    expect(staticSpy).toHaveBeenCalledTimes(1);
    const parsed = JSON.parse(combinedOut);
    expect(parsed.static.healthScore).toBe(100);
    expect(parsed.live.repo).toBe('acme/web-app');

    // Missing repo detection returns exit code 2
    let errBuf = '';
    const missingRepoCode = await runCli(['--live'], {
      stdout: () => {},
      stderr: (s) => { errBuf += s; },
      detectGitHubRepo: vi.fn().mockResolvedValue(undefined),
    });
    expect(missingRepoCode).toBe(2);
    expect(errBuf).toContain('Unable to detect GitHub repository');
  });

  it('runs end-to-end against real fixtures (bloated-ci.yml & clean-ci.yml)', async () => {
    let bloatedOut = '';
    let bloatedErr = '';
    const bloatedCode = await runCli(
      ['tests/fixtures/bloated-ci.yml', '--no-color'],
      {
        stdout: (s) => { bloatedOut += s; },
        stderr: (s) => { bloatedErr += s; },
      },
    );
    expect(bloatedErr).toBe('');
    expect(bloatedCode).toBe(1);
    expect(bloatedOut).toContain('ci-burn v1.0.1');
    expect(bloatedOut).toContain('bloated-ci.yml');
    expect(bloatedOut).toContain('Fix:');

    let cleanOut = '';
    let cleanErr = '';
    const cleanCode = await runCli(
      ['tests/fixtures/clean-ci.yml', '--no-color', '--fail-on', 'info'],
      {
        stdout: (s) => { cleanOut += s; },
        stderr: (s) => { cleanErr += s; },
      },
    );
    expect(cleanErr).toBe('');
    expect(cleanCode).toBe(0);
    expect(cleanOut).toContain('100/100');
  });
});

describe('CSV reporter', () => {
  it('escapes commas, quotes and newlines per RFC 4180', () => {
    expect(escapeCsvCell('plain')).toBe('plain');
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"' + 'say ""hi""' + '"');
    expect(escapeCsvCell('line1\nline2')).toBe('"line1\nline2"');
    expect(escapeCsvCell(undefined)).toBe('');
    expect(escapeCsvCell(42)).toBe('42');
  });

  it('neutralizes spreadsheet formula injection', () => {
    for (const bad of ['=2+5', '+2+5', '-2+5', '@SUM(A1)', '\t=2+5']) {
      expect(escapeCsvCell(bad).startsWith("'")).toBe(true);
    }
    expect(escapeCsvCell(-5)).toBe('-5');
  });

  it('static CSV has the documented columns and one row per diagnostic', () => {
    const csv = formatStaticCsvReport(createMockStaticReport());
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('file,line,column,ruleId,severity,category,jobId,message,estimatedSavings');
    expect(lines).toHaveLength(1 + createMockStaticReport().diagnostics.length);
    expect(csv).toContain('CB001');
  });

  it('live CSV has the documented columns and one row per workflow', () => {
    const report = createMockLiveReport();
    const lines = formatLiveCsvReport(report).split('\r\n');
    expect(lines[0]).toBe(
      'workflow,runs,actualSeconds,billedMinutes,roundUpTaxMinutes,roundUpTaxPercent,supersededMinutes,estimatedMonthlyCostUsd,estimatedMonthlyWasteUsd',
    );
    expect(lines).toHaveLength(1 + report.workflows.length);
    expect(lines[1]).toContain('CI Lint & Typecheck');
  });

  it('combined CSV contains both tables and --format csv parses', () => {
    const csv = formatCsvReport({ static: createMockStaticReport(), live: createMockLiveReport() });
    expect(csv).toContain('ruleId');
    expect(csv).toContain('estimatedMonthlyWasteUsd');
    expect(parseCliArgs(['--format', 'csv']).format).toBe('csv');
  });
});
