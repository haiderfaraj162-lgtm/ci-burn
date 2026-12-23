/**
 * Dependency and build caching rules:
 * - CB005: Uncached actions/setup-node
 * - CB006: Uncached actions/setup-python or astral-sh/setup-uv
 * - CB007: Uncached Go, Rust, or Docker build/setup steps
 * - CB013: Unpinned npm install / yarn install instead of npm ci / --frozen-lockfile
 */

import type { CiBurnConfig, Diagnostic, ParsedJob, ParsedStep, ParsedWorkflow, Rule } from '../types.js';

const GENERIC_CACHE_ACTIONS = [
  'actions/cache',
  'actions/cache/restore',
  'actions/cache/save',
];

const RUST_CACHE_ACTIONS = [
  'swatinem/rust-cache',
  'mozilla-actions/sccache-action',
  'taiki-e/cache-cargo-install-action',
  ...GENERIC_CACHE_ACTIONS,
];

const CARGO_RUN_RE =
  /(?:^|[\s;&|(])cargo\s+(?:build|test|check|clippy|run|bench|nextest|install|doc|package|publish|fetch)\b/m;

const CARGO_PREBUILT_ARCHIVE_RE = /\bcargo\s+nextest\b[\s\S]*--archive-file\b|--archive-file\b[\s\S]*\bcargo\s+nextest\b/;

const NODE_DEP_INSTALL_OR_BUILD_RE =
  /\b(?:npm\s+(?:ci|install|i)(?!\s+(?:-g|--global))|pnpm\s+(?:install|i|dlx|run|test|build|exec)|yarn(?:\s|$)|bun\s+(?:install|i)|corepack)\b/i;

const PYTHON_DEP_INSTALL_RE =
  /\b(?:pip3?\s+install|pipenv\s+install|poetry\s+install|pdm\s+install|hatch\b|flit\b|uv\s+(?:sync|pip|run|tool)|tox\b|nox\b|pytest\b|mypy\b|pre-commit\b|prek\b)\b/i;

function isExplicitlyDisabled(value: unknown): boolean {
  if (value === false) return true;
  if (typeof value === 'string') {
    return value.trim().toLowerCase() === 'false';
  }
  return false;
}

function jobHasCachedPnpmSetup(job: ParsedJob): boolean {
  return job.steps.some((step) => {
    const base = getActionBaseName(step.uses);
    return (
      (base === 'pnpm/action-setup' || base === 'pnpm/setup') &&
      isTruthyWithOption(step.with['cache'])
    );
  });
}

function jobInstallsNodeDependencies(job: ParsedJob): boolean {
  const nonSetupSteps = job.steps.filter((s) => {
    const base = getActionBaseName(s.uses);
    return base !== 'actions/checkout' && base !== 'actions/setup-node';
  });
  // Keep flagging minimal synthetic jobs that contain only setup-node
  if (nonSetupSteps.length === 0) return true;

  for (const step of nonSetupSteps) {
    const base = getActionBaseName(step.uses);
    if (base === 'pnpm/action-setup' || base === 'pnpm/setup') {
      if (isTruthyWithOption(step.with['run_install'])) return true;
    }
    if (step.run && NODE_DEP_INSTALL_OR_BUILD_RE.test(step.run)) {
      return true;
    }
  }
  return false;
}

function jobInstallsPythonDependencies(job: ParsedJob): boolean {
  const nonSetupSteps = job.steps.filter((s) => {
    const base = getActionBaseName(s.uses);
    return base !== 'actions/checkout' && base !== 'actions/setup-python';
  });
  // Keep flagging minimal synthetic jobs that contain only setup-python
  if (nonSetupSteps.length === 0) return true;

  for (const step of nonSetupSteps) {
    if (step.run && PYTHON_DEP_INSTALL_RE.test(step.run)) {
      return true;
    }
  }
  return false;
}

function extractActionMajorVersion(
  step: ParsedStep,
  rawText: string,
): number | undefined {
  const ref = step.uses?.split('@')[1]?.trim();
  if (ref) {
    const tagMatch = ref.match(/^v(\d+)(?:\.|$)/i);
    if (tagMatch) {
      return Number.parseInt(tagMatch[1], 10);
    }
  }
  // Check trailing version comment for SHA-pinned actions (e.g. `# v7.1.0` or `# actions/setup-go@v3`)
  const lineNum = step.usesLoc?.line ?? step.loc.line;
  const line = rawText.split(/\r?\n/)[lineNum - 1] ?? '';
  const commentMatch = line.match(/#.*?(?:@|\b)v(\d+)(?:\.\d+)*\b/i);
  if (commentMatch) {
    return Number.parseInt(commentMatch[1], 10);
  }
  return undefined;
}

function jobHasRustCache(job: ParsedJob): boolean {
  return job.steps.some((step) => {
    const base = getActionBaseName(step.uses);
    if (RUST_CACHE_ACTIONS.includes(base)) {
      return true;
    }
    // `moonrepo/setup-rust` enables Cargo caching by default unless `cache: false`
    if (base === 'moonrepo/setup-rust' && !isExplicitlyDisabled(step.with['cache'])) {
      return true;
    }
    // Local composite actions dedicated to Rust setup/caching (e.g. `./.github/actions/rust-lint-setup`)
    if (base.startsWith('./') && /\b(?:rust|cargo|cache)\b/i.test(base.replace(/[-_/]/g, ' '))) {
      return true;
    }
    return false;
  });
}

function jobHasEarlierFrozenYarnInstall(job: ParsedJob, beforeIndex: number): boolean {
  return job.steps.some(
    (s) =>
      s.index < beforeIndex &&
      typeof s.run === 'string' &&
      /\byarn\b[^\n]*(?:--immutable|--frozen-lockfile)\b/.test(s.run),
  );
}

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

function isEnabledTrueOption(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    return trimmed === 'true' || trimmed.includes('${{');
  }
  return false;
}

function jobHasGenericCache(job: ParsedJob): boolean {
  return job.steps.some((step) => {
    const base = getActionBaseName(step.uses);
    return GENERIC_CACHE_ACTIONS.includes(base);
  });
}

function detectNodePackageManager(job: ParsedJob): 'npm' | 'pnpm' | 'yarn' {
  for (const step of job.steps) {
    const base = getActionBaseName(step.uses);
    if (base === 'pnpm/action-setup') return 'pnpm';
    if (step.run) {
      if (/\bpnpm\s+(?:install|i|run|test|build)\b/.test(step.run)) return 'pnpm';
      if (/\byarn\b/.test(step.run)) return 'yarn';
    }
  }
  return 'npm';
}

function detectPythonCacheManager(job: ParsedJob): 'pip' | 'poetry' | 'pipenv' {
  for (const step of job.steps) {
    if (!step.run) continue;
    if (/\bpoetry\s+install\b/.test(step.run)) return 'poetry';
    if (/\bpipenv\s+install\b/.test(step.run)) return 'pipenv';
  }
  return 'pip';
}

/**
 * Split a shell `run` script into individual executable command segments,
 * stripping full-line comments and trailing inline comments cleanly.
 */
function extractShellCommands(runScript: string): string[] {
  const commands: string[] = [];
  const rawLines = runScript.split(/\r?\n/);

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    // Strip simple trailing `# ...` comments outside quotes (approximate & safe)
    const withoutComment = trimmed.replace(/\s+#.*$/, '');
    const segments = withoutComment.split(/\s*(?:&&|\|\||;)\s*/);
    for (const seg of segments) {
      const clean = seg.trim();
      if (clean) {
        commands.push(clean);
      }
    }
  }

  return commands;
}

function findUnpinnedInstallCommand(
  step: ParsedStep,
): { tool: 'npm' | 'yarn'; command: string } | undefined {
  if (!step.run) return undefined;

  const commands = extractShellCommands(step.run);
  for (const cmd of commands) {
    // Anchor at command position (allowing optional leading env assignments / sudo / time / subshell)
    // so log messages like `echo "run npm install"` and `pnpm install` never false-positive.
    const npmMatch = cmd.match(
      /^(?:\(\s*)?(?:(?:[A-Za-z_][A-Za-z0-9_]*=\S+|env|sudo|time)\s+)*npm\s+(?:install|i)(?:\s+(.*))?$/,
    );
    if (npmMatch) {
      const args = npmMatch[1] ?? '';
      // Ignore global tool installs (`npm install -g ...`, `npm i --global ...`, `--location=global`)
      // and ad-hoc `--no-save` script installs.
      if (/(?:^|\s)(-g|--global|--location=global|--no-save)(?:\s|$)/.test(args)) {
        continue;
      }
      return { tool: 'npm', command: cmd };
    }

    // Match `yarn install` (without `--frozen-lockfile`, `--immutable`, or explicit `--no-immutable`)
    const yarnInstallMatch = cmd.match(
      /^(?:\(\s*)?(?:(?:[A-Za-z_][A-Za-z0-9_]*=\S+|env|sudo|time)\s+)*yarn\s+install(?:\s+(.*))?$/,
    );
    if (yarnInstallMatch) {
      const args = yarnInstallMatch[1] ?? '';
      if (/(?:^|\s)(--frozen-lockfile|--immutable|--no-immutable)(?:\s|$)/.test(args)) {
        continue;
      }
      if (commands.some((c) => /\byarn\s+dedupe\s+--check\b/.test(c))) {
        continue;
      }
      return { tool: 'yarn', command: cmd };
    }

    // Bare `yarn` (with optional flags only, not subcommands like `yarn test` or `yarn global add`)
    const bareYarnMatch = cmd.match(
      /^(?:\(\s*)?(?:(?:[A-Za-z_][A-Za-z0-9_]*=\S+|env|sudo|time)\s+)*yarn(?:\s+(.*))?$/,
    );
    if (bareYarnMatch) {
      const args = (bareYarnMatch[1] ?? '').trim();
      if (commands.some((c) => /\byarn\s+dedupe\s+--check\b/.test(c))) {
        continue;
      }
      if (args.length === 0) {
        return { tool: 'yarn', command: cmd };
      }
      const tokens = args.split(/\s+/);
      const onlyFlags = tokens.every((t) => t.startsWith('-'));
      const hasLockFlag = tokens.some(
        (t) => t === '--frozen-lockfile' || t === '--immutable' || t === '--no-immutable',
      );
      if (onlyFlags && !hasLockFlag) {
        return { tool: 'yarn', command: cmd };
      }
    }
  }

  return undefined;
}

/**
 * CB005: `actions/setup-node` without `cache` when no `actions/cache` step exists in the job.
 */
export const cb005UncachedNode: Rule = {
  id: 'CB005',
  title: 'Uncached actions/setup-node',
  category: 'speed',
  defaultSeverity: 'warning',
  description:
    'Detects actions/setup-node without built-in cache configuration when no actions/cache step is present in the job.',
  check(workflow: ParsedWorkflow, _config: CiBurnConfig): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];

    for (const job of workflow.jobs) {
      if (job.uses || jobHasGenericCache(job) || jobHasCachedPnpmSetup(job)) {
        continue;
      }
      if (!jobInstallsNodeDependencies(job)) {
        continue;
      }

      const pkgManager = detectNodePackageManager(job);
      let reportedForJob = false;

      for (const step of job.steps) {
        if (getActionBaseName(step.uses) !== 'actions/setup-node') {
          continue;
        }
        if (isTruthyWithOption(step.with['cache'])) {
          reportedForJob = true;
          continue;
        }
        if (reportedForJob) {
          continue;
        }
        reportedForJob = true;

        const loc = step.usesLoc ?? step.loc;
        const nodeVersion =
          step.with['node-version'] !== undefined ? String(step.with['node-version']) : '20';

        diagnostics.push({
          ruleId: 'CB005',
          severity: 'warning',
          category: 'speed',
          file: workflow.file,
          line: loc.line,
          column: loc.column,
          endLine: loc.endLine,
          jobId: job.id,
          message: `Job "${job.id}" uses actions/setup-node without dependency caching.`,
          why: 'Re-downloading Node packages from the registry on every run adds 20–90 seconds of wall-clock latency and billable runner minutes.',
          estimatedSavings: '20–60s per run (30–60% faster dependency installs)',
          fixYaml: [
            '- uses: actions/setup-node@v4',
            '  with:',
            `    node-version: '${nodeVersion}'`,
            `    cache: '${pkgManager}'`,
          ].join('\n'),
        });
      }
    }

    return diagnostics;
  },
};

/**
 * CB006: `actions/setup-python` without `cache` or `astral-sh/setup-uv` without `enable-cache: true`.
 */
export const cb006UncachedPython: Rule = {
  id: 'CB006',
  title: 'Uncached Python / uv setup',
  category: 'speed',
  defaultSeverity: 'warning',
  description:
    'Detects actions/setup-python without cache or astral-sh/setup-uv without enable-cache: true when no actions/cache step exists.',
  check(workflow: ParsedWorkflow, _config: CiBurnConfig): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];

    for (const job of workflow.jobs) {
      if (job.uses || jobHasGenericCache(job)) {
        continue;
      }

      const hasUvStep = job.steps.some(
        (s) => getActionBaseName(s.uses) === 'astral-sh/setup-uv',
      );
      const pythonManager = detectPythonCacheManager(job);
      const installsPythonDeps = jobInstallsPythonDependencies(job);

      for (const step of job.steps) {
        const base = getActionBaseName(step.uses);

        if (base === 'actions/setup-python') {
          if (isTruthyWithOption(step.with['cache']) || hasUvStep || !installsPythonDeps) {
            continue;
          }

          const loc = step.usesLoc ?? step.loc;
          const pyVersion =
            step.with['python-version'] !== undefined ? String(step.with['python-version']) : '3.12';

          diagnostics.push({
            ruleId: 'CB006',
            severity: 'warning',
            category: 'speed',
            file: workflow.file,
            line: loc.line,
            column: loc.column,
            endLine: loc.endLine,
            jobId: job.id,
            message: `Job "${job.id}" uses actions/setup-python without dependency caching.`,
            why: 'Without caching wheels and package downloads, every CI run re-fetches and rebuilds Python dependencies from PyPI.',
            estimatedSavings: '20–90s per run',
            fixYaml: [
              '- uses: actions/setup-python@v5',
              '  with:',
              `    python-version: '${pyVersion}'`,
              `    cache: '${pythonManager}'`,
            ].join('\n'),
          });
        } else if (base === 'astral-sh/setup-uv') {
          // `astral-sh/setup-uv` enables caching automatically when `cache-dependency-glob` is set
          // unless `enable-cache: false` explicitly disables it.
          const uvCacheEnabled =
            isEnabledTrueOption(step.with['enable-cache']) ||
            (!isExplicitlyDisabled(step.with['enable-cache']) &&
              isTruthyWithOption(step.with['cache-dependency-glob']));
          if (uvCacheEnabled) {
            continue;
          }

          const loc = step.usesLoc ?? step.loc;

          diagnostics.push({
            ruleId: 'CB006',
            severity: 'warning',
            category: 'speed',
            file: workflow.file,
            line: loc.line,
            column: loc.column,
            endLine: loc.endLine,
            jobId: job.id,
            message: `Job "${job.id}" uses astral-sh/setup-uv without enable-cache: true.`,
            why: 'Leaving uv cache persistence disabled forces fresh PyPI downloads and wheel unpacking on every workflow run.',
            estimatedSavings: '15–60s per run',
            fixYaml: [
              '- uses: astral-sh/setup-uv@v5',
              '  with:',
              '    enable-cache: true',
            ].join('\n'),
          });
        }
      }
    }

    return diagnostics;
  },
};

