/**
 * Workflow trigger and scheduling cost rules:
 * - CB001: Missing concurrency with cancel-in-progress
 * - CB003: Duplicate push + pull_request triggers without branch/tag filtering
 * - CB004: Missing paths / paths-ignore filters on CI workflows
 * - CB014: High-frequency schedule cron trigger
 */

import path from 'node:path';
import { formatUsd, resolveRunnerRate } from '../pricing.js';
import type { CiBurnConfig, Diagnostic, ParsedJob, ParsedTrigger, ParsedWorkflow, Rule } from '../types.js';

const RELEASE_OR_DEPLOY_NAME_RE =
  /(?:^|[-_.\s/])(release|deploy|deployment|publish|rollback|promote|cd|terraform|infra|migration|migrate|backport|subtree)(?:$|[-_.\s.])/i;

const DOCS_OR_META_WORKFLOW_RE =
  /(?:^|[-_.\s/])(docs?|documentation|markdown|spell|spelling|links?|link-check|stale|labeler|label|labels|triage|pr-title|pull[-_]?request[-_]?title|semantic[-_]?pr|semantic[-_]?pull[-_]?request|commitlint|greetings?|welcome|lock|codeowners|autofix|pre[-_]?commit|scorecard|dependency[-_]?review|cla|bot|ai[-_]?policy|conflict)(?:$|[-_.\s.])/i;

const COPILOT_SETUP_FILE_RE = /^copilot-setup-steps\.ya?ml$/i;

const PATH_FILTER_ACTIONS = [
  'dorny/paths-filter',
  'tj-actions/changed-files',
  'jitterbit/get-changed-files',
  'trilom/file-changes-action',
];

function getActionBaseName(uses?: string): string {
  if (!uses) return '';
  return uses.split('@')[0].trim().toLowerCase();
}

function isCopilotSetupWorkflow(workflow: ParsedWorkflow): boolean {
  return COPILOT_SETUP_FILE_RE.test(path.basename(workflow.file));
}

/**
 * Returns true when a `pull_request` / `pull_request_target` trigger runs on new code pushes
 * (`synchronize`, which is included by default when `types:` is omitted).
 * Lifecycle-only triggers (e.g. `types: [closed]`, `[labeled]`, `[opened]`) return false.
 */
function isCodeSyncPullRequestTrigger(trigger: ParsedTrigger | undefined): boolean {
  if (!trigger) return false;
  if (!Array.isArray(trigger.types) || trigger.types.length === 0) {
    return true;
  }
  return trigger.types.some((t) => t.trim().toLowerCase() === 'synchronize');
}

/**
 * Returns true when a workflow operates purely via GitHub API/action steps without checking out
 * repository files, calling reusable workflows, or running shell build/test commands.
 */
function isApiMetadataOnlyWorkflow(workflow: ParsedWorkflow): boolean {
  if (workflow.jobs.length === 0) return false;
  for (const job of workflow.jobs) {
    if (job.uses) return false;
    for (const step of job.steps) {
      if (getActionBaseName(step.uses) === 'actions/checkout') {
        return false;
      }
      if (step.run && !/^\s*(?:gh\s+api|echo\b|:\s*$)/i.test(step.run.trim())) {
        return false;
      }
    }
  }
  return true;
}

function isTagOnlyPush(push: ParsedTrigger | undefined): boolean {
  if (!push) return false;
  const hasTags = Array.isArray(push.tags) && push.tags.length > 0;
  const hasBranches = Array.isArray(push.branches) && push.branches.length > 0;
  const hasBranchesIgnore = Array.isArray(push.branchesIgnore) && push.branchesIgnore.length > 0;
  return hasTags && !hasBranches && !hasBranchesIgnore;
}

