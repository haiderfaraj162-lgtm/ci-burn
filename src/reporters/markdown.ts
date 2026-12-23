/**
 * GitHub PR sticky-comment Markdown reporter for ci-burn.
 *
 * Emits a clean Markdown report prefixed with `<!-- ci-burn-report -->`
 * so GitHub Actions PR workflows can update a single sticky comment in place.
 */

import { formatUsd } from '../pricing.js';
import { CI_BURN_VERSION } from './terminal.js';
import type {
  Diagnostic,
  LiveReport,
  Severity,
  StaticReport,
} from '../types.js';

/** Hidden HTML marker used to find and update sticky PR comments. */
export const CI_BURN_MARKDOWN_MARKER = '<!-- ci-burn-report -->';

export interface MarkdownReportOptions {
  /** Override version string shown in footer (default: `1.0.1`). */
  version?: string;
}

export interface CombinedMarkdownInput {
  static?: StaticReport;
  live?: LiveReport;
}

const SEVERITY_ORDER: Readonly<Record<Severity, number>> = {
  error: 0,
  warning: 1,
  info: 2,
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeTableCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function severityIcon(severity: Severity): string {
  switch (severity) {
    case 'error':
      return '🔴';
    case 'warning':
      return '🟡';
    case 'info':
      return '🔵';
  }
}

function healthStatusBadge(score: number): string {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 85) {
    return `🟢 **${clamped}/100** (Healthy)`;
  }
  if (clamped >= 60) {
    return `🟡 **${clamped}/100** (Needs Attention)`;
  }
  return `🔴 **${clamped}/100** (High Burn)`;
}

function formatMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return '0.0 min';
  }
  return `${minutes.toFixed(1)} min`;
}

function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '0s';
  }
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
}

function computeRoundUpTaxCostUsd(report: LiveReport): number {
  if (report.samples && report.samples.length > 0) {
    return report.samples.reduce((sum, sample) => sum + sample.roundUpTaxCostUsd, 0);
  }
  if (report.totalBilledMinutes <= 0 || report.totalCostUsd <= 0) {
    return 0;
  }
  const ratio = Math.max(0, Math.min(1, report.roundUpTaxMinutes / report.totalBilledMinutes));
  return report.totalCostUsd * ratio;
}

function sortDiagnostics(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  return [...diagnostics].sort((a, b) => {
    const fileCmp = a.file.localeCompare(b.file);
    if (fileCmp !== 0) return fileCmp;
    if (a.line !== b.line) return a.line - b.line;
    if (a.column !== b.column) return a.column - b.column;
    const sevCmp = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sevCmp !== 0) return sevCmp;
    return a.ruleId.localeCompare(b.ruleId);
  });
}

