/**
 * Billing, 60-second round-up tax, cancelled/superseded burn, and rerun waste analyzer
 * for GitHub Actions live workflow run telemetry (`--live`).
 */

import {
  calculateBilledMinutes,
  calculateJobCostUsd,
  calculateRoundUpTaxMinutes,
  calculateRoundUpTaxSeconds,
  formatUsd,
  resolveRunnerDetails,
  resolveRunnerRate,
} from '../pricing.js';
import type {
  LiveJobSample,
  LiveOffender,
  LiveReport,
  LiveWorkflowSummary,
  RunnerPricingInfo,
} from '../types.js';
import type { GitHubWorkflowJob, GitHubWorkflowRun } from './github-api.js';

const MS_PER_DAY = 86_400_000;
const MONTHLY_DAYS = 30;
const MAX_TOP_OFFENDERS = 10;

const FAILURE_CONCLUSIONS = new Set([
  'failure',
  'timed_out',
  'startup_failure',
]);

/** Options controlling live billing analysis and monthly projections. */
export interface AnalyzeLiveOptions {
  repo: string;
  requestedDays?: number;
  customRunnerRates?: Record<string, number>;
  generatedAt?: Date;
  includeSamples?: boolean;
}

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value) || Object.is(value, -0) || value === 0) {
    return 0;
  }
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function parseTimestampMs(iso: string | null | undefined): number | undefined {
  if (!iso) {
    return undefined;
  }
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/**
 * Identify runs that are reruns either via `run_attempt > 1` or because they are
 * duplicate completed runs for the same `(workflow_id, head_sha)` after an earlier
 * attempt on that commit failed.
 */
function detectDuplicateFailureRerunIds(runs: readonly GitHubWorkflowRun[]): Set<number> {
  const rerunRunIds = new Set<number>();
  const byWorkflowAndSha = new Map<string, GitHubWorkflowRun[]>();

  for (const run of runs) {
    if ((run.run_attempt ?? 1) > 1) {
      rerunRunIds.add(run.id);
    }

    const sha = run.head_sha?.trim();
    if (!sha) {
      continue;
    }

    const key = `${run.workflow_id}::${sha}`;
    let group = byWorkflowAndSha.get(key);
    if (!group) {
      group = [];
      byWorkflowAndSha.set(key, group);
    }
    group.push(run);
  }

  for (const group of byWorkflowAndSha.values()) {
    if (group.length < 2) {
      continue;
    }

    // Sort chronologically (oldest first), tie-breaking by run ID.
    group.sort((a, b) => {
      const aTime = parseTimestampMs(a.created_at) ?? 0;
      const bTime = parseTimestampMs(b.created_at) ?? 0;
      if (aTime !== bTime) {
        return aTime - bTime;
      }
      return a.id - b.id;
    });

    let sawEarlierFailure = false;
    for (const run of group) {
      if (sawEarlierFailure && run.status === 'completed') {
        rerunRunIds.add(run.id);
      }
      if (run.conclusion && FAILURE_CONCLUSIONS.has(run.conclusion.toLowerCase())) {
        sawEarlierFailure = true;
      }
    }
  }

  return rerunRunIds;
}

function formatRunnerLabel(
  labels: readonly string[] | undefined,
  details: RunnerPricingInfo,
): string {
  const cleaned = (labels ?? [])
    .map((label) => String(label).trim())
    .filter((label) => label.length > 0);
  if (cleaned.length > 0) {
    return cleaned.join(', ');
  }
  return details.matchedKey;
}

function resolveWorkflowName(
  run: GitHubWorkflowRun,
  job: GitHubWorkflowJob,
): string {
  const candidates = [run.name, job.workflow_name, run.path];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return `Workflow #${run.workflow_id}`;
}

/**
 * Compute observed calendar span across analyzed runs/jobs, floored at 1 day so
 * tiny windows (e.g., 1 hour of CI runs) never extrapolate into wild monthly projections.
 */
function computeObservedDays(
  runs: readonly GitHubWorkflowRun[],
  samples: readonly LiveJobSample[],
  requestedDays: number,
): number {
  let earliestMs = Number.POSITIVE_INFINITY;
  let latestMs = Number.NEGATIVE_INFINITY;

  for (const sample of samples) {
    const startedMs = parseTimestampMs(sample.startedAt);
    const completedMs = parseTimestampMs(sample.completedAt);
    if (startedMs !== undefined && startedMs < earliestMs) {
      earliestMs = startedMs;
    }
    if (completedMs !== undefined && completedMs > latestMs) {
      latestMs = completedMs;
    }
  }

  for (const run of runs) {
    const createdMs = parseTimestampMs(run.created_at);
    if (createdMs !== undefined) {
      if (createdMs < earliestMs) {
        earliestMs = createdMs;
      }
      if (createdMs > latestMs) {
        latestMs = createdMs;
      }
    }
  }

  if (!Number.isFinite(earliestMs) || !Number.isFinite(latestMs)) {
    return Math.max(1, requestedDays);
  }

  const actualObservedSpanDays = Math.max(0, (latestMs - earliestMs) / MS_PER_DAY);
  return Math.max(1, actualObservedSpanDays);
}

/**
 * Compute non-double-counted waste USD for a single job sample:
 * - Cancelled/superseded or rerun jobs waste 100% of their `billedCostUsd`
 * - Normal completed jobs waste only their `roundUpTaxCostUsd`
 */
function computeSampleWasteUsd(sample: LiveJobSample): number {
  if (sample.isSuperseded || sample.isRerun) {
    return sample.billedCostUsd;
  }
  return sample.roundUpTaxCostUsd;
}

interface OffenderAccumulator {
  workflowId: number;
  workflowName: string;
  jobName: string;
  runnerLabel: string;
  runnerDetails: RunnerPricingInfo;
  ratePerMinuteUsd: number;
  executions: number;
  totalActualSeconds: number;
  totalBilledMinutes: number;
  roundUpTaxMinutes: number;
  supersededCount: number;
  supersededBurnMinutes: number;
  rerunCount: number;
  rerunBurnMinutes: number;
  totalCostUsd: number;
  totalWasteUsd: number;
}

function buildOffenderReason(acc: OffenderAccumulator, roundUpTaxPercent: number, monthlyCostUsd: number): string {
  const avgSec = acc.executions > 0 ? acc.totalActualSeconds / acc.executions : 0;
  const roundedAvgSec = Math.round(avgSec);
  const roundedTaxPct = Math.round(roundUpTaxPercent);
  const isExpensiveRunner =
    acc.runnerDetails.os === 'macos' ||
    acc.runnerDetails.os === 'windows' ||
    acc.runnerDetails.isLargerRunner;

  if (acc.supersededCount > 0 && acc.supersededBurnMinutes >= acc.roundUpTaxMinutes) {
    return (
      `${acc.supersededCount}/${acc.executions} executions cancelled mid-run ` +
      `(${acc.supersededBurnMinutes} billed min burned) — add concurrency cancel-in-progress or tighten triggers`
    );
  }

  if (acc.rerunCount > 0 && acc.rerunBurnMinutes >= acc.roundUpTaxMinutes) {
    return (
      `${acc.rerunCount}/${acc.executions} executions were reruns ` +
      `(${acc.rerunBurnMinutes} billed min burned) — stabilize flaky checks`
    );
  }

  if (isExpensiveRunner && roundUpTaxPercent >= 50) {
    return (
      `Micro-job on ${acc.runnerLabel} (${formatUsd(acc.ratePerMinuteUsd)}/min) averages ${roundedAvgSec}s ` +
      `with ${roundedTaxPct}% 60s round-up tax — combine jobs or move to ubuntu-latest`
    );
  }

  if (roundUpTaxPercent >= 50 && avgSec < 60) {
    return (
      `Micro-job averaging ${roundedAvgSec}s loses ${roundedTaxPct}% of billed minutes to 60s round-up tax — ` +
      `merge with sibling lightweight jobs`
    );
  }

  if (isExpensiveRunner) {
    return (
      `High-cost ${acc.runnerLabel} runner (${formatUsd(acc.ratePerMinuteUsd)}/min) ` +
      `projected at ${formatUsd(monthlyCostUsd)}/mo (${roundedTaxPct}% round-up tax)`
    );
  }

  if (acc.supersededCount > 0) {
    return (
      `${acc.supersededCount}/${acc.executions} cancelled runs (${acc.supersededBurnMinutes} billed min) ` +
      `and ${roundedTaxPct}% 60s round-up tax`
    );
  }

  if (acc.rerunCount > 0) {
    return (
      `${acc.rerunCount}/${acc.executions} rerun executions (${acc.rerunBurnMinutes} billed min) ` +
      `and ${roundedTaxPct}% 60s round-up tax`
    );
  }

  return `${roundTo(acc.roundUpTaxMinutes, 2)} min (${roundedTaxPct}%) lost to 60s ceiling round-up (avg ${roundedAvgSec}s)`;
}

/**
 * Analyze fetched GitHub Actions runs and jobs into a complete `LiveReport`.
 */
export function analyzeLiveRuns(
  runs: readonly GitHubWorkflowRun[],
  jobsByRunId: ReadonlyMap<number, readonly GitHubWorkflowJob[]>,
  options: AnalyzeLiveOptions,
): LiveReport {
  const requestedDays =
    options.requestedDays !== undefined && options.requestedDays > 0
      ? options.requestedDays
      : MONTHLY_DAYS;
  const generatedAt = (options.generatedAt ?? new Date()).toISOString();
  const rerunRunIds = detectDuplicateFailureRerunIds(runs);

  const samples: LiveJobSample[] = [];
  const sampleRunnerDetails = new Map<LiveJobSample, RunnerPricingInfo>();

  for (const run of runs) {
    const runJobs = jobsByRunId.get(run.id) ?? [];
    const runIsCancelled = (run.conclusion ?? '').toLowerCase() === 'cancelled';
    const runIsRerun = rerunRunIds.has(run.id);

    for (const job of runJobs) {
      // Only bill completed jobs that actually ran with valid start/end timestamps.
      if (job.status !== 'completed') {
        continue;
      }
      if ((job.conclusion ?? '').toLowerCase() === 'skipped') {
        continue;
      }

      const startedMs = parseTimestampMs(job.started_at);
      const completedMs = parseTimestampMs(job.completed_at);
      if (
        startedMs === undefined ||
        completedMs === undefined ||
        completedMs <= startedMs
      ) {
        continue;
      }

      const actualSeconds = roundTo((completedMs - startedMs) / 1000, 6);
      const billedMinutes = calculateBilledMinutes(actualSeconds);
      const roundUpTaxSeconds = calculateRoundUpTaxSeconds(actualSeconds);
      const roundUpTaxMinutes = calculateRoundUpTaxMinutes(actualSeconds);

      const runnerLabels = Array.isArray(job.labels) ? job.labels : [];
      const runnerDetails = resolveRunnerDetails(runnerLabels, options.customRunnerRates);
      const ratePerMinuteUsd = resolveRunnerRate(runnerLabels, options.customRunnerRates);
      const runnerLabel = formatRunnerLabel(runnerLabels, runnerDetails);

      const billedCostUsd = roundTo(calculateJobCostUsd(actualSeconds, ratePerMinuteUsd), 6);
      const roundUpTaxCostUsd = roundTo(roundUpTaxMinutes * ratePerMinuteUsd, 6);

      const jobIsCancelled = (job.conclusion ?? '').toLowerCase() === 'cancelled';
      const effectiveAttempt = Math.max(1, job.run_attempt ?? run.run_attempt ?? 1);
      const isSuperseded = runIsCancelled || jobIsCancelled;
      const isRerun = runIsRerun || effectiveAttempt > 1;

      const sample: LiveJobSample = {
        runId: run.id,
        jobId: job.id,
        workflowId: run.workflow_id,
        workflowName: resolveWorkflowName(run, job),
        workflowPath: run.path ?? undefined,
        jobName: job.name,
        runnerLabel,
        ratePerMinuteUsd,
        conclusion: job.conclusion,
        status: job.status,
        runAttempt: effectiveAttempt,
        event: run.event,
        startedAt: job.started_at!,
        completedAt: job.completed_at!,
        actualSeconds: roundTo(actualSeconds, 2),
        billedMinutes,
        roundUpTaxSeconds: roundTo(roundUpTaxSeconds, 2),
        roundUpTaxMinutes: roundTo(roundUpTaxMinutes, 4),
        billedCostUsd,
        roundUpTaxCostUsd,
        isSuperseded,
        isRerun,
        htmlUrl: job.html_url ?? run.html_url ?? undefined,
      };

      samples.push(sample);
      sampleRunnerDetails.set(sample, runnerDetails);
    }
  }

  const observedDays = computeObservedDays(runs, samples, requestedDays);
  const monthlyScale = MONTHLY_DAYS / observedDays;

  let totalActualSeconds = 0;
  let totalBilledMinutes = 0;
  let roundUpTaxMinutes = 0;
  let supersededBurnMinutes = 0;
  let rerunBurnMinutes = 0;
  let totalCostUsd = 0;
  let totalWasteCostUsd = 0;

  interface WorkflowAccumulator {
    workflowId: number;
    workflowName: string;
    workflowPath?: string;
    runIds: Set<number>;
    jobCount: number;
    totalActualSeconds: number;
    totalBilledMinutes: number;
    roundUpTaxMinutes: number;
    supersededBurnMinutes: number;
    rerunBurnMinutes: number;
    totalCostUsd: number;
    wasteCostUsd: number;
    subMinuteJobCount: number;
  }

  const workflowMap = new Map<number, WorkflowAccumulator>();
  const offenderMap = new Map<string, OffenderAccumulator>();

  for (const sample of samples) {
    const sampleWasteUsd = computeSampleWasteUsd(sample);
    const runnerDetails = sampleRunnerDetails.get(sample)!;

    totalActualSeconds += sample.actualSeconds;
    totalBilledMinutes += sample.billedMinutes;
    roundUpTaxMinutes += sample.roundUpTaxMinutes;
    if (sample.isSuperseded) {
      supersededBurnMinutes += sample.billedMinutes;
    }
    if (sample.isRerun) {
      rerunBurnMinutes += sample.billedMinutes;
    }
    totalCostUsd += sample.billedCostUsd;
    totalWasteCostUsd += sampleWasteUsd;

    // Aggregate per workflow
    let wf = workflowMap.get(sample.workflowId);
    if (!wf) {
      wf = {
        workflowId: sample.workflowId,
        workflowName: sample.workflowName,
        workflowPath: sample.workflowPath,
        runIds: new Set<number>(),
        jobCount: 0,
        totalActualSeconds: 0,
        totalBilledMinutes: 0,
        roundUpTaxMinutes: 0,
        supersededBurnMinutes: 0,
        rerunBurnMinutes: 0,
        totalCostUsd: 0,
        wasteCostUsd: 0,
        subMinuteJobCount: 0,
      };
      workflowMap.set(sample.workflowId, wf);
    }
    wf.runIds.add(sample.runId);
    wf.jobCount += 1;
    wf.totalActualSeconds += sample.actualSeconds;
    wf.totalBilledMinutes += sample.billedMinutes;
    wf.roundUpTaxMinutes += sample.roundUpTaxMinutes;
    if (sample.isSuperseded) {
      wf.supersededBurnMinutes += sample.billedMinutes;
    }
    if (sample.isRerun) {
      wf.rerunBurnMinutes += sample.billedMinutes;
    }
    wf.totalCostUsd += sample.billedCostUsd;
    wf.wasteCostUsd += sampleWasteUsd;
    if (sample.actualSeconds < 60) {
      wf.subMinuteJobCount += 1;
    }

    // Aggregate offender candidates by workflow + job + runner
    const offenderKey = `${sample.workflowId}::${sample.jobName}::${sample.runnerLabel}`;
    let off = offenderMap.get(offenderKey);
    if (!off) {
      off = {
        workflowId: sample.workflowId,
        workflowName: sample.workflowName,
        jobName: sample.jobName,
        runnerLabel: sample.runnerLabel,
        runnerDetails,
        ratePerMinuteUsd: sample.ratePerMinuteUsd,
        executions: 0,
        totalActualSeconds: 0,
        totalBilledMinutes: 0,
        roundUpTaxMinutes: 0,
        supersededCount: 0,
        supersededBurnMinutes: 0,
        rerunCount: 0,
        rerunBurnMinutes: 0,
        totalCostUsd: 0,
        totalWasteUsd: 0,
      };
      offenderMap.set(offenderKey, off);
    }
    off.executions += 1;
    off.totalActualSeconds += sample.actualSeconds;
    off.totalBilledMinutes += sample.billedMinutes;
    off.roundUpTaxMinutes += sample.roundUpTaxMinutes;
    if (sample.isSuperseded) {
      off.supersededCount += 1;
      off.supersededBurnMinutes += sample.billedMinutes;
    }
    if (sample.isRerun) {
      off.rerunCount += 1;
      off.rerunBurnMinutes += sample.billedMinutes;
    }
    off.totalCostUsd += sample.billedCostUsd;
    off.totalWasteUsd += sampleWasteUsd;
  }

  const workflows: LiveWorkflowSummary[] = Array.from(workflowMap.values())
    .map((wf): LiveWorkflowSummary => {
      const wfTaxPercent =
        wf.totalBilledMinutes > 0
          ? (wf.roundUpTaxMinutes / wf.totalBilledMinutes) * 100
          : 0;
      return {
        workflowId: wf.workflowId,
        workflowName: wf.workflowName,
        workflowPath: wf.workflowPath,
        runCount: wf.runIds.size,
        jobCount: wf.jobCount,
        totalActualSeconds: roundTo(wf.totalActualSeconds, 2),
        totalBilledMinutes: wf.totalBilledMinutes,
        roundUpTaxMinutes: roundTo(wf.roundUpTaxMinutes, 4),
        roundUpTaxPercent: roundTo(wfTaxPercent, 2),
        supersededBurnMinutes: wf.supersededBurnMinutes,
        rerunBurnMinutes: wf.rerunBurnMinutes,
        totalCostUsd: roundTo(wf.totalCostUsd, 6),
        wasteCostUsd: roundTo(wf.wasteCostUsd, 6),
        estimatedMonthlyCostUsd: roundTo(wf.totalCostUsd * monthlyScale, 6),
        estimatedMonthlyWasteUsd: roundTo(wf.wasteCostUsd * monthlyScale, 6),
        avgJobActualSeconds: roundTo(wf.totalActualSeconds / wf.jobCount, 2),
        subMinuteJobCount: wf.subMinuteJobCount,
      };
    })
    .sort((a, b) => {
      if (b.estimatedMonthlyWasteUsd !== a.estimatedMonthlyWasteUsd) {
        return b.estimatedMonthlyWasteUsd - a.estimatedMonthlyWasteUsd;
      }
      if (b.estimatedMonthlyCostUsd !== a.estimatedMonthlyCostUsd) {
        return b.estimatedMonthlyCostUsd - a.estimatedMonthlyCostUsd;
      }
      if (b.totalBilledMinutes !== a.totalBilledMinutes) {
        return b.totalBilledMinutes - a.totalBilledMinutes;
      }
      return a.workflowName.localeCompare(b.workflowName);
    });

  const offenderCandidates = Array.from(offenderMap.values())
    .map((acc) => {
      const taxPct =
        acc.totalBilledMinutes > 0
          ? (acc.roundUpTaxMinutes / acc.totalBilledMinutes) * 100
          : 0;
      const estimatedMonthlyCostUsd = roundTo(acc.totalCostUsd * monthlyScale, 6);
      const estimatedMonthlyWasteUsd = roundTo(acc.totalWasteUsd * monthlyScale, 6);
      const isExpensiveRunner =
        acc.runnerDetails.os === 'macos' ||
        acc.runnerDetails.os === 'windows' ||
        acc.runnerDetails.isLargerRunner;
      const isNotable =
        estimatedMonthlyWasteUsd > 0 ||
        taxPct >= 50 ||
        acc.supersededBurnMinutes > 0 ||
        acc.rerunBurnMinutes > 0 ||
        isExpensiveRunner;

      const totalWasteMinutes =
        acc.roundUpTaxMinutes + acc.supersededBurnMinutes + acc.rerunBurnMinutes;

      const offender: LiveOffender = {
        workflowName: acc.workflowName,
        jobName: acc.jobName,
        runnerLabel: acc.runnerLabel,
        executions: acc.executions,
        avgActualSeconds: roundTo(acc.totalActualSeconds / acc.executions, 2),
        totalBilledMinutes: acc.totalBilledMinutes,
        roundUpTaxMinutes: roundTo(acc.roundUpTaxMinutes, 4),
        roundUpTaxPercent: roundTo(taxPct, 2),
        estimatedMonthlyCostUsd,
        estimatedMonthlyWasteUsd,
        reason: buildOffenderReason(acc, taxPct, estimatedMonthlyCostUsd),
      };

      return { offender, isNotable, totalWasteMinutes };
    })
    .filter((entry) => entry.isNotable)
    .sort((a, b) => {
      if (b.offender.estimatedMonthlyWasteUsd !== a.offender.estimatedMonthlyWasteUsd) {
        return b.offender.estimatedMonthlyWasteUsd - a.offender.estimatedMonthlyWasteUsd;
      }
      if (b.totalWasteMinutes !== a.totalWasteMinutes) {
        return b.totalWasteMinutes - a.totalWasteMinutes;
      }
      if (b.offender.estimatedMonthlyCostUsd !== a.offender.estimatedMonthlyCostUsd) {
        return b.offender.estimatedMonthlyCostUsd - a.offender.estimatedMonthlyCostUsd;
      }
      if (b.offender.roundUpTaxPercent !== a.offender.roundUpTaxPercent) {
        return b.offender.roundUpTaxPercent - a.offender.roundUpTaxPercent;
      }
      return `${a.offender.workflowName}:${a.offender.jobName}`.localeCompare(
        `${b.offender.workflowName}:${b.offender.jobName}`,
      );
    })
    .slice(0, MAX_TOP_OFFENDERS)
    .map((entry) => entry.offender);

  const roundUpTaxPercent =
    totalBilledMinutes > 0 ? (roundUpTaxMinutes / totalBilledMinutes) * 100 : 0;

  const report: LiveReport = {
    repo: options.repo,
    daysAnalyzed: roundTo(observedDays, 2),
    runsAnalyzed: runs.length,
    jobsAnalyzed: samples.length,
    generatedAt,
    totalActualSeconds: roundTo(totalActualSeconds, 2),
    totalBilledMinutes,
    roundUpTaxMinutes: roundTo(roundUpTaxMinutes, 4),
    roundUpTaxPercent: roundTo(roundUpTaxPercent, 2),
    supersededBurnMinutes,
    rerunBurnMinutes,
    totalCostUsd: roundTo(totalCostUsd, 6),
    totalWasteCostUsd: roundTo(totalWasteCostUsd, 6),
    estimatedMonthlyCostUsd: roundTo(totalCostUsd * monthlyScale, 6),
    estimatedMonthlyWasteUsd: roundTo(totalWasteCostUsd * monthlyScale, 6),
    workflows,
    topOffenders: offenderCandidates,
    ...(options.includeSamples === false ? {} : { samples }),
  };

  return report;
}