function isReleaseOrDeployWorkflow(workflow: ParsedWorkflow): boolean {
  const baseName = path.basename(workflow.file, path.extname(workflow.file));
  if (RELEASE_OR_DEPLOY_NAME_RE.test(baseName)) {
    return true;
  }
  if (workflow.name && RELEASE_OR_DEPLOY_NAME_RE.test(workflow.name)) {
    return true;
  }
  if (
    workflow.on['release'] ||
    workflow.on['deployment'] ||
    workflow.on['deployment_status']
  ) {
    return true;
  }

  const triggerNames = Object.keys(workflow.on);
  if (
    triggerNames.length > 0 &&
    triggerNames.every((t) => t === 'push' || t === 'workflow_dispatch') &&
    isTagOnlyPush(workflow.on['push'])
  ) {
    return true;
  }

  // If every job deploys to a GitHub environment or is explicitly a deploy/release job
  if (
    workflow.jobs.length > 0 &&
    workflow.jobs.every(
      (job) =>
        job.environment !== undefined ||
        RELEASE_OR_DEPLOY_NAME_RE.test(job.id) ||
        (job.name !== undefined && RELEASE_OR_DEPLOY_NAME_RE.test(job.name)),
    )
  ) {
    return true;
  }

  return false;
}

function isDocsOrMetadataWorkflow(workflow: ParsedWorkflow): boolean {
  const baseName = path.basename(workflow.file, path.extname(workflow.file));
  if (DOCS_OR_META_WORKFLOW_RE.test(baseName)) {
    return true;
  }
  if (workflow.name && DOCS_OR_META_WORKFLOW_RE.test(workflow.name)) {
    return true;
  }
  if (
    workflow.jobs.length > 0 &&
    workflow.jobs.every(
      (job) =>
        DOCS_OR_META_WORKFLOW_RE.test(job.id) ||
        (job.name !== undefined && DOCS_OR_META_WORKFLOW_RE.test(job.name)),
    )
  ) {
    return true;
  }
  return false;
}

function hasValidCancelInProgress(cancelInProgress: boolean | string | undefined): boolean {
  if (cancelInProgress === true) {
    return true;
  }
  if (typeof cancelInProgress === 'string') {
    const trimmed = cancelInProgress.trim();
    if (trimmed.toLowerCase() === 'true') {
      return true;
    }
    // Expressions like `${{ github.ref != 'refs/heads/main' }}` intentionally control cancellation
    if (trimmed.includes('${{')) {
      return true;
    }
  }
  return false;
}

function isCatchAllBranchPattern(pattern: string): boolean {
  const trimmed = pattern.trim();
  return trimmed === '*' || trimmed === '**' || trimmed === '*/*' || trimmed === '**/*';
}

function hasPathFilterAction(workflow: ParsedWorkflow): boolean {
  for (const job of workflow.jobs) {
    for (const step of job.steps) {
      const action = getActionBaseName(step.uses);
      if (PATH_FILTER_ACTIONS.some((pf) => action === pf || action.startsWith(`${pf}/`))) {
        return true;
      }
    }
  }
  return false;
}

function hasEventNameGuardsOnAllJobs(workflow: ParsedWorkflow): boolean {
  if (workflow.jobs.length === 0) return false;
  return workflow.jobs.every(
    (job) => typeof job.if === 'string' && /github\.event_name/i.test(job.if),
  );
}

/**
 * Expand a single 5-field cron segment into its matched integer values within `[min, max]`.
 * Returns `undefined` when the expression is malformed or uses unsupported syntax.
 */
function expandCronField(field: string, min: number, max: number): number[] | undefined {
  const trimmed = field.trim();
  if (!trimmed) return undefined;

  const values = new Set<number>();
  const parts = trimmed.split(',');

  for (const part of parts) {
    const [rangePart, stepPart] = part.split('/');
    if (part.split('/').length > 2) return undefined;

    let step = 1;
    if (stepPart !== undefined) {
      if (!/^\d+$/.test(stepPart)) return undefined;
      step = Number.parseInt(stepPart, 10);
      if (step <= 0) return undefined;
    }

    let start = min;
    let end = max;

    if (rangePart === '*' || rangePart === '?') {
      start = min;
      end = max;
    } else if (rangePart.includes('-')) {
      const [sStr, eStr] = rangePart.split('-');
      if (!/^\d+$/.test(sStr) || !/^\d+$/.test(eStr)) return undefined;
      start = Number.parseInt(sStr, 10);
      end = Number.parseInt(eStr, 10);
      if (start < min || end > max || start > end) return undefined;
    } else {
      if (!/^\d+$/.test(rangePart)) return undefined;
      start = Number.parseInt(rangePart, 10);
      if (start < min || start > max) return undefined;
      // In standard Vixie cron, `5/15` means starting at 5 every 15 until max; bare `5` means just 5.
      end = stepPart !== undefined ? max : start;
    }

    for (let v = start; v <= end; v += step) {
      values.add(v);
    }
  }

  return Array.from(values).sort((a, b) => a - b);
}