function renderStaticSection(report: StaticReport): string[] {
  const lines: string[] = [];

  lines.push(`## 🔥 ci-burn Report — Health Score: ${healthStatusBadge(report.healthScore)}`);
  lines.push('');

  // Summary table
  lines.push('| Metric | Value |');
  lines.push('| --- | ---: |');
  lines.push(`| Workflows scanned | ${report.filesScanned} |`);
  lines.push(`| Total findings | ${report.summary.total} |`);
  lines.push(`| Errors | ${report.summary.bySeverity.error} |`);
  lines.push(`| Warnings | ${report.summary.bySeverity.warning} |`);
  lines.push(`| Info | ${report.summary.bySeverity.info} |`);
  if (report.summary.suppressedCount > 0) {
    lines.push(`| Suppressed | ${report.summary.suppressedCount} |`);
  }
  lines.push(
    `| Categories | billing: ${report.summary.byCategory.billing}, speed: ${report.summary.byCategory.speed}, storage: ${report.summary.byCategory.storage}, reliability: ${report.summary.byCategory.reliability} |`,
  );

  // Parse errors
  const workflowsWithErrors = report.workflows.filter((wf) => wf.parseErrors.length > 0);
  if (workflowsWithErrors.length > 0) {
    lines.push('');
    lines.push('### ⚠️ Workflow Parse Errors');
    lines.push('');
    for (const wf of workflowsWithErrors) {
      for (const err of wf.parseErrors) {
        lines.push(`- \`${wf.file}:${err.line}:${err.column}\` — ${err.message}`);
      }
    }
  }

  if (report.filesScanned === 0) {
    lines.push('');
    lines.push(`> No workflow YAML files were found under \`${report.targetPath}\`.`);
    return lines;
  }

  if (report.diagnostics.length === 0) {
    lines.push('');
    lines.push('✅ **No workflow waste detected.** Every scanned workflow looks lean.');
    return lines;
  }

  lines.push('');
  lines.push('### Findings');

  const sorted = sortDiagnostics(report.diagnostics);
  const grouped = new Map<string, Diagnostic[]>();
  for (const diag of sorted) {
    const bucket = grouped.get(diag.file);
    if (bucket) {
      bucket.push(diag);
    } else {
      grouped.set(diag.file, [diag]);
    }
  }

  for (const [file, diags] of grouped.entries()) {
    lines.push('');
    lines.push(`#### \`${file}\` (${diags.length})`);
    lines.push('');

    for (const diag of diags) {
      const icon = severityIcon(diag.severity);
      const loc = `${diag.file}:${diag.line}:${diag.column}`;
      const summaryLine =
        `${icon} <code>[${diag.ruleId}]</code> <strong>${diag.severity}</strong> — ` +
        `${escapeHtml(diag.message)} (<code>${escapeHtml(loc)}</code>)`;

      lines.push('<details>');
      lines.push(`<summary>${summaryLine}</summary>`);
      lines.push('');
      lines.push(`- **Category:** \`${diag.category}\``);
      if (diag.jobId) {
        lines.push(`- **Job:** \`${diag.jobId}\``);
      }
      lines.push(`- **Why:** ${diag.why}`);
      if (diag.estimatedSavings) {
        lines.push(`- **Estimated savings:** ${diag.estimatedSavings}`);
      }
      if (diag.fixYaml) {
        lines.push('');
        lines.push('**Suggested fix:**');
        lines.push('');
        lines.push('```yaml');
        lines.push(diag.fixYaml.trimEnd());
        lines.push('```');
      }
      lines.push('');
      lines.push('</details>');
      lines.push('');
    }
  }

  return lines;
}

