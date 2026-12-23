/**
 * Runner sizing, timeout safety, and matrix explosion rules:
 * - CB002: Missing timeout-minutes on non-reusable jobs
 * - CB008: Expensive macOS or Windows runner on clearly OS-agnostic jobs
 * - CB009: Unguarded strategy.matrix explosion
 */

import path from 'node:path';
import { formatUsd, resolveRunnerDetails, resolveRunnerRate } from '../pricing.js';
import type { CiBurnConfig, Diagnostic, ParsedJob, ParsedStep, ParsedWorkflow, Rule } from '../types.js';

const RELEASE_MATRIX_WORKFLOW_RE =
  /(?:^|[-_.\s/])(release|publish|deploy|deployment|beta|preview|canary)(?:$|[-_.\s.])/i;

/** Strong indicators that a job genuinely requires macOS/Apple or Windows native tooling. */
const NATIVE_MACOS_RE =
  /(?:^|[\s/._:-])(xcode|xcodebuild|xcrun|xcframework|swift|swiftc|swiftpm|swiftlint|cocoapods|fastlane|carthage|homebrew|brew|ios|watchos|tvos|visionos|simulator|notarytool|codesign|pkgbuild|productbuild|dmg|hdiutil|mas|apple|appstore|testflight)(?:$|[\s/._:-])|\bpod\s+(?:install|update|repo)\b/i;

const NATIVE_WINDOWS_RE =
  /(?:^|[\s/._:-])(msbuild|visualstudio|vswhere|nuget|dotnet|choco|chocolatey|winget|scoop|wix|nsis|inno|signtool|pwsh|powershell|msvc|cygwin|msys2|mingw|win32|win64|wpf|winui|uwp|vcproj|sln)(?:$|[\s/._:-])|\.exe\b|\.msi\b/i;

const CROSS_PLATFORM_NATIVE_RE =
  /(?:^|[\s/._:-])(electron-builder|tauri|capacitor|react-native|flutter|cmake|nmake|msbuild|cargo|zig|bazel|vcpkg|conan|node-gyp|prebuild|pyinstaller|cx_freeze|nuitka|cgo|playwright|cypress|selenium|appium)(?:$|[\s/._:-])/i;

/** Job ID/name signals indicating clearly OS-agnostic static/doc checks. */
const OS_AGNOSTIC_JOB_RE =
  /(?:^|[-_.\s])(lint|linter|linting|format|fmt|formatting|prettier|eslint|biome|style|stylecheck|typecheck|type-check|types|tsc|mypy|pyright|docs?|documentation|spell|spellcheck|spelling|cspell|codespell|markdown|markdownlint|validate|schema|yamllint|jsonlint|audit|license|links?|link-check|commitlint|actionlint|static-analysis|code-quality)(?:$|[-_.\s])/i;

/** Step commands or actions that are clearly OS-agnostic checks. */
const OS_AGNOSTIC_STEP_RE =
  /\b(eslint|prettier|biome|stylelint|oxlint|tsc|typecheck|type-check|mypy|pyright|ruff|flake8|black|isort|pylint|markdownlint|cspell|codespell|yamllint|actionlint|shellcheck|hadolint|commitlint|spectral|vale|textlint|lychee|linkchecker|mkdocs|docusaurus|typedoc|jsdoc|alex|remark|super-linter|reviewdog|lint|format|fmt|npm\s+audit|pnpm\s+audit|yarn\s+audit)\b/i;

/** Generic bootstrap/plumbing steps that do not determine whether a job is native vs OS-agnostic. */
const BOOTSTRAP_ACTION_PREFIXES = [
  'actions/checkout',
  'actions/setup-node',
  'actions/setup-python',
  'actions/setup-go',
  'actions/setup-java',
  'actions/cache',
  'actions/upload-artifact',
  'actions/download-artifact',
  'pnpm/action-setup',
  'oven-sh/setup-bun',
  'astral-sh/setup-uv',
  'ruby/setup-ruby',
];

const BOOTSTRAP_RUN_RE =
  /^\s*(?:npm\s+(?:ci|install|i)|pnpm\s+(?:install|i)|yarn(?:\s+install)?|bun\s+(?:install|i)|pip3?\s+install|poetry\s+install|uv\s+(?:sync|pip\s+install)|corepack\s+enable)\b/i;

/** Workload keywords in steps that suggest non-trivial build/test execution rather than pure lint/docs. */
const HEAVY_BUILD_OR_TEST_RE =
  /\b(jest|vitest|mocha|pytest|unittest|go\s+test|cargo\s+(?:test|build)|rspec|phpunit|mvn|gradle|docker\s+build|build-push-action|make\b|gcc|clang|g\+\+|rustc|javac|(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|e2e|integration))\b/i;

