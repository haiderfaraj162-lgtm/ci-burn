/**
 * Deterministic JSON reporter for ci-burn.
 *
 * Produces clean, stable JSON output for `StaticReport`, `LiveReport`,
 * or combined `{ static, live }` profiling runs.
 */

import { CI_BURN_VERSION } from './terminal.js';
import type {
  Diagnostic,
  LiveReport,
  RuleCategory,
  Severity,
  StaticReport,
} from '../types.js';

export interface JsonReportOptions {
  /** Number of spaces for pretty-printing (default: 2; 0 for compact). */
  indent?: number;
  /** Include full parsed workflow ASTs inside static JSON output (default: false). */
  includeWorkflows?: boolean;
  /** Include raw per-job samples inside live JSON output if present (default: false). */
  includeSamples?: boolean;
  /** Override version field (default: `1.0.0`). */
  version?: string;
}

export interface CombinedJsonInput {
  static?: StaticReport;
  live?: LiveReport;
}

const SEVERITY_ORDER: Readonly<Record<Severity, number>> = {
  error: 0,
  warning: 1,
  info: 2,
};

function sortDiagnosticsDeterministically(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  return [...diagnostics]
    .sort((a, b) => {
      const fileCmp = a.file.localeCompare(b.file);
      if (fileCmp !== 0) return fileCmp;
      if (a.line !== b.line) return a.line - b.line;
      if (a.column !== b.column) return a.column - b.column;
      const sevCmp = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
      if (sevCmp !== 0) return sevCmp;
      return a.ruleId.localeCompare(b.ruleId);
    })
    .map((diag) => {
      const clean: Diagnostic = {
        ruleId: diag.ruleId,
        severity: diag.severity,
        category: diag.category,
        file: diag.file,
        line: diag.line,
        column: diag.column,
        ...(diag.endLine !== undefined ? { endLine: diag.endLine } : {}),
        ...(diag.jobId !== undefined ? { jobId: diag.jobId } : {}),
        message: diag.message,
        why: diag.why,
        ...(diag.fixYaml !== undefined ? { fixYaml: diag.fixYaml } : {}),
        ...(diag.estimatedSavings !== undefined
          ? { estimatedSavings: diag.estimatedSavings }
          : {}),
        ...(diag.docsUrl !== undefined ? { docsUrl: diag.docsUrl } : {}),
      };
      return clean;
    });
}

function serializeStaticPayload(
  report: StaticReport,
  includeWorkflows: boolean,
): Record<string, unknown> {
  const bySeverity: Record<Severity, number> = {
    error: report.summary.bySeverity.error,
    warning: report.summary.bySeverity.warning,
    info: report.summary.bySeverity.info,
  };

  const byCategory: Record<RuleCategory, number> = {
    billing: report.summary.byCategory.billing,
    speed: report.summary.byCategory.speed,
    storage: report.summary.byCategory.storage,
    reliability: report.summary.byCategory.reliability,
  };

  const payload: Record<string, unknown> = {
    targetPath: report.targetPath,
    generatedAt: report.generatedAt,
    filesScanned: report.filesScanned,
    healthScore: report.healthScore,
    summary: {
      total: report.summary.total,
      bySeverity,
      byCategory,
      parseErrors: report.summary.parseErrors,
      suppressedCount: report.summary.suppressedCount,
    },
    diagnostics: sortDiagnosticsDeterministically(report.diagnostics),
  };

  if (includeWorkflows) {
    payload['workflows'] = report.workflows.map((wf) => ({
      file: wf.file,
      relativePath: wf.relativePath,
      name: wf.name,
      jobCount: wf.jobs.length,
      parseErrors: wf.parseErrors,
    }));
  }

  return payload;
}

function serializeLivePayload(
  report: LiveReport,
  includeSamples: boolean,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    repo: report.repo,
    daysAnalyzed: report.daysAnalyzed,
    runsAnalyzed: report.runsAnalyzed,
    jobsAnalyzed: report.jobsAnalyzed,
    generatedAt: report.generatedAt,
    totalActualSeconds: report.totalActualSeconds,
    totalBilledMinutes: report.totalBilledMinutes,
    roundUpTaxMinutes: report.roundUpTaxMinutes,
    roundUpTaxPercent: report.roundUpTaxPercent,
    supersededBurnMinutes: report.supersededBurnMinutes,
    rerunBurnMinutes: report.rerunBurnMinutes,
    totalCostUsd: report.totalCostUsd,
    totalWasteCostUsd: report.totalWasteCostUsd,
    estimatedMonthlyCostUsd: report.estimatedMonthlyCostUsd,
    estimatedMonthlyWasteUsd: report.estimatedMonthlyWasteUsd,
    workflows: [...report.workflows],
    topOffenders: [...report.topOffenders],
  };

  if (includeSamples && report.samples) {
    payload['samples'] = [...report.samples];
  }

  return payload;
}

function isStaticReport(input: unknown): input is StaticReport {
  return (
    typeof input === 'object' &&
    input !== null &&
    'diagnostics' in input &&
    'healthScore' in input &&
    'summary' in input
  );
}

function isLiveReport(input: unknown): input is LiveReport {
  return (
    typeof input === 'object' &&
    input !== null &&
    'repo' in input &&
    'roundUpTaxMinutes' in input &&
    'totalBilledMinutes' in input
  );
}

/**
 * Serialize a `StaticReport` as deterministic JSON.
 */
export function formatStaticJsonReport(
  report: StaticReport,
  options: JsonReportOptions = {},
): string {
  const indent = options.indent ?? 2;
  const version = options.version ?? CI_BURN_VERSION;
  const payload = {
    tool: 'ci-burn',
    version,
    ...serializeStaticPayload(report, Boolean(options.includeWorkflows)),
  };
  return JSON.stringify(payload, null, indent > 0 ? indent : undefined);
}

/**
 * Serialize a `LiveReport` as deterministic JSON.
 */
export function formatLiveJsonReport(
  report: LiveReport,
  options: JsonReportOptions = {},
): string {
  const indent = options.indent ?? 2;
  const version = options.version ?? CI_BURN_VERSION;
  const payload = {
    tool: 'ci-burn',
    version,
    ...serializeLivePayload(report, Boolean(options.includeSamples)),
  };
  return JSON.stringify(payload, null, indent > 0 ? indent : undefined);
}

/**
 * Serialize a `StaticReport`, `LiveReport`, or combined `{ static, live }` object as deterministic JSON.
 */
export function formatJsonReport(
  input: StaticReport | LiveReport | CombinedJsonInput,
  options: JsonReportOptions = {},
): string {
  if (isStaticReport(input)) {
    return formatStaticJsonReport(input, options);
  }
  if (isLiveReport(input)) {
    return formatLiveJsonReport(input, options);
  }

  const indent = options.indent ?? 2;
  const version = options.version ?? CI_BURN_VERSION;
  const payload: Record<string, unknown> = {
    tool: 'ci-burn',
    version,
  };

  if (input.static) {
    payload['static'] = serializeStaticPayload(input.static, Boolean(options.includeWorkflows));
  }
  if (input.live) {
    payload['live'] = serializeLivePayload(input.live, Boolean(options.includeSamples));
  }

  return JSON.stringify(payload, null, indent > 0 ? indent : undefined);
}