function renderLiveSection(report: LiveReport, standalone: boolean): string[] {
  const lines: string[] = [];
  const heading = standalone
    ? `## 🔥 ci-burn Live Billing Report — \`${report.repo}\``
    : `### 📊 Live 60-Second Round-Up Tax (\`${report.repo}\`, last ${report.daysAnalyzed} days)`;

  lines.push(heading);
  lines.push('');

  if (report.jobsAnalyzed === 0) {
    lines.push(
      `> No completed GitHub Actions jobs found for \`${report.repo}\` in the last ${report.daysAnalyzed} days.`,
    );
    return lines;
  }

  const actualMinutes = report.totalActualSeconds / 60;
  const roundUpTaxUsd = computeRoundUpTaxCostUsd(report);

  lines.push('| Billing Metric | Value |');
  lines.push('| --- | ---: |');
  lines.push(`| Repository | \`${escapeTableCell(report.repo)}\` |`);
  lines.push(`| Lookback window | Last ${report.daysAnalyzed} days |`);
  lines.push(`| Sampled volume | ${report.runsAnalyzed} runs / ${report.jobsAnalyzed} jobs |`);
  lines.push(`| Actual runtime | ${formatMinutes(actualMinutes)} |`);
  lines.push(`| GitHub billed time | ${formatMinutes(report.totalBilledMinutes)} |`);
  lines.push(
    `| **60s Round-Up Tax** | **${formatMinutes(report.roundUpTaxMinutes)} (${report.roundUpTaxPercent.toFixed(1)}%, ${formatUsd(roundUpTaxUsd)})** |`,
  );
  lines.push(`| Superseded / cancelled burn | ${formatMinutes(report.supersededBurnMinutes)} |`);
  lines.push(`| Rerun / flaky burn | ${formatMinutes(report.rerunBurnMinutes)} |`);
  lines.push(`| Observed spend / waste | ${formatUsd(report.totalCostUsd)} / ${formatUsd(report.totalWasteCostUsd)} |`);
  lines.push(
    `| **Estimated monthly spend / savings** | **${formatUsd(report.estimatedMonthlyCostUsd)}/mo** / **${formatUsd(report.estimatedMonthlyWasteUsd)}/mo** |`,
  );

  if (report.workflows.length > 0) {
    lines.push('');
    lines.push('#### Per-Workflow Summary');
    lines.push('');
    lines.push('| Workflow | Runs | Jobs | Actual | Billed | 60s Tax | Observed Cost | Est/Mo |');
    lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
    for (const wf of report.workflows) {
      lines.push(
        `| ${escapeTableCell(wf.workflowName)} | ${wf.runCount} | ${wf.jobCount} | ` +
          `${formatMinutes(wf.totalActualSeconds / 60)} | ${formatMinutes(wf.totalBilledMinutes)} | ` +
          `${formatMinutes(wf.roundUpTaxMinutes)} (${wf.roundUpTaxPercent.toFixed(0)}%) | ` +
          `${formatUsd(wf.totalCostUsd)} | ${formatUsd(wf.estimatedMonthlyCostUsd)} |`,
      );
    }
  }

  if (report.topOffenders.length > 0) {
    lines.push('');
    lines.push('#### Top Offenders');
    lines.push('');
    for (const offender of report.topOffenders) {
      lines.push(
        `- **${offender.workflowName} → \`${offender.jobName}\`** (\`${offender.runnerLabel}\`): ` +
          `${offender.executions} runs, ${formatDurationSeconds(offender.avgActualSeconds)} avg, ` +
          `${offender.roundUpTaxPercent.toFixed(1)}% round-up tax, ` +
          `**${formatUsd(offender.estimatedMonthlyWasteUsd)}/mo** est. waste — ${offender.reason}`,
      );
    }
  }

  return lines;
}

/**
 * Format a `StaticReport` as GitHub-flavored Markdown with the sticky-comment marker.
 */
export function formatStaticMarkdownReport(
  report: StaticReport,
  options: MarkdownReportOptions = {},
): string {
  const version = options.version ?? CI_BURN_VERSION;
  const lines = [
    CI_BURN_MARKDOWN_MARKER,
    ...renderStaticSection(report),
    '',
    '---',
    `<sub>Generated by <strong>ci-burn v${version}</strong></sub>`,
  ];
  return lines.join('\n');
}

/**
 * Format a `LiveReport` as GitHub-flavored Markdown with the sticky-comment marker.
 */
export function formatLiveMarkdownReport(
  report: LiveReport,
  options: MarkdownReportOptions = {},
): string {
  const version = options.version ?? CI_BURN_VERSION;
  const lines = [
    CI_BURN_MARKDOWN_MARKER,
    ...renderLiveSection(report, true),
    '',
    '---',
    `<sub>Generated by <strong>ci-burn v${version}</strong></sub>`,
  ];
  return lines.join('\n');
}

/**
 * Format a `StaticReport`, `LiveReport`, or combined `{ static, live }` report as GitHub Markdown.
 */
export function formatMarkdownReport(
  input: StaticReport | LiveReport | CombinedMarkdownInput,
  options: MarkdownReportOptions = {},
): string {
  if ('diagnostics' in input && 'healthScore' in input) {
    return formatStaticMarkdownReport(input, options);
  }
  if ('repo' in input && 'roundUpTaxMinutes' in input) {
    return formatLiveMarkdownReport(input, options);
  }

  const version = options.version ?? CI_BURN_VERSION;
  const lines: string[] = [CI_BURN_MARKDOWN_MARKER];

  if (input.static) {
    lines.push(...renderStaticSection(input.static));
  }
  if (input.live) {
    if (input.static) {
      lines.push('');
    }
    lines.push(...renderLiveSection(input.live, !input.static));
  }

  lines.push('');
  lines.push('---');
  lines.push(`<sub>Generated by <strong>ci-burn v${version}</strong></sub>`);

  return lines.join('\n');
}