interface CronFrequencyInfo {
  intervalMinutes: number;
  runsPerDay: number;
  estimatedMonthlyRuns: number;
}

/**
 * Analyze a standard 5-field GitHub Actions cron expression to estimate its
 * shortest repeat interval and expected monthly run count.
 */
function analyzeCronFrequency(expression: string): CronFrequencyInfo | undefined {
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5) {
    return undefined;
  }

  const [minField, hourField, domField, monthField, dowField] = fields;
  const minutes = expandCronField(minField, 0, 59);
  const hours = expandCronField(hourField, 0, 23);

  if (!minutes || minutes.length === 0 || !hours || hours.length === 0) {
    return undefined;
  }

  // Compute minimum consecutive interval within active hours
  let minGapMinutes = 24 * 60;
  if (minutes.length >= 2) {
    for (let i = 1; i < minutes.length; i += 1) {
      minGapMinutes = Math.min(minGapMinutes, minutes[i] - minutes[i - 1]);
    }
    // Wrap across hour boundary if consecutive hours are active
    const wrapGap = 60 - minutes[minutes.length - 1] + minutes[0];
    if (hours.length >= 2 || hours.length === 24) {
      minGapMinutes = Math.min(minGapMinutes, wrapGap);
    }
  } else if (hours.length >= 2) {
    for (let i = 1; i < hours.length; i += 1) {
      minGapMinutes = Math.min(minGapMinutes, (hours[i] - hours[i - 1]) * 60);
    }
    const wrapHourGap = (24 - hours[hours.length - 1] + hours[0]) * 60;
    minGapMinutes = Math.min(minGapMinutes, wrapHourGap);
  }

  // Estimate active days per 30-day month
  let activeDaysPerMonth = 30;
  const domWild = domField === '*' || domField === '?';
  const dowWild = dowField === '*' || dowField === '?';

  if (!domWild) {
    const doms = expandCronField(domField, 1, 31);
    if (doms && doms.length > 0) {
      activeDaysPerMonth = Math.min(30, doms.length);
    }
  } else if (!dowWild) {
    const dows = expandCronField(dowField, 0, 7);
    if (dows && dows.length > 0) {
      const normalized = new Set(dows.map((d) => (d === 7 ? 0 : d)));
      activeDaysPerMonth = Math.round((normalized.size / 7) * 30);
    }
  }

  if (monthField !== '*' && monthField !== '?') {
    const months = expandCronField(monthField, 1, 12);
    if (months && months.length > 0) {
      activeDaysPerMonth = Math.max(1, Math.round(activeDaysPerMonth * (months.length / 12)));
    }
  }

  const runsPerDay = minutes.length * hours.length;
  const estimatedMonthlyRuns = Math.max(1, Math.round(runsPerDay * activeDaysPerMonth));

  return {
    intervalMinutes: minGapMinutes,
    runsPerDay,
    estimatedMonthlyRuns,
  };
}

function hasScheduleChangeGuard(workflow: ParsedWorkflow): boolean {
  // If downstream jobs are gated on an upstream check job's output (e.g. `needs.check.outputs.changed == 'true'`),
  // an hourly schedule may be an intentional guarded poller.
  const hasOutputGatedJob = workflow.jobs.some(
    (job) =>
      job.needs.length > 0 &&
      typeof job.if === 'string' &&
      /needs\.[a-zA-Z0-9_-]+\.outputs\./i.test(job.if),
  );
  return hasOutputGatedJob;
}

/**
 * CB001: Missing `concurrency` block with `cancel-in-progress: true`.
 */