const OS_MATRIX_KEY_RE = /^(os|runner|runs[-_]?on|platform|image|target[-_]?os)$/i;

function getActionBaseName(uses?: string): string {
  if (!uses) return '';
  return uses.split('@')[0].trim().toLowerCase();
}

function isBootstrapStep(step: ParsedStep): boolean {
  if (step.uses) {
    const base = getActionBaseName(step.uses);
    if (BOOTSTRAP_ACTION_PREFIXES.some((prefix) => base === prefix || base.startsWith(`${prefix}/`))) {
      return true;
    }
  }
  if (step.run && !step.uses) {
    const lines = step.run
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('#'));
    if (lines.length > 0 && lines.every((l) => BOOTSTRAP_RUN_RE.test(l))) {
      return true;
    }
  }
  return false;
}

function hasNativeOsSignals(job: ParsedJob, runnerOs: 'macos' | 'windows'): boolean {
  const jobLabels = [job.id, job.name ?? ''].join(' ');
  if (
    NATIVE_MACOS_RE.test(jobLabels) ||
    NATIVE_WINDOWS_RE.test(jobLabels) ||
    CROSS_PLATFORM_NATIVE_RE.test(jobLabels)
  ) {
    return true;
  }

  for (const step of job.steps) {
    if (runnerOs === 'windows' && step.shell && /^(pwsh|powershell|cmd)$/i.test(step.shell.trim())) {
      return true;
    }
    const text = [step.name ?? '', step.uses ?? '', step.run ?? ''].join('\n');
    if (
      NATIVE_MACOS_RE.test(text) ||
      NATIVE_WINDOWS_RE.test(text) ||
      CROSS_PLATFORM_NATIVE_RE.test(text)
    ) {
      return true;
    }
  }

  return false;
}

function isClearlyOsAgnosticJob(job: ParsedJob, runnerOs: 'macos' | 'windows'): boolean {
  if (hasNativeOsSignals(job, runnerOs)) {
    return false;
  }

  const jobText = [job.id, job.name ?? ''].join(' ');
  const jobNameLooksAgnostic = OS_AGNOSTIC_JOB_RE.test(jobText);

  const workSteps = job.steps.filter((s) => !isBootstrapStep(s));

  // If any work step runs a native/heavy test or compiler suite, err on the side of safety
  const hasHeavyStep = workSteps.some((step) => {
    const text = [step.name ?? '', step.uses ?? '', step.run ?? ''].join('\n');
    return HEAVY_BUILD_OR_TEST_RE.test(text);
  });
  if (hasHeavyStep) {
    return false;
  }

  if (jobNameLooksAgnostic) {
    return true;
  }

  // Even if the job ID is generic (e.g. "check" or "ci"), flag when every non-bootstrap step is an OS-agnostic check
  if (workSteps.length > 0) {
    const allWorkStepsAgnostic = workSteps.every((step) => {
      const text = [step.name ?? '', step.uses ?? '', step.run ?? ''].join('\n');
      return OS_AGNOSTIC_STEP_RE.test(text);
    });
    if (allWorkStepsAgnostic) {
      return true;
    }
  }

  return false;
}

function detectOsFamilyFromValue(val: unknown): 'linux' | 'macos' | 'windows' | undefined {
  if (typeof val !== 'string') return undefined;
  const lower = val.toLowerCase();
  if (lower.includes('macos') || lower.includes('osx')) return 'macos';
  if (lower.includes('windows') || lower.includes('win32')) return 'windows';
  if (lower.includes('ubuntu') || lower.includes('linux')) return 'linux';
  return undefined;
}

function hasMultiOsCrossProduct(job: ParsedJob): boolean {
  const matrix = job.strategy?.matrix;
  if (!matrix) return false;

  const dimEntries = Object.entries(matrix.dimensions);
  if (dimEntries.length < 2) {
    return false;
  }

  let osDimKey: string | undefined;
  let osFamilies = new Set<string>();

  for (const [key, values] of dimEntries) {
    const detected = new Set<string>();
    for (const v of values) {
      const fam = detectOsFamilyFromValue(v);
      if (fam) detected.add(fam);
    }
    if (detected.size >= 2 || (OS_MATRIX_KEY_RE.test(key) && values.length >= 2 && detected.size >= 1)) {
      if (detected.size >= 2) {
        osDimKey = key;
        osFamilies = detected;
        break;
      }
    }
  }

  if (!osDimKey || osFamilies.size < 2) {
    return false;
  }

  // Must cross with at least one other multi-value dimension (e.g., runtime version, arch, target)
  return dimEntries.some(([key, values]) => key !== osDimKey && values.length >= 2);
}

