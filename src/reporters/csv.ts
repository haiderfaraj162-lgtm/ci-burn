/**
 * RFC 4180 CSV reporter for ci-burn, for spreadsheet / BI exports.
 *
 * Static reports emit one row per diagnostic; live reports emit one row per
 * workflow. Combined runs emit the static table, a blank line, then the live
 * table. String cells that could be interpreted as spreadsheet formulas
 * (leading `=`, `+`, `-`, `@`, tab or carriage return) are neutralized with a
 * leading apostrophe, per OWASP CSV-injection guidance.
 */

import type { LiveReport, StaticReport } from '../types.js';

export interface CombinedCsvInput {
  static?: StaticReport;
  live?: LiveReport;
}

const STATIC_COLUMNS = [
  'file',
  'line',
  'column',
  'ruleId',
  'severity',
  'category',
  'jobId',
  'message',
  'estimatedSavings',
] as const;

const LIVE_COLUMNS = [
  'workflow',
  'runs',
  'actualSeconds',
  'billedMinutes',
  'roundUpTaxMinutes',
  'roundUpTaxPercent',
  'supersededMinutes',
  'estimatedMonthlyCostUsd',
  'estimatedMonthlyWasteUsd',
] as const;

/** Escape one CSV cell (RFC 4180 quoting + formula-injection neutralization). */
export function escapeCsvCell(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(columns: readonly string[], rows: Array<Array<string | number | undefined>>): string {
  return [columns.join(','), ...rows.map((row) => row.map(escapeCsvCell).join(','))].join('\r\n');
}

/** Serialize a `StaticReport` as CSV, one row per diagnostic. */
export function formatStaticCsvReport(report: StaticReport): string {
  return toCsv(
    STATIC_COLUMNS,
    report.diagnostics.map((d) => [
      d.file,
      d.line,
      d.column,
      d.ruleId,
      d.severity,
      d.category,
      d.jobId ?? '',
      d.message,
      d.estimatedSavings ?? '',
    ]),
  );
}

/** Serialize a `LiveReport` as CSV, one row per workflow. */
export function formatLiveCsvReport(report: LiveReport): string {
  return toCsv(
    LIVE_COLUMNS,
    report.workflows.map((w) => [
      w.workflowName,
      w.runCount,
      w.totalActualSeconds,
      w.totalBilledMinutes,
      w.roundUpTaxMinutes,
      w.roundUpTaxPercent,
      w.supersededBurnMinutes,
      w.estimatedMonthlyCostUsd,
      w.estimatedMonthlyWasteUsd,
    ]),
  );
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

/** Serialize a `StaticReport`, `LiveReport`, or combined `{ static, live }` object as CSV. */
export function formatCsvReport(input: StaticReport | LiveReport | CombinedCsvInput): string {
  if (isStaticReport(input)) return formatStaticCsvReport(input);
  if (isLiveReport(input)) return formatLiveCsvReport(input);
  const parts: string[] = [];
  if (input.static) parts.push(formatStaticCsvReport(input.static));
  if (input.live) parts.push(formatLiveCsvReport(input.live));
  return parts.join('\r\n\r\n');
}