export const cb001MissingConcurrency: Rule = {
  id: 'CB001',
  title: 'Missing concurrency cancellation',
  category: 'billing',
  defaultSeverity: 'warning',
  description:
    'Detects push and pull_request workflows missing a concurrency group with cancel-in-progress enabled.',
  check(workflow: ParsedWorkflow, _config: CiBurnConfig): Diagnostic[] {
    if (workflow.jobs.length === 0 || isCopilotSetupWorkflow(workflow)) {
      return [];
    }

    const push = workflow.on['push'];
    const hasPrTrigger =
      isCodeSyncPullRequestTrigger(workflow.on['pull_request']) ||
      isCodeSyncPullRequestTrigger(workflow.on['pull_request_target']);
    const hasBranchPush = Boolean(push && !isTagOnlyPush(push));

    if (!hasPrTrigger && !hasBranchPush) {
      return [];
    }

    if (isReleaseOrDeployWorkflow(workflow)) {
      return [];
    }

    // Workflow-level concurrency with cancel-in-progress enabled or expression-controlled
    if (workflow.concurrency && hasValidCancelInProgress(workflow.concurrency.cancelInProgress)) {
      return [];
    }

    // All non-reusable jobs define job-level concurrency with cancel-in-progress
    const concreteJobs = workflow.jobs.filter((j) => !j.uses);
    if (
      concreteJobs.length > 0 &&
      concreteJobs.every(
        (j) => j.concurrency && hasValidCancelInProgress(j.concurrency.cancelInProgress),
      )
    ) {
      return [];
    }

    const loc = workflow.concurrency?.loc ?? workflow.onLoc ?? workflow.loc;
    const message = workflow.concurrency
      ? 'Workflow concurrency block does not enable cancel-in-progress, allowing superseded runs to finish burning minutes.'
      : 'Workflow is missing a concurrency block with cancel-in-progress: true.';

    return [
      {
        ruleId: 'CB001',
        severity: 'warning',
        category: 'billing',
        file: workflow.file,
        line: loc.line,
        column: loc.column,
        endLine: loc.endLine,
        message,
        why: 'Rapid commits pushed to an active PR or branch leave stale workflow runs executing in parallel, wasting billable runner minutes.',
        estimatedSavings: '20–40% fewer redundant runs on active PRs',
        fixYaml: [
          'concurrency:',
          '  group: ${{ github.workflow }}-${{ github.event.pull_request.number || github.ref }}',
          '  cancel-in-progress: true',
        ].join('\n'),
      },
    ];
  },
};

/**
 * CB003: Duplicate `push` + `pull_request` triggers without branch/tag filtering.
 */
export const cb003DuplicateTriggers: Rule = {
  id: 'CB003',
  title: 'Duplicate push and pull_request triggers',
  category: 'billing',
  defaultSeverity: 'error',
  description:
    'Detects workflows configured with both unfiltered push and pull_request triggers that run CI twice per PR commit.',
  check(workflow: ParsedWorkflow, _config: CiBurnConfig): Diagnostic[] {
    if (isCopilotSetupWorkflow(workflow)) {
      return [];
    }

    const push = workflow.on['push'];
    const pr = workflow.on['pull_request'] ?? workflow.on['pull_request_target'];

    if (!push || !pr || !isCodeSyncPullRequestTrigger(pr)) {
      return [];
    }

    // Tag-only pushes never overlap with pull_request commits
    if (isTagOnlyPush(push)) {
      return [];
    }

    // Explicit branch filtering on push (e.g. `push: { branches: [main] }`) prevents duplicate runs on PR feature branches
    if (
      Array.isArray(push.branches) &&
      push.branches.length > 0 &&
      !push.branches.some(isCatchAllBranchPattern)
    ) {
      return [];
    }

    // Every job explicitly gates itself on `github.event_name`
    if (hasEventNameGuardsOnAllJobs(workflow)) {
      return [];
    }

    const loc = push.loc ?? workflow.onLoc ?? workflow.loc;
    const prEventName = workflow.on['pull_request'] ? 'pull_request' : 'pull_request_target';

    return [
      {
        ruleId: 'CB003',
        severity: 'error',
        category: 'billing',
        file: workflow.file,
        line: loc.line,
        column: loc.column,
        endLine: loc.endLine,
        message: `Workflow triggers on both unfiltered push and ${prEventName}, running CI twice on every PR commit.`,
        why: 'Pushing to a branch with an open pull request triggers both push and pull_request events simultaneously, immediately doubling runner billing.',
        estimatedSavings: '~50% reduction in PR CI runner minutes',
        fixYaml: [
          'on:',
          '  push:',
          '    branches: [main]',
          `  ${prEventName}:`,
          '    branches: [main]',
        ].join('\n'),
      },
    ];
  },
};

/**
 * CB004: Missing `paths` or `paths-ignore` filters on push/PR CI workflows.
 */