function isJobGuardedFromPullRequests(job: ParsedJob): boolean {
  if (!job.if) return false;
  const cond = job.if.toLowerCase();
  if (
    /github\.event_name\s*!=\s*['"]pull_request/.test(cond) ||
    /github\.event_name\s*==\s*['"](?:push|schedule|workflow_dispatch|release)['"]/.test(cond) ||
    /github\.ref\s*==\s*['"]refs\/heads\/(main|master)['"]/.test(cond)
  ) {
    return true;
  }
  return false;
}

/**
 * CB002: Missing `timeout-minutes` on non-reusable jobs.
 */
export const cb002MissingTimeout: Rule = {
  id: 'CB002',
  title: 'Missing job timeout-minutes',
  category: 'reliability',
  defaultSeverity: 'warning',
  description:
    'Detects non-reusable jobs without an explicit timeout-minutes setting (GitHub defaults to 360 minutes / 6 hours).',
  check(workflow: ParsedWorkflow, config: CiBurnConfig): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];

    for (const job of workflow.jobs) {
      // GitHub Actions forbids `timeout-minutes` on reusable workflow caller jobs
      if (job.uses) {
        continue;
      }
      if (job.timeoutMinutes !== undefined) {
        continue;
      }

      const details = resolveRunnerDetails(job.runsOn, config.customRunnerRates);
      const runnerLabel = job.runsOn.join(', ') || 'ubuntu-latest';
      const maxHangCost = 360 * details.ratePerMinuteUsd;
      const costDetail =
        maxHangCost > 0
          ? `up to ${formatUsd(maxHangCost)} per hung run on ${runnerLabel}`
          : `up to 360 minutes of blocked runner capacity on ${runnerLabel}`;

      diagnostics.push({
        ruleId: 'CB002',
        severity: 'warning',
        category: 'reliability',
        file: workflow.file,
        line: job.loc.line,
        column: job.loc.column,
        endLine: job.loc.endLine,
        jobId: job.id,
        message: `Job "${job.id}" is missing timeout-minutes and defaults to 360 minutes (6 hours).`,
        why: `A hung test, deadlocked process, or stalled network call can burn ${costDetail} before GitHub forcefully cancels the job.`,
        estimatedSavings:
          maxHangCost > 0
            ? `Prevents up to 360 min (${formatUsd(maxHangCost)}) per hung job`
            : 'Prevents up to 360 min of stalled runner time per hung job',
        fixYaml: [`jobs:`, `  ${job.id}:`, `    timeout-minutes: 15`].join('\n'),
      });
    }

    return diagnostics;
  },
};

/**
 * CB008: Expensive `macos-*` or `windows-*` runner used on clearly OS-agnostic jobs.
 */
export const cb008ExpensiveRunnerOnOsAgnosticJob: Rule = {
  id: 'CB008',
  title: 'Expensive runner on OS-agnostic job',
  category: 'billing',
  defaultSeverity: 'error',
  description:
    'Detects macOS or Windows runners used for clearly OS-agnostic tasks such as linting, formatting, typechecking, or docs checks.',
  check(workflow: ParsedWorkflow, config: CiBurnConfig): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];
    const linuxRate = resolveRunnerRate('ubuntu-latest', config.customRunnerRates);

    for (const job of workflow.jobs) {
      if (job.uses || job.runsOn.length === 0) {
        continue;
      }

      const details = resolveRunnerDetails(job.runsOn, config.customRunnerRates);
      if (details.isSelfHosted || details.isDynamic) {
        continue;
      }
      if (details.os !== 'macos' && details.os !== 'windows') {
        continue;
      }

      if (!isClearlyOsAgnosticJob(job, details.os)) {
        continue;
      }

      const runnerLabel = job.runsOn.join(', ');
      const currentRate = details.ratePerMinuteUsd;
      const ratio = linuxRate > 0 ? (currentRate / linuxRate).toFixed(1) : '1.0';
      const savingsPct =
        currentRate > linuxRate
          ? Math.round(((currentRate - linuxRate) / currentRate) * 100)
          : 0;
      const loc = job.runsOnLoc ?? job.loc;

      diagnostics.push({
        ruleId: 'CB008',
        severity: 'error',
        category: 'billing',
        file: workflow.file,
        line: loc.line,
        column: loc.column,
        endLine: loc.endLine,
        jobId: job.id,
        message: `Job "${job.id}" runs an OS-agnostic check on ${runnerLabel} (${formatUsd(currentRate)}/min) instead of ubuntu-latest (${formatUsd(linuxRate)}/min).`,
        why: `${runnerLabel} costs ${ratio}x more per minute than ubuntu-latest (${formatUsd(currentRate)} vs ${formatUsd(linuxRate)}/min) while no ${details.os === 'macos' ? 'macOS/Apple' : 'Windows'}-specific tooling was detected in this job.`,
        estimatedSavings:
          savingsPct > 0
            ? `~${savingsPct}% lower runner cost on "${job.id}" (${formatUsd(currentRate)} -> ${formatUsd(linuxRate)}/min)`
            : 'Switch to faster, lower-cost ubuntu-latest runner',
        fixYaml: [`jobs:`, `  ${job.id}:`, `    runs-on: ubuntu-latest`].join('\n'),
      });
    }

    return diagnostics;
  },
};

