/**
 * Workflow efficiency, round-up tax, git fetch, artifact retention, and serial pipeline rules:
 * - CB010: Micro-job 60-second round-up billing tax risk
 * - CB011: Unnecessary actions/checkout fetch-depth: 0
 * - CB012: actions/upload-artifact missing retention-days (90-day default)
 * - CB015: Redundant checkout + dependency install across >=3 serial needs: jobs
 */

import path from 'node:path';
import { formatUsd, resolveRunnerDetails } from '../pricing.js';
import type { CiBurnConfig, Diagnostic, ParsedJob, ParsedStep, ParsedWorkflow, Rule } from '../types.js';

const BOOTSTRAP_ACTION_PREFIXES = [
  'actions/checkout',
  'actions/setup-node',
  'actions/setup-python',
  'actions/setup-go',
  'actions/setup-java',
  'actions/cache',
  'pnpm/action-setup',
  'oven-sh/setup-bun',
  'astral-sh/setup-uv',
  'ruby/setup-ruby',
];

const DEP_INSTALL_SEGMENT_RE =
  /^(?:\(\s*)?(?:(?:[A-Za-z_][A-Za-z0-9_]*=\S+|env|sudo|time)\s+)*(?:npm\s+(?:ci|install|i)(?:\s|$)|pnpm\s+(?:install|i)(?:\s|$)|yarn\s+install(?:\s|$)|bun\s+(?:install|i)(?:\s|$)|pip3?\s+install(?:\s|$)|poetry\s+install(?:\s|$)|uv\s+(?:sync|pip\s+install)(?:\s|$)|bundle\s+install(?:\s|$)|composer\s+install(?:\s|$)|go\s+mod\s+download(?:\s|$)|cargo\s+fetch(?:\s|$)|dotnet\s+restore(?:\s|$))/;

function extractShellSegments(runScript: string): string[] {
  const segments: string[] = [];
  for (const rawLine of runScript.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const withoutComment = trimmed.replace(/\s+#.*$/, '');
    for (const seg of withoutComment.split(/\s*(?:&&|\|\||;)\s*/)) {
      const clean = seg.trim();
      if (clean) segments.push(clean);
    }
  }
  return segments;
}

function isDependencyInstallCommand(cmd: string): boolean {
  if (/^npm\s+(?:install|i)\b.*(?:^|\s)(-g|--global|--location=global)(?:\s|$)/.test(cmd)) {
    return false;
  }
  if (DEP_INSTALL_SEGMENT_RE.test(cmd)) {
    return true;
  }
  // Bare `yarn` or `yarn --frozen-lockfile` (flags only, no subcommand like `yarn test`)
  const bareYarn = cmd.match(
    /^(?:\(\s*)?(?:(?:[A-Za-z_][A-Za-z0-9_]*=\S+|env|sudo|time)\s+)*yarn(?:\s+(.*))?$/,
  );
  if (bareYarn) {
    const args = (bareYarn[1] ?? '').trim();
    if (args.length === 0) return true;
    return args.split(/\s+/).every((token) => token.startsWith('-'));
  }
  return false;
}

const HEAVY_MICRO_JOB_RE =
  /\b(build|compile|test|tests|unit|integration|e2e|end-to-end|playwright|cypress|selenium|docker|deploy|release|publish|migrate|benchmark|perf|load-test|fuzz|coverage|xcodebuild|gradle|maven|package|bundle)\b/i;

const LIGHTWEIGHT_CHECK_RE =
  /\b(lint|linter|format|fmt|prettier|eslint|biome|typecheck|type-check|tsc|types|mypy|pyright|ruff|flake8|black|isort|spell|cspell|codespell|markdown|markdownlint|yamllint|actionlint|shellcheck|hadolint|commitlint|style|stylecheck|check|validate|audit|links|link-check|docs|vet|clippy|rubocop|ktlint|echo)\b/i;

const FULL_HISTORY_WORKFLOW_OR_JOB_RE =
  /(?:^|[-_.\s/])(release|changelog|changesets?|semantic-release|release-please|version|bump|sonar|sonarcloud|sonarqube|codeql|gitleaks|trufflehog|secret-scan|secrets|security|commitlint|danger|affected|deploy|publish|mirror|sync|backport|pages|gh-pages)(?:$|[-_.\s.])/i;

const FULL_HISTORY_ACTION_PREFIXES = [
  'sonarsource/',
  'github/codeql-action',
  'changesets/action',
  'googleapis/release-please-action',
  'cycjimmy/semantic-release-action',
  'softprops/action-gh-release',
  'ncipollo/release-action',
  'gitleaks/',
  'trufflesecurity/trufflehog',
  'wagoid/commitlint-github-action',
  'nrwl/nx-set-shas',
  'tj-actions/changed-files',
  'dorny/paths-filter',
  'peaceiris/actions-gh-pages',
  'jamesives/github-pages-deploy-action',
  'goreleaser/goreleaser-action',
  'autofix-ci/action',
  'nxtlvlsoftware/git-subtree-action',
];

const FULL_HISTORY_RUN_RE =
  /\b(semantic-release|changeset|standard-version|release-it|conventional-changelog|git\s+(?:log|rev-list|describe|diff|merge-base|shortlog|tag|blame|cherry-pick|subtree|cat-file|format-patch)|goreleaser|sonar-scanner|gitleaks|trufflehog|nx\s+affected|turbo\b.*--filter|commitlint|pre-commit|prek)\b|--from-ref\b|github\.event\.pull_request\.base\.sha|github\.event\.before|GITHUB_BASE_REF/i;

const FULL_HISTORY_ENV_RE = /github\.event\.pull_request\.base\.sha|github\.event\.before/i;

function getActionBaseName(uses?: string): string {
  if (!uses) return '';
  return uses.split('@')[0].trim().toLowerCase();
}

function isTruthyWithOption(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    return trimmed.length > 0 && trimmed !== 'false' && trimmed !== '0';
  }
  return false;
}

function isBootstrapOrInstallStep(step: ParsedStep): boolean {
  if (step.uses) {
    const base = getActionBaseName(step.uses);
    if (BOOTSTRAP_ACTION_PREFIXES.some((prefix) => base === prefix || base.startsWith(`${prefix}/`))) {
      return true;
    }
  }
  if (step.run && !step.uses) {
    const segments = extractShellSegments(step.run);
    if (segments.length > 0 && segments.every(isDependencyInstallCommand)) {
      return true;
    }
  }
  return false;
}

function isLightweightMicroJob(job: ParsedJob): boolean {
  if (job.uses) return false;
  if (job.needs.length > 0) return false;
  if (job.strategy?.matrix && job.strategy.matrix.estimatedCombinations > 1) return false;
  if (job.services || job.container) return false;
  if (job.steps.length === 0 || job.steps.length > 5) return false;

  const jobHeader = `${job.id} ${job.name ?? ''}`;
  if (HEAVY_MICRO_JOB_RE.test(jobHeader)) {
    return false;
  }

  const workSteps = job.steps.filter((step) => !isBootstrapOrInstallStep(step));
  if (workSteps.length === 0 || workSteps.length > 3) {
    return false;
  }

  // If total steps exceed 3 (e.g. checkout + setup-node + npm ci + lint), require <= 2 work steps
  if (job.steps.length > 3 && workSteps.length > 2) {
    return false;
  }

  for (const step of workSteps) {
    const text = `${step.name ?? ''}\n${step.uses ?? ''}\n${step.run ?? ''}`;
    if (HEAVY_MICRO_JOB_RE.test(text)) {
      return false;
    }
  }

  // Confirm at least one positive lightweight signal (or tiny <= 3-step job with no heavy workloads)
  if (LIGHTWEIGHT_CHECK_RE.test(jobHeader)) {
    return true;
  }

  const allWorkStepsLightweight = workSteps.every((step) => {
    const text = `${step.name ?? ''}\n${step.uses ?? ''}\n${step.run ?? ''}`;
    return LIGHTWEIGHT_CHECK_RE.test(text);
  });

  return allWorkStepsLightweight || job.steps.length <= 3;
}

function needsFullGitHistory(workflow: ParsedWorkflow, job: ParsedJob): boolean {
  const baseFile = path.basename(workflow.file, path.extname(workflow.file));
  if (
    FULL_HISTORY_WORKFLOW_OR_JOB_RE.test(baseFile) ||
    (workflow.name && FULL_HISTORY_WORKFLOW_OR_JOB_RE.test(workflow.name)) ||
    FULL_HISTORY_WORKFLOW_OR_JOB_RE.test(job.id) ||
    (job.name && FULL_HISTORY_WORKFLOW_OR_JOB_RE.test(job.name))
  ) {
    return true;
  }

  if (workflow.on['release']) {
    return true;
  }
  const push = workflow.on['push'];
  if (push?.tags && push.tags.length > 0 && !push.branches) {
    return true;
  }

  for (const step of job.steps) {
    const base = getActionBaseName(step.uses);
    if (FULL_HISTORY_ACTION_PREFIXES.some((prefix) => base === prefix || base.startsWith(prefix))) {
      return true;
    }
    if (step.run && FULL_HISTORY_RUN_RE.test(step.run)) {
      return true;
    }
    if (Object.values(step.env).some((v) => FULL_HISTORY_ENV_RE.test(v))) {
      return true;
    }
  }

  return false;
}

function jobHasCheckout(job: ParsedJob): boolean {
  return job.steps.some((step) => getActionBaseName(step.uses) === 'actions/checkout');
}

function jobHasDependencyInstall(job: ParsedJob): boolean {
  return job.steps.some((step) => {
    if (!step.run) return false;
    const segments = extractShellSegments(step.run);
    return segments.some(isDependencyInstallCommand);
  });
}

function jobHasDependencyCache(job: ParsedJob): boolean {
  return job.steps.some((step) => {
    const base = getActionBaseName(step.uses);
    if (
      base === 'actions/cache' ||
      base === 'actions/cache/restore' ||
      base === 'actions/cache/save' ||
      base === 'swatinem/rust-cache' ||
      base === 'mozilla-actions/sccache-action'
    ) {
      return true;
    }
    if (
      (base === 'actions/setup-node' ||
        base === 'actions/setup-python' ||
        base === 'actions/setup-go') &&
      isTruthyWithOption(step.with['cache'])
    ) {
      return true;
    }
    if (base === 'astral-sh/setup-uv' && isTruthyWithOption(step.with['enable-cache'])) {
      return true;
    }
    return false;
  });
}

function jobUploadsArtifact(job: ParsedJob): boolean {
  return job.steps.some((step) => getActionBaseName(step.uses) === 'actions/upload-artifact');
}

function jobDownloadsArtifact(job: ParsedJob): boolean {
  return job.steps.some((step) => getActionBaseName(step.uses) === 'actions/download-artifact');
}

/**
 * Find the longest serial dependency chain of jobs (connected via `needs:`)
 * where every job in the chain repeats both `actions/checkout` and dependency installation.
 */
function findLongestRedundantSerialChain(workflow: ParsedWorkflow): ParsedJob[] {
  const qualifyingIds = new Set<string>();
  for (const job of workflow.jobs) {
    if (!job.uses && jobHasCheckout(job) && jobHasDependencyInstall(job)) {
      qualifyingIds.add(job.id);
    }
  }

  if (qualifyingIds.size < 3) {
    return [];
  }

  // Build adjacency list from dependency -> dependent across the full workflow DAG
  const dependents = new Map<string, string[]>();
  for (const job of workflow.jobs) {
    for (const depId of job.needs) {
      if (!workflow.jobsById[depId] || depId === job.id) continue;
      const list = dependents.get(depId) ?? [];
      list.push(job.id);
      dependents.set(depId, list);
    }
  }

  let bestChain: string[] = [];

  function dfs(currentId: string, visited: Set<string>, qualifyingPath: string[]): void {
    const nextQualifying = qualifyingIds.has(currentId)
      ? [...qualifyingPath, currentId]
      : qualifyingPath;

    if (nextQualifying.length > bestChain.length) {
      bestChain = nextQualifying;
    }

    const nextIds = dependents.get(currentId) ?? [];
    for (const nextId of nextIds) {
      if (visited.has(nextId)) continue;
      visited.add(nextId);
      dfs(nextId, visited, nextQualifying);
      visited.delete(nextId);
    }
  }

  for (const job of workflow.jobs) {
    const visited = new Set<string>([job.id]);
    dfs(job.id, visited, []);
  }

  return bestChain
    .map((id) => workflow.jobsById[id])
    .filter((j): j is ParsedJob => j !== undefined);
}

function getWritePermissionSignature(permissions: unknown): string {
  if (!permissions || typeof permissions !== 'object' || Array.isArray(permissions)) {
    return typeof permissions === 'string' && permissions.toLowerCase() === 'write-all'
      ? 'write-all'
      : '';
  }
  return Object.entries(permissions as Record<string, unknown>)
    .filter(([, level]) => String(level).trim().toLowerCase() === 'write')
    .map(([scope]) => scope.trim().toLowerCase())
    .sort()
    .join(',');
}

/**
 * CB010: Micro-job 60-second round-up billing tax risk.
 */
export const cb010MicroJobRoundUpTax: Rule = {
  id: 'CB010',
  title: 'Micro-job 60-second round-up tax risk',
  category: 'billing',
  defaultSeverity: 'warning',
  description:
    'Detects >=3 tiny independent lightweight jobs on the same runner that each bill a full rounded-up minute instead of sharing one combined job.',
  check(workflow: ParsedWorkflow, config: CiBurnConfig): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];
    const byExecutionGroup = new Map<string, ParsedJob[]>();

    for (const job of workflow.jobs) {
      if (!isLightweightMicroJob(job)) continue;
      if (job.runsOn.length === 0) continue;

      const details = resolveRunnerDetails(job.runsOn, config.customRunnerRates);
      if (details.isDynamic) continue;

      // Only group micro-jobs that actually run under the same condition and write-permission scope
      // (avoids false positives on mutually exclusive `if:` dispatch/label jobs and least-privilege jobs).
      const runnerKey = job.runsOn.map((r) => r.toLowerCase()).sort().join(',');
      const ifKey = (job.if ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
      const writePermKey = getWritePermissionSignature(job.permissions);
      const groupKey = `${runnerKey}::${ifKey}::${writePermKey}`;
      const group = byExecutionGroup.get(groupKey) ?? [];
      group.push(job);
      byExecutionGroup.set(groupKey, group);
    }

    for (const group of byExecutionGroup.values()) {
      if (group.length < 3) continue;

      const firstJob = group[0];
      const runnerLabel = firstJob.runsOn.join(', ');
      const details = resolveRunnerDetails(firstJob.runsOn, config.customRunnerRates);
      const jobIds = group.map((j) => j.id);
      const count = group.length;
      const savedMinutesPerRun = count - 1;
      const reductionPct = Math.round((savedMinutesPerRun / count) * 100);
      const monthlySavingsUsd =
        savedMinutesPerRun * details.ratePerMinuteUsd * config.monthlyRunEstimate;

      const savingsStr =
        monthlySavingsUsd > 0
          ? `~${savedMinutesPerRun} billed min/run (~${reductionPct}% less billing on these checks, ~${formatUsd(monthlySavingsUsd)}/mo at ${config.monthlyRunEstimate} runs)`
          : `~${savedMinutesPerRun} billed min/run (~${reductionPct}% fewer runner boots)`;

      diagnostics.push({
        ruleId: 'CB010',
        severity: 'warning',
        category: 'billing',
        file: workflow.file,
        line: firstJob.loc.line,
        column: firstJob.loc.column,
        endLine: firstJob.loc.endLine,
        jobId: firstJob.id,
        message: `Workflow splits ${count} lightweight micro-jobs (${jobIds.join(', ')}) on ${runnerLabel}, triggering GitHub's 60-second round-up billing tax.`,
        why: `GitHub rounds every job's execution time UP to the next whole minute. ${count} independent sub-minute jobs bill at least ${count} full minutes plus ${count}x VM boot and checkout overhead instead of 1 combined job.`,
        estimatedSavings: savingsStr,
        fixYaml: [
          'jobs:',
          '  checks:',
          `    runs-on: ${runnerLabel}`,
          '    timeout-minutes: 10',
          '    steps:',
          '      - uses: actions/checkout@v4',
          `      # Run ${jobIds.join(', ')} sequentially in one job to avoid ${count}x 60s billing round-up`,
          '      - run: npm run lint && npm run format:check && npm run typecheck',
        ].join('\n'),
      });
    }

    return diagnostics;
  },
};

/**
 * CB011: `actions/checkout` with `fetch-depth: 0` on non-release/non-changelog/non-sonar/non-codeql jobs.
 */
export const cb011UnnecessaryFullClone: Rule = {
  id: 'CB011',
  title: 'Unnecessary full git clone (fetch-depth: 0)',
  category: 'speed',
  defaultSeverity: 'info',
  description:
    'Detects actions/checkout with fetch-depth: 0 in jobs that do not perform releases, changelogs, Sonar/CodeQL scanning, or git-history analysis.',
  check(workflow: ParsedWorkflow, _config: CiBurnConfig): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];

    for (const job of workflow.jobs) {
      if (job.uses) continue;
      if (needsFullGitHistory(workflow, job)) continue;

      for (const step of job.steps) {
        if (getActionBaseName(step.uses) !== 'actions/checkout') continue;

        const fetchDepth = step.with['fetch-depth'];
        const isFullClone = fetchDepth === 0 || String(fetchDepth ?? '').trim() === '0';
        if (!isFullClone) continue;

        const loc = step.withLocs['fetch-depth'] ?? step.usesLoc ?? step.loc;

        diagnostics.push({
          ruleId: 'CB011',
          severity: 'info',
          category: 'speed',
          file: workflow.file,
          line: loc.line,
          column: loc.column,
          endLine: loc.endLine,
          jobId: job.id,
          message: `Job "${job.id}" uses fetch-depth: 0 on actions/checkout without a detected release, changelog, Sonar, or CodeQL requirement.`,
          why: 'Downloading the full commit history on every CI job increases clone time, network I/O, and billable runner minutes on mature repositories.',
          estimatedSavings: '5–45s faster checkout per job on mature repositories',
          fixYaml: [
            '- uses: actions/checkout@v4',
            '  with:',
            '    fetch-depth: 1',
          ].join('\n'),
        });
      }
    }

    return diagnostics;
  },
};

