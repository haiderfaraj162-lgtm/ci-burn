import { describe, expect, it } from 'vitest';
import {
  GitHubApiError,
  analyzeLiveRuns,
  detectGitHubRepo,
  parseGitHubRemoteUrl,
  resolveGitHubToken,
  runLiveProfile,
} from '../src/live/index.js';
import type {
  ExecFileFn,
  FetchFn,
  GitHubWorkflowJob,
  GitHubWorkflowRun,
} from '../src/live/index.js';

function jsonResponse(
  body: unknown,
  init?: { status?: number; statusText?: string; headers?: Record<string, string> },
): Response {
  return new Response(JSON.stringify(body), {
    status: init?.status ?? 200,
    statusText: init?.statusText ?? 'OK',
    headers: {
      'content-type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
}

function makeRun(overrides: Partial<GitHubWorkflowRun> & { id: number }): GitHubWorkflowRun {
  return {
    workflow_id: 100,
    name: 'CI',
    path: '.github/workflows/ci.yml',
    head_branch: 'main',
    head_sha: `sha-${overrides.id}`,
    event: 'pull_request',
    status: 'completed',
    conclusion: 'success',
    run_attempt: 1,
    created_at: '2026-12-15T10:00:00Z',
    updated_at: '2026-12-15T10:05:00Z',
    html_url: `https://github.com/acme/demo/actions/runs/${overrides.id}`,
    ...overrides,
  };
}

function makeJob(
  overrides: Partial<GitHubWorkflowJob> & { id: number; run_id: number },
): GitHubWorkflowJob {
  return {
    name: 'test',
    workflow_name: 'CI',
    status: 'completed',
    conclusion: 'success',
    started_at: '2026-12-15T10:00:00Z',
    completed_at: '2026-12-15T10:00:12Z',
    labels: ['ubuntu-latest'],
    run_attempt: 1,
    html_url: `https://github.com/acme/demo/actions/runs/${overrides.run_id}/job/${overrides.id}`,
    ...overrides,
  };
}

function addSecondsIso(baseIso: string, seconds: number): string {
  return new Date(Date.parse(baseIso) + seconds * 1000).toISOString();
}

describe('parseGitHubRemoteUrl & detectGitHubRepo', () => {
  it('parses HTTPS, SSH, and credentialed GitHub remote URLs cleanly', () => {
    expect(parseGitHubRemoteUrl('https://github.com/octocat/hello-world.git')).toBe(
      'octocat/hello-world',
    );
    expect(parseGitHubRemoteUrl('https://github.com/octocat/hello-world')).toBe(
      'octocat/hello-world',
    );
    expect(parseGitHubRemoteUrl('https://github.com/octocat/hello-world/')).toBe(
      'octocat/hello-world',
    );
    expect(
      parseGitHubRemoteUrl('https://x-access-token:ghs_secret@github.com/octocat/my.repo.git'),
    ).toBe('octocat/my.repo');
    expect(parseGitHubRemoteUrl('git@github.com:octocat/hello-world.git')).toBe(
      'octocat/hello-world',
    );
    expect(parseGitHubRemoteUrl('git@github.com:octocat/hello.world')).toBe(
      'octocat/hello.world',
    );
    expect(parseGitHubRemoteUrl('ssh://git@github.com/octocat/hello-world.git')).toBe(
      'octocat/hello-world',
    );
    expect(parseGitHubRemoteUrl('git://github.com/octocat/hello-world.git')).toBe(
      'octocat/hello-world',
    );
  });

  it('returns undefined for non-GitHub or malformed remote URLs', () => {
    expect(parseGitHubRemoteUrl('https://gitlab.com/octocat/hello-world.git')).toBeUndefined();
    expect(parseGitHubRemoteUrl('git@bitbucket.org:octocat/hello-world.git')).toBeUndefined();
    expect(parseGitHubRemoteUrl('https://github.com/only-owner')).toBeUndefined();
    expect(parseGitHubRemoteUrl('not-a-valid-url')).toBeUndefined();
    expect(parseGitHubRemoteUrl('')).toBeUndefined();
  });

  it('prefers GITHUB_REPOSITORY env var and falls back to git remote get-url origin', async () => {
    let gitCalled = false;
    const mockExec: ExecFileFn = async () => {
      gitCalled = true;
      return { stdout: 'git@github.com:fallback/repo.git\n', stderr: '' };
    };

    const fromEnv = await detectGitHubRepo('/tmp/repo', {
      env: { GITHUB_REPOSITORY: 'ci-org/ci-burn' },
      execFileFn: mockExec,
    });
    expect(fromEnv).toBe('ci-org/ci-burn');
    expect(gitCalled).toBe(false);

    const fromGitSsh = await detectGitHubRepo('/tmp/repo', {
      env: {},
      execFileFn: mockExec,
    });
    expect(fromGitSsh).toBe('fallback/repo');
    expect(gitCalled).toBe(true);

    const fromGitHttps = await detectGitHubRepo('/tmp/repo', {
      env: {},
      execFileFn: async () => ({
        stdout: 'https://github.com/acme/web-app.git\n',
        stderr: '',
      }),
    });
    expect(fromGitHttps).toBe('acme/web-app');

    const failedGit = await detectGitHubRepo('/tmp/no-git', {
      env: {},
      execFileFn: async () => {
        throw Object.assign(new Error('not a git repository'), { code: 'ENOENT' });
      },
    });
    expect(failedGit).toBeUndefined();
  });
});

describe('resolveGitHubToken', () => {
  it('resolves explicit token -> GITHUB_TOKEN -> GH_TOKEN -> gh auth token', async () => {
    const ghExec: ExecFileFn = async (file, args) => {
      expect(file).toBe('gh');
      expect(args).toEqual(['auth', 'token']);
      return { stdout: 'gho_from_cli\n', stderr: '' };
    };

    expect(
      await resolveGitHubToken('ghp_explicit', {
        env: { GITHUB_TOKEN: 'ghp_env', GH_TOKEN: 'ghp_gh' },
        execFileFn: ghExec,
      }),
    ).toBe('ghp_explicit');

    expect(
      await resolveGitHubToken(undefined, {
        env: { GITHUB_TOKEN: 'ghp_env', GH_TOKEN: 'ghp_gh' },
        execFileFn: ghExec,
      }),
    ).toBe('ghp_env');

    expect(
      await resolveGitHubToken(undefined, {
        env: { GH_TOKEN: 'ghp_gh' },
        execFileFn: ghExec,
      }),
    ).toBe('ghp_gh');

    expect(
      await resolveGitHubToken(undefined, {
        env: {},
        execFileFn: ghExec,
      }),
    ).toBe('gho_from_cli');
  });

  it('gracefully returns undefined when gh CLI is missing (ENOENT)', async () => {
    const enoentExec: ExecFileFn = async () => {
      const err = new Error('spawn gh ENOENT') as NodeJS.ErrnoException;
      err.code = 'ENOENT';
      throw err;
    };

    const token = await resolveGitHubToken(undefined, {
      env: {},
      execFileFn: enoentExec,
    });
    expect(token).toBeUndefined();
  });
});

describe('analyzeLiveRuns billing & waste calculations', () => {
  it('computes exact 60-second round-up tax math (five 12s jobs = 60s actual vs 5 billed mins = 4m / 80% tax)', () => {
    const base = '2026-12-15T12:00:00Z';
    const run = makeRun({ id: 1, created_at: base });
    const jobs: GitHubWorkflowJob[] = [
      makeJob({ id: 11, run_id: 1, name: 'lint', started_at: base, completed_at: addSecondsIso(base, 12) }),
      makeJob({ id: 12, run_id: 1, name: 'typecheck', started_at: base, completed_at: addSecondsIso(base, 12) }),
      makeJob({ id: 13, run_id: 1, name: 'format', started_at: base, completed_at: addSecondsIso(base, 12) }),
      makeJob({ id: 14, run_id: 1, name: 'spellcheck', started_at: base, completed_at: addSecondsIso(base, 12) }),
      makeJob({ id: 15, run_id: 1, name: 'audit', started_at: base, completed_at: addSecondsIso(base, 12) }),
    ];

    const report = analyzeLiveRuns([run], new Map([[1, jobs]]), {
      repo: 'acme/micro',
      requestedDays: 30,
      generatedAt: new Date('2026-12-15T13:00:00Z'),
    });

    expect(report.runsAnalyzed).toBe(1);
    expect(report.jobsAnalyzed).toBe(5);
    expect(report.totalActualSeconds).toBe(60);
    expect(report.totalBilledMinutes).toBe(5);
    expect(report.roundUpTaxMinutes).toBe(4);
    expect(report.roundUpTaxPercent).toBe(80);
    expect(report.supersededBurnMinutes).toBe(0);
    expect(report.rerunBurnMinutes).toBe(0);

    // 5 billed mins * $0.006/min = $0.030; 4 tax mins * $0.006/min = $0.024
    expect(report.totalCostUsd).toBeCloseTo(0.03, 6);
    expect(report.totalWasteCostUsd).toBeCloseTo(0.024, 6);

    // Tiny 12s span clamps observedDays to 1 -> safe 30x monthly projection (not 216,000x!)
    expect(report.daysAnalyzed).toBe(1);
    expect(report.estimatedMonthlyCostUsd).toBeCloseTo(0.9, 6);
    expect(report.estimatedMonthlyWasteUsd).toBeCloseTo(0.72, 6);

    expect(report.workflows).toHaveLength(1);
    expect(report.workflows[0].subMinuteJobCount).toBe(5);
    expect(report.workflows[0].avgJobActualSeconds).toBe(12);
    expect(report.topOffenders.length).toBe(5);
    expect(report.topOffenders[0].roundUpTaxPercent).toBe(80);
    expect(report.topOffenders[0].reason).toMatch(/80%.*60s round-up tax/i);
  });

  it('prices Linux, Windows, macOS, and self-hosted runners using verified 2026 rates & custom overrides', () => {
    const t0 = '2026-12-01T00:00:00Z';
    const t1 = '2026-12-11T00:00:00Z'; // 10-day observed span -> 3x monthly multiplier

    const run1 = makeRun({ id: 1, created_at: t0 });
    const run2 = makeRun({ id: 2, created_at: t1 });

    const jobs1: GitHubWorkflowJob[] = [
      // Linux 2c ($0.006/min), 60s -> 1 min billed, 0s tax -> $0.006
      makeJob({
        id: 101,
        run_id: 1,
        name: 'linux-test',
        labels: ['ubuntu-latest'],
        started_at: t0,
        completed_at: addSecondsIso(t0, 60),
      }),
      // Windows 2c ($0.010/min), 90s -> 2 mins billed, 30s (0.5m) tax -> $0.020 billed, $0.005 tax
      makeJob({
        id: 102,
        run_id: 1,
        name: 'win-test',
        labels: ['windows-latest'],
        started_at: t0,
        completed_at: addSecondsIso(t0, 90),
      }),
    ];

    const jobs2: GitHubWorkflowJob[] = [
      // macOS standard ($0.062/min), 30s -> 1 min billed, 30s (0.5m) tax -> $0.062 billed, $0.031 tax
      makeJob({
        id: 201,
        run_id: 2,
        name: 'ios-lint',
        labels: ['macos-14'],
        started_at: t1,
        completed_at: addSecondsIso(t1, 30),
      }),
      // Self-hosted ($0.000/min), 15s -> 1 min billed, 45s (0.75m) tax -> $0.000 billed
      makeJob({
        id: 202,
        run_id: 2,
        name: 'self-hosted-job',
        labels: ['self-hosted', 'linux'],
        started_at: t1,
        completed_at: addSecondsIso(t1, 15),
      }),
      // Skipped & incomplete jobs should be excluded cleanly
      makeJob({
        id: 203,
        run_id: 2,
        name: 'skipped-job',
        conclusion: 'skipped',
        started_at: t1,
        completed_at: t1,
      }),
      makeJob({
        id: 204,
        run_id: 2,
        name: 'in-progress-job',
        status: 'in_progress',
        conclusion: null,
        started_at: t1,
        completed_at: null,
      }),
    ];

    const report = analyzeLiveRuns(
      [run1, run2],
      new Map([
        [1, jobs1],
        [2, jobs2],
      ]),
      { repo: 'acme/multi-os', requestedDays: 30 },
    );

    expect(report.jobsAnalyzed).toBe(4);
    expect(report.totalBilledMinutes).toBe(5);
    expect(report.roundUpTaxMinutes).toBeCloseTo(1.75, 4);
    expect(report.totalCostUsd).toBeCloseTo(0.006 + 0.02 + 0.062 + 0, 6);
    expect(report.totalWasteCostUsd).toBeCloseTo(0 + 0.005 + 0.031 + 0, 6);
    expect(report.daysAnalyzed).toBeCloseTo(10, 1);

    // 10-day span -> ~3x monthly projection
    expect(report.estimatedMonthlyCostUsd).toBeCloseTo(0.088 * 3, 2);
    expect(report.estimatedMonthlyWasteUsd).toBeCloseTo(0.036 * 3, 2);

    // Top offender should be the expensive macOS micro-job
    expect(report.topOffenders[0].jobName).toBe('ios-lint');
    expect(report.topOffenders[0].runnerLabel).toBe('macos-14');

    // Custom runner rate overrides self-hosted pricing cleanly
    const withCustomRate = analyzeLiveRuns(
      [run1, run2],
      new Map([
        [1, jobs1],
        [2, jobs2],
      ]),
      {
        repo: 'acme/multi-os',
        requestedDays: 30,
        customRunnerRates: { 'self-hosted': 0.02 },
      },
    );
    expect(withCustomRate.totalCostUsd).toBeCloseTo(0.088 + 0.02, 6);
    expect(withCustomRate.totalWasteCostUsd).toBeCloseTo(0.036 + 0.015, 6);
  });

  it('tracks superseded/cancelled burn without double-counting round-up waste', () => {
    const t0 = '2026-12-10T10:00:00Z';
    const cancelledRun = makeRun({
      id: 10,
      name: 'PR Checks',
      conclusion: 'cancelled',
      created_at: t0,
    });
    const partialCancelRun = makeRun({
      id: 11,
      name: 'PR Checks',
      conclusion: 'failure',
      created_at: '2026-12-11T10:00:00Z',
    });

    const jobs10 = [
      // 45s -> 1 billed min (cancelled run) -> $0.006 total, $0.006 waste (not $0.0075!)
      makeJob({
        id: 1001,
        run_id: 10,
        name: 'build',
        conclusion: 'cancelled',
        started_at: t0,
        completed_at: addSecondsIso(t0, 45),
      }),
      // 75s -> 2 billed mins (cancelled run) -> $0.012 total, $0.012 waste
      makeJob({
        id: 1002,
        run_id: 10,
        name: 'test',
        conclusion: 'cancelled',
        started_at: t0,
        completed_at: addSecondsIso(t0, 75),
      }),
    ];

    const jobs11 = [
      // Normal completed job: 60s -> 1 billed min, 0 tax -> $0.006 cost, $0 waste
      makeJob({
        id: 1101,
        run_id: 11,
        name: 'build',
        conclusion: 'success',
        started_at: '2026-12-11T10:00:00Z',
        completed_at: addSecondsIso('2026-12-11T10:00:00Z', 60),
      }),
      // Individually cancelled job inside fail-fast run: 20s -> 1 billed min cancelled burn
      makeJob({
        id: 1102,
        run_id: 11,
        name: 'e2e',
        conclusion: 'cancelled',
        started_at: '2026-12-11T10:00:00Z',
        completed_at: addSecondsIso('2026-12-11T10:00:00Z', 20),
      }),
    ];

    const report = analyzeLiveRuns(
      [cancelledRun, partialCancelRun],
      new Map([
        [10, jobs10],
        [11, jobs11],
      ]),
      { repo: 'acme/cancel-burn', requestedDays: 30 },
    );

    expect(report.supersededBurnMinutes).toBe(4); // 1 + 2 + 1
    expect(report.totalBilledMinutes).toBe(5);
    expect(report.totalCostUsd).toBeCloseTo(0.03, 6);
    // Waste is 4 cancelled mins ($0.024) + 0 tax on the 60s normal job = $0.024 <= totalCostUsd
    expect(report.totalWasteCostUsd).toBeCloseTo(0.024, 6);
    expect(report.totalWasteCostUsd).toBeLessThanOrEqual(report.totalCostUsd);
    expect(report.samples?.filter((s) => s.isSuperseded)).toHaveLength(3);
    expect(report.topOffenders.some((o) => /cancelled/i.test(o.reason))).toBe(true);
  });

  it('detects rerun/flaky burn via run_attempt > 1 AND duplicate runs after failure on same workflow_id + head_sha', () => {
    const t0 = '2026-12-01T10:00:00Z';
    const t1 = '2026-12-01T10:15:00Z';
    const t2 = '2026-12-02T10:00:00Z';
    const t3 = '2026-12-02T10:05:00Z';

    const runs: GitHubWorkflowRun[] = [
      // Pair A: same workflow_id=50 + head_sha='deadbeef', first failed, second succeeded -> second is flaky rerun!
      makeRun({
        id: 1,
        workflow_id: 50,
        name: 'Test Suite',
        head_sha: 'deadbeef',
        conclusion: 'failure',
        run_attempt: 1,
        created_at: t0,
      }),
      makeRun({
        id: 2,
        workflow_id: 50,
        name: 'Test Suite',
        head_sha: 'deadbeef',
        conclusion: 'success',
        run_attempt: 1,
        created_at: t1,
      }),
      // Explicit GitHub rerun (run_attempt: 2)
      makeRun({
        id: 3,
        workflow_id: 50,
        name: 'Test Suite',
        head_sha: 'cafebabe',
        conclusion: 'success',
        run_attempt: 2,
        created_at: t2,
      }),
      // Pair B: same workflow_id=50 + head_sha='clean123', first SUCCEEDED, second SUCCEEDED -> NOT flaky rerun!
      makeRun({
        id: 4,
        workflow_id: 50,
        name: 'Test Suite',
        head_sha: 'clean123',
        conclusion: 'success',
        run_attempt: 1,
        created_at: t2,
      }),
      makeRun({
        id: 5,
        workflow_id: 50,
        name: 'Test Suite',
        head_sha: 'clean123',
        conclusion: 'success',
        run_attempt: 1,
        created_at: t3,
      }),
    ];

    const jobsMap = new Map<number, GitHubWorkflowJob[]>([
      [
        1,
        [makeJob({ id: 10, run_id: 1, name: 'flaky-e2e', started_at: t0, completed_at: addSecondsIso(t0, 120) })],
      ],
      [
        2,
        [makeJob({ id: 20, run_id: 2, name: 'flaky-e2e', started_at: t1, completed_at: addSecondsIso(t1, 120) })],
      ],
      [
        3,
        [makeJob({ id: 30, run_id: 3, name: 'flaky-e2e', run_attempt: 2, started_at: t2, completed_at: addSecondsIso(t2, 180) })],
      ],
      [
        4,
        [makeJob({ id: 40, run_id: 4, name: 'stable-unit', started_at: t2, completed_at: addSecondsIso(t2, 60) })],
      ],
      [
        5,
        [makeJob({ id: 50, run_id: 5, name: 'stable-unit', started_at: t3, completed_at: addSecondsIso(t3, 60) })],
      ],
    ]);

    const report = analyzeLiveRuns(runs, jobsMap, { repo: 'acme/flaky' });

    // Run 2 (2 mins) + Run 3 (3 mins) = 5 rerun burn mins; Runs 1, 4, 5 are NOT reruns.
    expect(report.rerunBurnMinutes).toBe(5);
    expect(report.samples?.find((s) => s.jobId === 10)?.isRerun).toBe(false);
    expect(report.samples?.find((s) => s.jobId === 20)?.isRerun).toBe(true);
    expect(report.samples?.find((s) => s.jobId === 30)?.isRerun).toBe(true);
    expect(report.samples?.find((s) => s.jobId === 40)?.isRerun).toBe(false);
    expect(report.samples?.find((s) => s.jobId === 50)?.isRerun).toBe(false);
    expect(report.topOffenders[0].jobName).toBe('flaky-e2e');
    expect(report.topOffenders[0].reason).toMatch(/rerun/i);
  });

  it('guards monthly projection when observed window is only 1 hour', () => {
    const start = '2026-12-20T10:00:00Z';
    const oneHourLater = '2026-12-20T11:00:00Z';

    const runs = [
      makeRun({ id: 1, created_at: start }),
      makeRun({ id: 2, created_at: oneHourLater }),
    ];
    const jobs = new Map<number, GitHubWorkflowJob[]>([
      [1, [makeJob({ id: 1, run_id: 1, started_at: start, completed_at: addSecondsIso(start, 60) })]],
      [2, [makeJob({ id: 2, run_id: 2, started_at: oneHourLater, completed_at: addSecondsIso(oneHourLater, 60) })]],
    ]);

    const report = analyzeLiveRuns(runs, jobs, { repo: 'acme/burst', requestedDays: 30 });

    // 1-hour span must clamp to observedDays = 1 -> 30x monthly projection, NOT 720x
    expect(report.daysAnalyzed).toBe(1);
    expect(report.totalCostUsd).toBeCloseTo(0.012, 6);
    expect(report.estimatedMonthlyCostUsd).toBeCloseTo(0.012 * 30, 6);
  });
});

describe('runLiveProfile with mocked fetch', () => {
  it('fetches runs and jobs with auth headers, workflow filter, and bounded concurrency <= 5', async () => {
    const now = new Date('2026-12-22T12:00:00Z');
    const runs: GitHubWorkflowRun[] = Array.from({ length: 12 }, (_, idx) => {
      const id = idx + 1;
      const dayOffset = idx;
      const created = new Date(now.getTime() - dayOffset * 86_400_000).toISOString();
      return makeRun({
        id,
        workflow_id: id % 2 === 0 ? 200 : 100,
        name: id % 2 === 0 ? 'Deploy' : 'CI',
        path: id % 2 === 0 ? '.github/workflows/deploy.yml' : '.github/workflows/ci.yml',
        created_at: created,
      });
    });

    let activeJobFetches = 0;
    let maxConcurrentJobFetches = 0;
    const requestedUrls: string[] = [];

    const mockFetch: FetchFn = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      requestedUrls.push(url);

      const headers = new Headers(init?.headers);
      expect(headers.get('authorization')).toBe('Bearer ghp_test_token');
      expect(headers.get('x-github-api-version')).toBe('2022-11-28');

      if (url.includes('/actions/runs?')) {
        expect(url).toContain('per_page=100');
        expect(url).toContain('created=');
        return jsonResponse({ total_count: runs.length, workflow_runs: runs });
      }

      const jobMatch = url.match(/\/actions\/runs\/(\d+)\/jobs/);
      if (jobMatch) {
        activeJobFetches += 1;
        maxConcurrentJobFetches = Math.max(maxConcurrentJobFetches, activeJobFetches);
        await new Promise((resolve) => setTimeout(resolve, 15));
        activeJobFetches -= 1;

        const runId = Number.parseInt(jobMatch[1], 10);
        const parent = runs.find((r) => r.id === runId)!;
        return jsonResponse({
          total_count: 1,
          jobs: [
            makeJob({
              id: runId * 10,
              run_id: runId,
              name: 'lint',
              started_at: parent.created_at,
              completed_at: addSecondsIso(parent.created_at, 12),
            }),
          ],
        });
      }

      return jsonResponse({ message: 'Unexpected URL' }, { status: 404 });
    };

    // All 12 runs: verify concurrency cap <= 5
    const fullReport = await runLiveProfile({
      repo: 'acme/concurrency-test',
      token: 'ghp_test_token',
      days: 30,
      limit: 50,
      fetchFn: mockFetch,
      now,
    });

    expect(fullReport.runsAnalyzed).toBe(12);
    expect(fullReport.jobsAnalyzed).toBe(12);
    expect(fullReport.roundUpTaxPercent).toBe(80);
    expect(maxConcurrentJobFetches).toBeGreaterThan(1);
    expect(maxConcurrentJobFetches).toBeLessThanOrEqual(5);
    expect(fullReport.workflows).toHaveLength(2);

    // Filter by workflow filename (`ci.yml`) -> only 6 runs should fetch jobs
    const filteredUrls: string[] = [];
    const filteredReport = await runLiveProfile({
      repo: 'acme/concurrency-test',
      token: 'ghp_test_token',
      workflow: 'ci.yml',
      fetchFn: async (input, init) => {
        const url = typeof input === 'string' ? input : input.toString();
        filteredUrls.push(url);
        return mockFetch(input, init);
      },
      now,
    });

    expect(filteredReport.runsAnalyzed).toBe(6);
    expect(filteredReport.workflows).toHaveLength(1);
    expect(filteredReport.workflows[0].workflowName).toBe('CI');
    expect(filteredUrls.filter((u) => u.includes('/jobs'))).toHaveLength(6);
  });

  it('throws clear actionable error when GitHub token is missing', async () => {
    const enoentExec: ExecFileFn = async () => {
      throw Object.assign(new Error('spawn gh ENOENT'), { code: 'ENOENT' });
    };

    await expect(
      runLiveProfile({
        repo: 'acme/demo',
        env: {},
        execFileFn: enoentExec,
        fetchFn: async () => {
          throw new Error('fetch should not be called without a token');
        },
      }),
    ).rejects.toMatchObject({
      name: 'GitHubApiError',
      code: 'MISSING_TOKEN',
      message: expect.stringContaining('Set GITHUB_TOKEN or authenticate with gh auth login'),
    });
  });

  it('throws actionable rate-limit error with reset time from x-ratelimit-reset on 403', async () => {
    const now = new Date('2026-12-22T12:00:00Z');
    const resetEpochSec = Math.floor(Date.parse('2026-12-22T12:45:00Z') / 1000);

    const rateLimitedFetch: FetchFn = async () =>
      jsonResponse(
        { message: 'API rate limit exceeded for user ID 12345.' },
        {
          status: 403,
          statusText: 'Forbidden',
          headers: {
            'x-ratelimit-remaining': '0',
            'x-ratelimit-reset': String(resetEpochSec),
          },
        },
      );

    let caught: unknown;
    try {
      await runLiveProfile({
        repo: 'acme/rate-limited',
        token: 'ghp_valid',
        fetchFn: rateLimitedFetch,
        now,
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(GitHubApiError);
    const apiErr = caught as GitHubApiError;
    expect(apiErr.code).toBe('RATE_LIMITED');
    expect(apiErr.status).toBe(403);
    expect(apiErr.rateLimitResetAt).toBe('2026-12-22T12:45:00.000Z');
    expect(apiErr.message).toContain('2026-12-22T12:45:00.000Z');
    expect(apiErr.message).toMatch(/45 min/);
  });

  it('throws clear actionable errors for 401 unauthorized, 403 forbidden, 404 private/missing repo, and invalid repo', async () => {
    // 401 Unauthorized
    await expect(
      runLiveProfile({
        repo: 'acme/demo',
        token: 'bad_token',
        fetchFn: async () =>
          jsonResponse({ message: 'Bad credentials' }, { status: 401, statusText: 'Unauthorized' }),
      }),
    ).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      status: 401,
      message: expect.stringMatching(/401.*GITHUB_TOKEN/i),
    });

    // 403 Forbidden (missing scope, NOT rate limit)
    await expect(
      runLiveProfile({
        repo: 'acme/private-repo',
        token: 'ghp_limited',
        fetchFn: async () =>
          jsonResponse(
            { message: 'Resource not accessible by integration' },
            {
              status: 403,
              statusText: 'Forbidden',
              headers: { 'x-ratelimit-remaining': '4999' },
            },
          ),
      }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
      status: 403,
      message: expect.stringMatching(/actions:read/i),
    });

    // 404 Not Found / private repo without actions:read
    await expect(
      runLiveProfile({
        repo: 'acme/missing-repo',
        token: 'ghp_valid',
        fetchFn: async () =>
          jsonResponse({ message: 'Not Found' }, { status: 404, statusText: 'Not Found' }),
      }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
      message: expect.stringMatching(/404.*actions:read/i),
    });

    // Invalid repo format
    await expect(
      runLiveProfile({
        repo: 'not-a-valid-repo-slug',
        token: 'ghp_valid',
        fetchFn: async () => jsonResponse({}),
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_REPO',
      message: expect.stringMatching(/owner\/repo/i),
    });
  });

  it('handles empty workflow run history cleanly', async () => {
    const report = await runLiveProfile({
      repo: 'acme/empty',
      token: 'ghp_valid',
      days: 14,
      fetchFn: async () => jsonResponse({ total_count: 0, workflow_runs: [] }),
      now: new Date('2026-12-22T00:00:00Z'),
    });

    expect(report.repo).toBe('acme/empty');
    expect(report.daysAnalyzed).toBe(14);
    expect(report.runsAnalyzed).toBe(0);
    expect(report.jobsAnalyzed).toBe(0);
    expect(report.totalBilledMinutes).toBe(0);
    expect(report.roundUpTaxPercent).toBe(0);
    expect(report.totalCostUsd).toBe(0);
    expect(report.estimatedMonthlyCostUsd).toBe(0);
    expect(report.workflows).toEqual([]);
    expect(report.topOffenders).toEqual([]);
    expect(report.samples).toEqual([]);
  });

  it('paginates runs (honoring limit cap) and multi-page jobs, plus supports apiBaseUrl and network error reporting', async () => {
    const base = '2026-12-20T00:00:00Z';
    const page1Runs = Array.from({ length: 100 }, (_, i) =>
      makeRun({ id: i + 1, created_at: base }),
    );
    const page2Runs = Array.from({ length: 50 }, (_, i) =>
      makeRun({ id: 101 + i, created_at: base }),
    );
    const page1Jobs = Array.from({ length: 100 }, (_, i) =>
      makeJob({
        id: 5000 + i,
        run_id: 1,
        name: `matrix-${i}`,
        started_at: base,
        completed_at: addSecondsIso(base, 60),
      }),
    );
    const page2Jobs = [
      makeJob({
        id: 6001,
        run_id: 1,
        name: 'matrix-100',
        started_at: base,
        completed_at: addSecondsIso(base, 60),
      }),
    ];

    const seenBaseHosts = new Set<string>();
    const paginatedFetch: FetchFn = async (input) => {
      const url = new URL(typeof input === 'string' ? input : input.toString());
      seenBaseHosts.add(url.origin);

      if (url.pathname.endsWith('/actions/runs')) {
        const page = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
        if (page === 1) {
          return jsonResponse({ total_count: 150, workflow_runs: page1Runs });
        }
        return jsonResponse({ total_count: 150, workflow_runs: page2Runs });
      }

      if (url.pathname.endsWith('/actions/runs/1/jobs')) {
        const page = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
        return jsonResponse({
          total_count: 101,
          jobs: page === 1 ? page1Jobs : page2Jobs,
        });
      }

      // Remaining runs return 0 jobs so test stays fast & exact
      return jsonResponse({ total_count: 0, jobs: [] });
    };

    const report = await runLiveProfile({
      repo: 'acme/enterprise-app',
      token: 'ghp_ghes',
      limit: 105,
      apiBaseUrl: 'https://github.acme.internal/api/v3/',
      fetchFn: paginatedFetch,
      now: new Date('2026-12-22T00:00:00Z'),
    });

    expect(Array.from(seenBaseHosts)).toEqual(['https://github.acme.internal']);
    expect(report.runsAnalyzed).toBe(105);
    expect(report.jobsAnalyzed).toBe(101);
    expect(report.totalBilledMinutes).toBe(101);
    expect(report.roundUpTaxMinutes).toBe(0);

    // Network failure produces structured NETWORK_ERROR
    await expect(
      runLiveProfile({
        repo: 'acme/offline',
        token: 'ghp_valid',
        fetchFn: async () => {
          throw new TypeError('fetch failed: ECONNREFUSED');
        },
      }),
    ).rejects.toMatchObject({
      name: 'GitHubApiError',
      code: 'NETWORK_ERROR',
      message: expect.stringContaining('ECONNREFUSED'),
    });
  });
});