/**
 * CB009: Unguarded `strategy.matrix` explosion.
 */
export const cb009MatrixExplosion: Rule = {
  id: 'CB009',
  title: 'Unguarded strategy.matrix explosion',
  category: 'billing',
  defaultSeverity: 'warning',
  description:
    'Detects large strategy.matrix configurations (>=6 combinations) lacking explicit fail-fast/max-parallel guards or running full OS x version cross-products on every PR.',
  check(workflow: ParsedWorkflow, _config: CiBurnConfig): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];
    const triggersPr = Boolean(workflow.on['pull_request'] || workflow.on['pull_request_target']);

    // Release/binary-packaging workflows (not triggered on PRs) legitimately fan out across all release targets
    const baseName = path.basename(workflow.file, path.extname(workflow.file));
    const isNonPrReleaseWorkflow =
      !triggersPr &&
      (Boolean(workflow.on['release']) ||
        RELEASE_MATRIX_WORKFLOW_RE.test(baseName) ||
        (workflow.name !== undefined && RELEASE_MATRIX_WORKFLOW_RE.test(workflow.name)));
    if (isNonPrReleaseWorkflow) {
      return [];
    }

    for (const job of workflow.jobs) {
      if (job.uses) continue;
      const strategy = job.strategy;
      const matrix = strategy?.matrix;
      if (!strategy || !matrix) continue;

      const combos = matrix.estimatedCombinations;
      if (combos < 6) {
        continue;
      }

      const missingFailFast = strategy.failFast === undefined;
      const disabledFailFastUncapped =
        (strategy.failFast === false || String(strategy.failFast).toLowerCase() === 'false') &&
        strategy.maxParallel === undefined;
      const multiOsPrCrossProduct =
        triggersPr && hasMultiOsCrossProduct(job) && !isJobGuardedFromPullRequests(job);

      if (!missingFailFast && !disabledFailFastUncapped && !multiOsPrCrossProduct) {
        continue;
      }

      const reasons: string[] = [];
      if (multiOsPrCrossProduct) {
        reasons.push('runs a full multi-OS cross-product on every pull request');
      }
      if (missingFailFast) {
        reasons.push('does not explicitly set fail-fast');
      } else if (disabledFailFastUncapped) {
        reasons.push('sets fail-fast: false without a max-parallel cap');
      }

      const loc = matrix.loc ?? strategy.loc ?? job.loc;

      diagnostics.push({
        ruleId: 'CB009',
        severity: 'warning',
        category: 'billing',
        file: workflow.file,
        line: loc.line,
        column: loc.column,
        endLine: loc.endLine,
        jobId: job.id,
        message: `Job "${job.id}" expands a ${combos}-combination matrix that ${reasons.join(' and ')}.`,
        why: `Each matrix leg provisions a separate runner and incurs GitHub's 60-second ceiling round-up tax. Running ${combos} jobs per commit—especially across macOS/Windows—multiplies CI spend rapidly.`,
        estimatedSavings: `40–75% fewer matrix jobs per PR (${combos} legs -> slim PR matrix + full nightly)`,
        fixYaml: [
          'strategy:',
          '  fail-fast: true',
          '  max-parallel: 4',
          '  matrix:',
          '    os: [ubuntu-latest]',
          '    node: [20, 22]',
        ].join('\n'),
      });
    }

    return diagnostics;
  },
};

export const RUNNER_RULES: readonly Rule[] = [
  cb002MissingTimeout,
  cb008ExpensiveRunnerOnOsAgnosticJob,
  cb009MatrixExplosion,
];