/**
 * CB012: `actions/upload-artifact` missing `retention-days`, defaulting to 90 days storage billing.
 */
export const cb012MissingArtifactRetention: Rule = {
  id: 'CB012',
  title: 'Missing retention-days on upload-artifact',
  category: 'storage',
  defaultSeverity: 'info',
  description:
    'Detects actions/upload-artifact steps without explicit retention-days (which defaults to 90 days of storage billing).',
  check(workflow: ParsedWorkflow, _config: CiBurnConfig): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];

    for (const job of workflow.jobs) {
      if (job.uses) continue;

      for (const step of job.steps) {
        if (getActionBaseName(step.uses) !== 'actions/upload-artifact') continue;

        const retention = step.with['retention-days'];
        const hasRetention =
          (typeof retention === 'number' && Number.isFinite(retention) && retention > 0) ||
          (typeof retention === 'string' && retention.trim().length > 0);
        if (hasRetention) continue;

        const loc = step.usesLoc ?? step.loc;
        const artifactName =
          step.with['name'] !== undefined ? String(step.with['name']) : 'build-artifacts';
        const artifactPath =
          step.with['path'] !== undefined ? String(step.with['path']) : 'dist/';

        diagnostics.push({
          ruleId: 'CB012',
          severity: 'info',
          category: 'storage',
          file: workflow.file,
          line: loc.line,
          column: loc.column,
          endLine: loc.endLine,
          jobId: job.id,
          message: `Job "${job.id}" uses actions/upload-artifact without retention-days (defaults to 90 days).`,
          why: 'GitHub retains uploaded artifacts for 90 days by default, accumulating recurring storage billing for transient build logs, coverage reports, and test outputs.',
          estimatedSavings: 'Up to 92% lower artifact storage usage (7 days vs 90 days)',
          fixYaml: [
            '- uses: actions/upload-artifact@v4',
            '  with:',
            `    name: ${artifactName}`,
            `    path: ${artifactPath}`,
            '    retention-days: 7',
          ].join('\n'),
        });
      }
    }

    return diagnostics;
  },
};