export const cb004MissingPathFilters: Rule = {
  id: 'CB004',
  title: 'Missing path filters on CI workflow',
  category: 'billing',
  defaultSeverity: 'info',
  description:
    'Detects push and pull_request test/build workflows without paths or paths-ignore filters so docs-only edits trigger full CI.',
  check(workflow: ParsedWorkflow, _config: CiBurnConfig): Diagnostic[] {
    if (workflow.jobs.length === 0 || isCopilotSetupWorkflow(workflow)) {
      return [];
    }

    const relevantTriggers: ParsedTrigger[] = [];
    const push = workflow.on['push'];
    if (push && !isTagOnlyPush(push)) {
      relevantTriggers.push(push);
    }
    if (isCodeSyncPullRequestTrigger(workflow.on['pull_request'])) {
      relevantTriggers.push(workflow.on['pull_request']);
    }
    if (isCodeSyncPullRequestTrigger(workflow.on['pull_request_target'])) {
      relevantTriggers.push(workflow.on['pull_request_target']);
    }

    if (relevantTriggers.length === 0) {
      return [];
    }

    if (
      isReleaseOrDeployWorkflow(workflow) ||
      isDocsOrMetadataWorkflow(workflow) ||
      isApiMetadataOnlyWorkflow(workflow)
    ) {
      return [];
    }

    if (hasPathFilterAction(workflow)) {
      return [];
    }

    // Respect workflows that intentionally configure path filtering on at least one push/PR trigger
    const hasAnyPathFilter = relevantTriggers.some(
      (trigger) =>
        (Array.isArray(trigger.paths) && trigger.paths.length > 0) ||
        (Array.isArray(trigger.pathsIgnore) && trigger.pathsIgnore.length > 0),
    );
    if (hasAnyPathFilter) {
      return [];
    }

    const loc = workflow.onLoc ?? relevantTriggers[0].loc ?? workflow.loc;

    return [
      {
        ruleId: 'CB004',
        severity: 'info',
        category: 'billing',
        file: workflow.file,
        line: loc.line,
        column: loc.column,
        endLine: loc.endLine,
        message:
          'Workflow has no paths or paths-ignore filters, so docs and README edits trigger full CI runs.',
        why: 'Documentation, markdown, and license changes do not impact build or test results but still consume full CI runner minutes.',
        estimatedSavings: '10–25% fewer unnecessary CI runs',
        fixYaml: [
          'on:',
          '  pull_request:',
          '    paths-ignore:',
          "      - '**.md'",
          "      - 'docs/**'",
          "      - 'LICENSE'",
        ].join('\n'),
      },
    ];
  },
};