/**
 * CB007: Uncached Go, Rust, or Docker build/setup steps.
 */
export const cb007UncachedBuildToolchains: Rule = {
  id: 'CB007',
  title: 'Uncached Go, Rust, or Docker build',
  category: 'speed',
  defaultSeverity: 'warning',
  description:
    'Detects actions/setup-go without cache, Rust cargo jobs without Swatinem/rust-cache or actions/cache, and docker/build-push-action without cache-from and cache-to.',
  check(workflow: ParsedWorkflow, _config: CiBurnConfig): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];

    for (const job of workflow.jobs) {
      if (job.uses) continue;

      const hasGenericCache = jobHasGenericCache(job);
      const hasRustCache = jobHasRustCache(job);
      let reportedRustForJob = false;

      for (const step of job.steps) {
        const base = getActionBaseName(step.uses);

        // 1. Go (`actions/setup-go` — v4+ defaults `cache: true`; flag explicit `cache: false` or v1-v3 without cache)
        if (base === 'actions/setup-go' && !hasGenericCache) {
          const explicitlyDisabled = isExplicitlyDisabled(step.with['cache']);
          const majorVersion = extractActionMajorVersion(step, workflow.rawText);
          const defaultsToCached = majorVersion !== undefined && majorVersion >= 4;
          const hasGoCache =
            !explicitlyDisabled &&
            (isEnabledTrueOption(step.with['cache']) ||
              isTruthyWithOption(step.with['cache-dependency-path']) ||
              defaultsToCached);

          if (!hasGoCache) {
            const loc = step.usesLoc ?? step.loc;
            const goVersion =
              step.with['go-version'] !== undefined ? String(step.with['go-version']) : '1.23';

            diagnostics.push({
              ruleId: 'CB007',
              severity: 'warning',
              category: 'speed',
              file: workflow.file,
              line: loc.line,
              column: loc.column,
              endLine: loc.endLine,
              jobId: job.id,
              message: explicitlyDisabled
                ? `Job "${job.id}" disables Go caching (cache: false) on actions/setup-go.`
                : `Job "${job.id}" uses actions/setup-go without caching enabled.`,
              why: 'Enabling Go module and build caching prevents cold module downloads and recompilation on every run.',
              estimatedSavings: '20–90s per run',
              fixYaml: [
                '- uses: actions/setup-go@v5',
                '  with:',
                `    go-version: '${goVersion}'`,
                '    cache: true',
              ].join('\n'),
            });
          }
          continue;
        }

        // 2. Docker (`docker/build-push-action`)
        if (base === 'docker/build-push-action') {
          const hasCacheFrom = isTruthyWithOption(step.with['cache-from']);
          const hasCacheTo = isTruthyWithOption(step.with['cache-to']);

          if (!hasCacheFrom || !hasCacheTo) {
            const loc = step.usesLoc ?? step.loc;
            const missingParts = [
              !hasCacheFrom ? 'cache-from' : undefined,
              !hasCacheTo ? 'cache-to' : undefined,
            ].filter(Boolean);

            diagnostics.push({
              ruleId: 'CB007',
              severity: 'warning',
              category: 'speed',
              file: workflow.file,
              line: loc.line,
              column: loc.column,
              endLine: loc.endLine,
              jobId: job.id,
              message: `Job "${job.id}" runs docker/build-push-action without ${missingParts.join(' and ')}.`,
              why: 'Without Buildx layer caching (cache-from + cache-to), Docker rebuilds every image layer from scratch on every workflow run.',
              estimatedSavings: '1–4 min per Docker build',
              fixYaml: [
                '- uses: docker/build-push-action@v6',
                '  with:',
                '    context: .',
                '    cache-from: type=gha',
                '    cache-to: type=gha,mode=max',
              ].join('\n'),
            });
          }
          continue;
        }

        // 3. Rust (`cargo` run steps or `actions-rs/cargo`, excluding prebuilt `--archive-file` runs)
        if (!hasRustCache && !reportedRustForJob) {
          const isCargoStep =
            base === 'actions-rs/cargo' ||
            (typeof step.run === 'string' &&
              CARGO_RUN_RE.test(step.run) &&
              !CARGO_PREBUILT_ARCHIVE_RE.test(step.run));

          if (isCargoStep) {
            reportedRustForJob = true;
            const loc = step.runLoc ?? step.usesLoc ?? step.loc;

            diagnostics.push({
              ruleId: 'CB007',
              severity: 'warning',
              category: 'speed',
              file: workflow.file,
              line: loc.line,
              column: loc.column,
              endLine: loc.endLine,
              jobId: job.id,
              message: `Job "${job.id}" runs Cargo without Swatinem/rust-cache or actions/cache.`,
              why: 'Rust crate compilation is CPU-intensive; rebuilding dependencies from scratch on every run wastes several minutes of billable runner time.',
              estimatedSavings: '1–5 min per run (up to 70% faster Rust builds)',
              fixYaml: '- uses: Swatinem/rust-cache@v2',
            });
          }
        }
      }
    }

    return diagnostics;
  },
};