/**
 * CB015: Redundant `actions/checkout` + dependency install repeated across >=3 serial `needs:` jobs
 * without artifact/cache sharing.
 */
export const cb015RedundantSerialInstalls: Rule = {
  id: 'CB015',
  title: 'Redundant checkout and installs across serial jobs',
  category: 'speed',
  defaultSeverity: 'warning',
  description:
    'Detects >=3 serial jobs linked by needs: that each repeat actions/checkout and dependency installation without cache or artifact sharing.',
  check(workflow: ParsedWorkflow, _config: CiBurnConfig): Diagnostic[] {
    const chain = findLongestRedundantSerialChain(workflow);
    if (chain.length < 3) {
      return [];
    }

    // Safe when the chain shares build/dependency state via artifacts or every job uses dependency caching
    const sharesArtifacts =
      chain.some(jobUploadsArtifact) && chain.some(jobDownloadsArtifact);
    const allCached = chain.every(jobHasDependencyCache);

    if (sharesArtifacts || allCached) {
      return [];
    }

    const firstJob = chain[0];
    const chainIds = chain.map((j) => j.id);

    return [
      {
        ruleId: 'CB015',
        severity: 'warning',
        category: 'speed',
        file: workflow.file,
        line: firstJob.loc.line,
        column: firstJob.loc.column,
        endLine: firstJob.loc.endLine,
        jobId: firstJob.id,
        message: `Serial job chain (${chainIds.join(' -> ')}) repeats checkout and dependency installation across ${chain.length} sequential jobs without cache or artifact sharing.`,
        why: `Each sequential job provisions a fresh runner, re-clones the repository, and reinstalls all dependencies from scratch, multiplying setup latency and billed minutes.`,
        estimatedSavings: `30–120s per run across ${chain.length} serial jobs`,
        fixYaml: [
          '# Combine sequential steps into one job, or cache dependencies & pass build artifacts:',
          '- uses: actions/upload-artifact@v4',
          '  with:',
          '    name: build-output',
          '    path: dist/',
          '    retention-days: 1',
        ].join('\n'),
      },
    ];
  },
};

export const EFFICIENCY_RULES: readonly Rule[] = [
  cb010MicroJobRoundUpTax,
  cb011UnnecessaryFullClone,
  cb012MissingArtifactRetention,
  cb015RedundantSerialInstalls,
];