function jobExcludesSchedule(job: ParsedJob): boolean {
  if (!job.if) return false;
  const cond = job.if.toLowerCase();
  if (/github\.event_name\s*!=\s*['"]schedule['"]/.test(cond)) {
    return true;
  }
  if (/github\.event_name\s*==\s*['"]schedule['"]/.test(cond)) {
    return false;
  }
  return /github\.event_name\s*==\s*['"](?:pull_request|pull_request_target|push|workflow_dispatch|release|issue_comment|workflow_call)['"]/.test(
    cond,
  );
}

function estimateScheduledJobRunRate(
  job: ParsedJob,
  customRunnerRates: Record<string, number>,
): { jobsPerRun: number; ratePerRun: number } {
  const matrix = job.strategy?.matrix;
  const combos = matrix && matrix.estimatedCombinations > 1 ? matrix.estimatedCombinations : 1;

  if (combos > 1 && matrix) {
    for (const label of job.runsOn) {
      const exprMatch = label.match(/\$\{\{\s*matrix\.([a-zA-Z0-9_-]+)\s*\}\}/);
      if (!exprMatch) continue;
      const dimValues = matrix.dimensions[exprMatch[1]];
      if (Array.isArray(dimValues) && dimValues.length > 0) {
        const totalDimRate = dimValues.reduce<number>((sum, val) => {
          const normalized = Array.isArray(val) ? val.map(String) : String(val);
          return sum + resolveRunnerRate(normalized, customRunnerRates);
        }, 0);
        const avgRate = totalDimRate / dimValues.length;
        return { jobsPerRun: combos, ratePerRun: combos * avgRate };
      }
    }
  }

  return {
    jobsPerRun: combos,
    ratePerRun: combos * resolveRunnerRate(job.runsOn, customRunnerRates),
  };
}

/**
 * CB014: High-frequency `schedule` cron running every <= 30 min or hourly without guards.
 */
export const cb014HighFrequencySchedule: Rule = {
  id: 'CB014',
  title: 'High-frequency scheduled cron trigger',
  category: 'billing',
  defaultSeverity: 'error',
  description:
    'Detects scheduled workflows running every 30 minutes or less, or hourly without change-detection guards.',
  check(workflow: ParsedWorkflow, config: CiBurnConfig): Diagnostic[] {
    const schedule = workflow.on['schedule'];
    if (!schedule || !schedule.crons || schedule.crons.length === 0) {
      return [];
    }

    const guarded = hasScheduleChangeGuard(workflow);
    const concreteJobs = workflow.jobs.filter((j) => !j.uses);
    const scheduledJobs = concreteJobs.filter((j) => !jobExcludesSchedule(j));

    let jobsPerRun = 0;
    let minJobRatePerRun = 0;
    if (scheduledJobs.length > 0) {
      for (const job of scheduledJobs) {
        const est = estimateScheduledJobRunRate(job, config.customRunnerRates);
        jobsPerRun += est.jobsPerRun;
        minJobRatePerRun += est.ratePerRun;
      }
    } else if (concreteJobs.length === 0) {
      jobsPerRun = 1;
      minJobRatePerRun = resolveRunnerRate('ubuntu-latest', config.customRunnerRates);
    }

    const diagnostics: Diagnostic[] = [];

    for (const cron of schedule.crons) {
      const freq = analyzeCronFrequency(cron.expression);
      if (!freq) {
        continue;
      }

      const isSubHalfHour = freq.intervalMinutes <= 30;
      const isUnguardedHourly = freq.intervalMinutes <= 60 && freq.runsPerDay >= 12 && !guarded;

      if (!isSubHalfHour && !isUnguardedHourly) {
        continue;
      }

      const cadenceDesc =
        freq.intervalMinutes === 1
          ? 'every minute'
          : freq.intervalMinutes < 60
            ? `every ${freq.intervalMinutes} minutes`
            : 'every hour';

      const runsFormatted = freq.estimatedMonthlyRuns.toLocaleString('en-US');
      const monthlyFloorCost = freq.estimatedMonthlyRuns * minJobRatePerRun;
      const jobScope =
        jobsPerRun > 1 ? `1 min/job across ${jobsPerRun} jobs/run` : '1 min/job';
      const floorDetail =
        monthlyFloorCost > 0
          ? `at least ${formatUsd(monthlyFloorCost)}/mo at ${jobScope}`
          : undefined;
      const dailyReductionPct =
        freq.runsPerDay > 1
          ? Math.round(((freq.runsPerDay - 1) / freq.runsPerDay) * 100)
          : 0;

      const why = floorDetail
        ? `High-frequency scheduled workflows execute continuously around the clock even when no code has changed, accumulating ~${runsFormatted} runs/mo (${floorDetail}) in runner billing and 60-second round-up overhead.`
        : `High-frequency scheduled workflows execute continuously around the clock even when no code has changed, accumulating ~${runsFormatted} scheduled runs/mo in runner overhead.`;

      const estimatedSavings =
        dailyReductionPct > 0
          ? floorDetail
            ? `Switching to daily cuts scheduled runs by ~${dailyReductionPct}% (~${runsFormatted} runs/mo, ${floorDetail})`
            : `Switching to daily cuts scheduled runs by ~${dailyReductionPct}% (~${runsFormatted} scheduled runs/mo)`
          : `Reduce schedule frequency (~${runsFormatted} scheduled runs/mo)`;

      diagnostics.push({
        ruleId: 'CB014',
        severity: 'error',
        category: 'billing',
        file: workflow.file,
        line: cron.loc.line,
        column: cron.loc.column,
        endLine: cron.loc.endLine,
        message: `Scheduled cron "${cron.expression}" fires ${cadenceDesc} (~${runsFormatted} runs/month).`,
        why,
        estimatedSavings,
        fixYaml: [
          'on:',
          '  schedule:',
          "    - cron: '0 3 * * *' # Run once daily at 03:00 UTC",
        ].join('\n'),
      });
    }

    return diagnostics;
  },
};

export const TRIGGER_RULES: readonly Rule[] = [
  cb001MissingConcurrency,
  cb003DuplicateTriggers,
  cb004MissingPathFilters,
  cb014HighFrequencySchedule,
];