/**
 * CB013: `npm install` or unpinned `yarn install` used instead of `npm ci` / `--frozen-lockfile`.
 */
export const cb013UnpinnedPackageInstall: Rule = {
  id: 'CB013',
  title: 'Use npm ci / frozen lockfile in CI',
  category: 'speed',
  defaultSeverity: 'warning',
  description:
    'Detects npm install or yarn install without --frozen-lockfile/--immutable in CI run steps (ignoring global -g installs).',
  check(workflow: ParsedWorkflow, _config: CiBurnConfig): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];

    for (const job of workflow.jobs) {
      if (job.uses) continue;

      for (const step of job.steps) {
        const match = findUnpinnedInstallCommand(step);
        if (!match) continue;
        if (match.tool === 'yarn' && jobHasEarlierFrozenYarnInstall(job, step.index)) {
          continue;
        }

        const loc = step.runLoc ?? step.loc;

        if (match.tool === 'npm') {
          diagnostics.push({
            ruleId: 'CB013',
            severity: 'warning',
            category: 'speed',
            file: workflow.file,
            line: loc.line,
            column: loc.column,
            endLine: loc.endLine,
            jobId: job.id,
            message: `Job "${job.id}" runs "npm install" instead of "npm ci".`,
            why: 'npm install resolves dependency ranges dynamically, can drift from package-lock.json, and is 20–50% slower than clean lockfile-based npm ci.',
            estimatedSavings: '15–45s per run + deterministic lockfile builds',
            fixYaml: '- run: npm ci',
          });
        } else {
          diagnostics.push({
            ruleId: 'CB013',
            severity: 'warning',
            category: 'speed',
            file: workflow.file,
            line: loc.line,
            column: loc.column,
            endLine: loc.endLine,
            jobId: job.id,
            message: `Job "${job.id}" runs Yarn install without --frozen-lockfile (or --immutable).`,
            why: 'Unpinned Yarn installs re-resolve dependency trees and risk mutating yarn.lock silently instead of failing fast on lockfile drift.',
            estimatedSavings: '10–30s per run + reproducible CI installs',
            fixYaml: '- run: yarn install --frozen-lockfile',
          });
        }
      }
    }

    return diagnostics;
  },
};

export const CACHING_RULES: readonly Rule[] = [
  cb005UncachedNode,
  cb006UncachedPython,
  cb007UncachedBuildToolchains,
  cb013UnpinnedPackageInstall,
];
