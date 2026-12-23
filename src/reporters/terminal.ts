/**
 * Zero-dependency ANSI terminal reporter for ci-burn.
 *
 * Supports:
 * - Static workflow analysis reports (`StaticReport`)
 * - Live 60-second round-up tax billing reports (`LiveReport`)
 * - Combined static + live output
 * - Rule catalog listing (`--rules`)
 * - Automatic color detection respecting `NO_COLOR`, `FORCE_COLOR`, `TERM=dumb`, TTY, and `--no-color`
 */

import { formatUsd } from '../pricing.js';
import type {
  Diagnostic,
  LiveOffender,
  LiveReport,
  LiveWorkflowSummary,
  Rule,
  RuleCategory,
  Severity,
  StaticReport,
} from '../types.js';

export const CI_BURN_VERSION = '1.0.1';

export interface TerminalReportOptions {
  /** Force ANSI color on or off. When omitted, auto-detects from NO_COLOR / FORCE_COLOR / TTY. */
  color?: boolean;
  /** Override detected TTY state (primarily for tests / custom streams). */
  isTTY?: boolean;
  /** Override environment variables for color detection (primarily for tests). */
  env?: NodeJS.ProcessEnv;
  /** Override version displayed in header (default: `1.0.1`). */
  version?: string;
}

export interface CombinedReportInput {
  static?: StaticReport;
  live?: LiveReport;
}

interface Palette {
  bold: (s: string) => string;
  dim: (s: string) => string;
  red: (s: string) => string;
  yellow: (s: string) => string;
  green: (s: string) => string;
  cyan: (s: string) => string;
  magenta: (s: string) => string;
  white: (s: string) => string;
  gray: (s: string) => string;
  bgRed: (s: string) => string;
  bgYellow: (s: string) => string;
  bgGreen: (s: string) => string;
}

const SEVERITY_SORT_ORDER: Readonly<Record<Severity, number>> = {
  error: 0,
  warning: 1,
  info: 2,
};

const CATEGORY_ORDER: readonly RuleCategory[] = [
  'billing',
  'speed',
  'storage',
  'reliability',
];

/**
 * Determine whether ANSI color escape codes should be emitted.
 *
 * Priority:
 * 1. Explicit `color` boolean option (`--no-color` -> `false`, `--color` -> `true`)
 * 2. `NO_COLOR` environment variable (per https://no-color.org/, any non-empty value disables color)
 * 3. `FORCE_COLOR` environment variable (`'0'` disables, any other non-empty value enables)
 * 4. `TERM === 'dumb'` disables color
 * 5. Stream TTY check (`isTTY ?? process.stdout?.isTTY`)
 */
export function shouldUseColor(
  explicit?: boolean,
  isTTY?: boolean,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (explicit !== undefined) {
    return explicit;
  }

  if (env['NO_COLOR'] !== undefined && env['NO_COLOR'] !== '') {
    return false;
  }

  const forceColor = env['FORCE_COLOR'];
  if (forceColor !== undefined && forceColor !== '') {
    return forceColor !== '0' && forceColor.toLowerCase() !== 'false';
  }

  if (env['TERM']?.toLowerCase() === 'dumb') {
    return false;
  }

  return Boolean(isTTY ?? process.stdout?.isTTY);
}

function createPalette(enabled: boolean): Palette {
  if (!enabled) {
    const id = (s: string) => s;
    return {
      bold: id,
      dim: id,
      red: id,
      yellow: id,
      green: id,
      cyan: id,
      magenta: id,
      white: id,
      gray: id,
      bgRed: id,
      bgYellow: id,
      bgGreen: id,
    };
  }

  const wrap = (open: string, close = '\x1b[0m') => (s: string) => `${open}${s}${close}`;
  return {
    bold: wrap('\x1b[1m'),
    dim: wrap('\x1b[2m'),
    red: wrap('\x1b[31m'),
    yellow: wrap('\x1b[33m'),
    green: wrap('\x1b[32m'),
    cyan: wrap('\x1b[36m'),
    magenta: wrap('\x1b[35m'),
    white: wrap('\x1b[37m'),
    gray: wrap('\x1b[90m'),
    bgRed: wrap('\x1b[41m\x1b[97m\x1b[1m'),
    bgYellow: wrap('\x1b[43m\x1b[30m\x1b[1m'),
    bgGreen: wrap('\x1b[42m\x1b[30m\x1b[1m'),
  };
}

function healthRating(score: number): { label: string; tier: 'good' | 'warn' | 'bad' } {
  if (score >= 85) {
    return { label: 'Healthy', tier: 'good' };
  }
  if (score >= 60) {
    return { label: 'Needs Attention', tier: 'warn' };
  }
  return { label: 'High Burn', tier: 'bad' };
}

function formatHealthBadge(score: number, p: Palette, useColor: boolean): string {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const { label, tier } = healthRating(clamped);
  if (!useColor) {
    return `[${clamped}/100] ${label}`;
  }
  const badge = ` ${clamped}/100 `;
  if (tier === 'good') {
    return `${p.bgGreen(badge)} ${p.green(label)}`;
  }
  if (tier === 'warn') {
    return `${p.bgYellow(badge)} ${p.yellow(label)}`;
  }
  return `${p.bgRed(badge)} ${p.red(label)}`;
}

function formatSeverityTag(severity: Severity, p: Palette): string {
  switch (severity) {
    case 'error':
      return p.red(p.bold('x error  '));
    case 'warning':
      return p.yellow(p.bold('! warning'));
    case 'info':
      return p.cyan('i info   ');
  }
}

function sortDiagnostics(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  return [...diagnostics].sort((a, b) => {
    const fileCmp = a.file.localeCompare(b.file);
    if (fileCmp !== 0) return fileCmp;
    if (a.line !== b.line) return a.line - b.line;
    if (a.column !== b.column) return a.column - b.column;
    const sevCmp = SEVERITY_SORT_ORDER[a.severity] - SEVERITY_SORT_ORDER[b.severity];
    if (sevCmp !== 0) return sevCmp;
    return a.ruleId.localeCompare(b.ruleId);
  });
}

function formatMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return '0.0m';
  }
  if (minutes >= 1000) {
    return `${minutes.toLocaleString('en-US', { maximumFractionDigits: 0 })}m`;
  }
  if (minutes >= 100) {
    return `${minutes.toFixed(0)}m`;
  }
  return `${minutes.toFixed(1)}m`;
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
  if (mins < 60) {
    return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
  }
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins === 0 ? `${hours}h` : `${hours}h ${remMins}m`;
}

function formatPercent(pct: number): string {
  if (!Number.isFinite(pct) || pct <= 0) {
    return '0.0%';
  }
  return `${pct.toFixed(1)}%`;
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) {
    return text;
  }
  if (maxLen <= 3) {
    return text.slice(0, maxLen);
  }
  return `${text.slice(0, maxLen - 3)}...`;
}

function buildAsciiProportionBar(percent: number, width = 30): string {
  const clamped = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  const filled = Math.round((clamped / 100) * width);
  const empty = Math.max(0, width - filled);
  return `[${'#'.repeat(filled)}${'.'.repeat(empty)}]`;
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

function renderAsciiTable(
  headers: string[],
  rows: string[][],
  alignments: ('left' | 'right')[],
  p: Palette,
): string[] {
  const widths = headers.map((h, i) => {
    const maxCell = rows.reduce((max, row) => Math.max(max, (row[i] ?? '').length), h.length);
    return maxCell;
  });

  const border = `+${widths.map((w) => '-'.repeat(w + 2)).join('+')}+`;
  const formatRow = (cells: string[], isHeader = false): string => {
    const padded = cells.map((cell, i) => {
      const w = widths[i];
      const text = alignments[i] === 'right' ? cell.padStart(w, ' ') : cell.padEnd(w, ' ');
      return isHeader ? p.bold(text) : text;
    });
    return `| ${padded.join(' | ')} |`;
  };

  const lines: string[] = [p.dim(border), formatRow(headers, true), p.dim(border)];
  for (const row of rows) {
    lines.push(formatRow(row));
  }
  lines.push(p.dim(border));
  return lines;
}

/**
 * Format a `StaticReport` for terminal output.
 */
export function formatStaticTerminalReport(
  report: StaticReport,
  options: TerminalReportOptions = {},
): string {
  const useColor = shouldUseColor(options.color, options.isTTY, options.env);
  const p = createPalette(useColor);
  const version = options.version ?? CI_BURN_VERSION;
  const hr = '='.repeat(72);
  const thinHr = '-'.repeat(72);

  const lines: string[] = [];

  // Header
  lines.push(
    `${p.bold(p.cyan(`ci-burn v${version}`))} ${p.dim('- GitHub Actions Cost & Efficiency Profiler')}`,
  );
  lines.push(p.dim(hr));
  lines.push(
    `${p.bold('Health Score:')} ${formatHealthBadge(report.healthScore, p, useColor)}   ` +
      `${p.dim('|')}   ${p.bold('Files:')} ${report.filesScanned}   ` +
      `${p.dim('|')}   ${p.bold('Findings:')} ${report.summary.total}`,
  );

  // Parse errors if any
  const workflowsWithErrors = report.workflows.filter((wf) => wf.parseErrors.length > 0);
  if (workflowsWithErrors.length > 0) {
    lines.push('');
    lines.push(p.red(p.bold('Parse Errors')));
    lines.push(p.dim(thinHr));
    for (const wf of workflowsWithErrors) {
      for (const err of wf.parseErrors) {
        lines.push(
          `  ${p.red('x')} ${p.bold(`${wf.file}:${err.line}:${err.column}`)} ${err.message}`,
        );
      }
    }
  }

  // No workflows found
  if (report.filesScanned === 0) {
    lines.push('');
    lines.push(p.yellow(`No workflow YAML files found under ${report.targetPath}.`));
    lines.push(p.dim(hr));
    return lines.join('\n');
  }

  // Clean result
  if (report.diagnostics.length === 0) {
    lines.push('');
    lines.push(
      p.green(
        p.bold(
          `OK No workflow waste detected across ${report.filesScanned} ${report.filesScanned === 1 ? 'file' : 'files'}.`,
        ),
      ),
    );
  } else {
    // Group diagnostics by file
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
      const countLabel = diags.length === 1 ? '1 finding' : `${diags.length} findings`;
      lines.push(`${p.bold(p.white(file))} ${p.dim(`(${countLabel})`)}`);
      lines.push(p.dim(thinHr));

      for (const diag of diags) {
        const location = `${diag.file}:${diag.line}:${diag.column}`;
        const ruleTag = p.bold(p.magenta(`[${diag.ruleId}]`));
        const sevTag = formatSeverityTag(diag.severity, p);

        lines.push(`  ${sevTag} ${ruleTag} ${p.dim(location)}`);
        lines.push(`    ${p.bold(diag.message)}`);
        lines.push(`    ${p.dim('Why:')}     ${diag.why}`);

        if (diag.estimatedSavings) {
          lines.push(`    ${p.dim('Savings:')} ${p.green(diag.estimatedSavings)}`);
        }

        if (diag.fixYaml) {
          lines.push(`    ${p.dim('Fix:')}`);
          const fixLines = diag.fixYaml.trimEnd().split(/\r?\n/);
          for (const fixLine of fixLines) {
            lines.push(`      ${p.cyan(fixLine)}`);
          }
        }

        lines.push('');
      }
    }
  }

  // Bottom summary
  lines.push(p.dim(hr));

  const errCount = report.summary.bySeverity.error;
  const warnCount = report.summary.bySeverity.warning;
  const infoCount = report.summary.bySeverity.info;

  const sevParts = [
    errCount > 0 ? p.red(p.bold(`${errCount} error${errCount === 1 ? '' : 's'}`)) : p.dim('0 errors'),
    warnCount > 0
      ? p.yellow(p.bold(`${warnCount} warning${warnCount === 1 ? '' : 's'}`))
      : p.dim('0 warnings'),
    infoCount > 0 ? p.cyan(`${infoCount} info`) : p.dim('0 info'),
  ];

  lines.push(
    `${p.bold('Summary:')} ${sevParts.join(p.dim(', '))} ` +
      p.dim(`(${report.filesScanned} ${report.filesScanned === 1 ? 'file' : 'files'} scanned)`),
  );

  const catParts = CATEGORY_ORDER.map((cat) => {
    const n = report.summary.byCategory[cat];
    return n > 0 ? `${cat}: ${p.bold(String(n))}` : p.dim(`${cat}: 0`);
  });
  lines.push(`${p.bold('Categories:')} ${catParts.join(p.dim(' | '))}`);

  if (report.summary.suppressedCount > 0) {
    lines.push(
      p.dim(
        `Suppressed: ${report.summary.suppressedCount} finding${report.summary.suppressedCount === 1 ? '' : 's'} ignored via config or inline comments`,
      ),
    );
  }

  return lines.join('\n');
}

/**
 * Format a `LiveReport` (60-second round-up tax & billing profiler) for terminal output.
 */
export function formatLiveTerminalReport(
  report: LiveReport,
  options: TerminalReportOptions = {},
): string {
  const useColor = shouldUseColor(options.color, options.isTTY, options.env);
  const p = createPalette(useColor);
  const version = options.version ?? CI_BURN_VERSION;
  const hr = '='.repeat(72);

  const lines: string[] = [];

  lines.push(
    `${p.bold(p.cyan(`ci-burn v${version}`))} ${p.dim('- Live GitHub Actions Billing & 60s Round-Up Tax')}`,
  );
  lines.push(p.dim(hr));

  // Visual summary card
  const actualMinutes = report.totalActualSeconds / 60;
  const roundUpTaxUsd = computeRoundUpTaxCostUsd(report);
  const actualPct =
    report.totalBilledMinutes > 0
      ? Math.max(0, Math.min(100, (actualMinutes / report.totalBilledMinutes) * 100))
      : 0;
  const taxPct = Math.max(0, Math.min(100, report.roundUpTaxPercent));

  lines.push(
    `${p.bold('Repository:')} ${p.white(p.bold(report.repo))}   ` +
      `${p.dim('|')}   ${p.bold('Window:')} Last ${report.daysAnalyzed}d   ` +
      `${p.dim('|')}   ${p.bold('Sampled:')} ${report.runsAnalyzed} runs / ${report.jobsAnalyzed} jobs`,
  );

  if (report.jobsAnalyzed === 0) {
    lines.push('');
    lines.push(
      p.yellow(
        `No completed GitHub Actions jobs found for ${report.repo} in the last ${report.daysAnalyzed} days.`,
      ),
    );
    lines.push(p.dim(hr));
    return lines.join('\n');
  }

  lines.push('');
  lines.push(p.bold('Billing & Waste Breakdown'));
  lines.push(p.dim('-'.repeat(72)));
  lines.push(
    `  Actual Execution Time:   ${p.bold(formatMinutes(actualMinutes))} ` +
      p.dim(`(${formatDurationSeconds(report.totalActualSeconds)})`),
  );
  lines.push(
    `  GitHub Billed Time:      ${p.bold(formatMinutes(report.totalBilledMinutes))} ` +
      p.dim(`(${formatUsd(report.totalCostUsd)} observed)`),
  );

  const taxHighlight =
    taxPct >= 40 ? p.red : taxPct >= 20 ? p.yellow : p.green;

  lines.push('');
  lines.push(
    `  ${p.bold('60s Round-Up Tax:')}        ` +
      taxHighlight(
        p.bold(
          `${formatMinutes(report.roundUpTaxMinutes)} (${formatPercent(taxPct)} of billed time, ${formatUsd(roundUpTaxUsd)})`,
        ),
      ),
  );
  lines.push(
    `    Round-Up Tax  ${taxHighlight(buildAsciiProportionBar(taxPct, 30))} ${formatPercent(taxPct)}`,
  );
  lines.push(
    `    Actual Work   ${p.green(buildAsciiProportionBar(actualPct, 30))} ${formatPercent(actualPct)}`,
  );

  lines.push('');
  lines.push(
    `  Superseded / Cancelled:  ${report.supersededBurnMinutes > 0 ? p.yellow(p.bold(formatMinutes(report.supersededBurnMinutes))) : p.dim('0.0m')}`,
  );
  lines.push(
    `  Rerun / Flaky Burn:      ${report.rerunBurnMinutes > 0 ? p.yellow(p.bold(formatMinutes(report.rerunBurnMinutes))) : p.dim('0.0m')}`,
  );
  lines.push(
    `  Total Observed Waste:    ${report.totalWasteCostUsd > 0 ? p.red(p.bold(formatUsd(report.totalWasteCostUsd))) : p.green('$0.00')}`,
  );
  lines.push('');
  lines.push(
    `  ${p.bold('Estimated Monthly Spend:')} ${p.bold(formatUsd(report.estimatedMonthlyCostUsd))}/mo   ` +
      `${p.dim('|')}   ${p.bold('Est. Monthly Savings:')} ` +
      (report.estimatedMonthlyWasteUsd > 0
        ? p.green(p.bold(`${formatUsd(report.estimatedMonthlyWasteUsd)}/mo`))
        : p.dim('$0.00/mo')),
  );

  // Per-workflow ASCII table
  if (report.workflows.length > 0) {
    lines.push('');
    lines.push(p.bold('Per-Workflow Breakdown'));

    const headers = [
      'Workflow',
      'Runs',
      'Jobs',
      'Actual',
      'Billed',
      '60s Tax',
      'Cost',
      'Est/Mo',
    ];
    const alignments: ('left' | 'right')[] = [
      'left',
      'right',
      'right',
      'right',
      'right',
      'right',
      'right',
      'right',
    ];

    const tableRows = report.workflows.map((wf: LiveWorkflowSummary) => [
      truncateText(wf.workflowName, 26),
      String(wf.runCount),
      String(wf.jobCount),
      formatMinutes(wf.totalActualSeconds / 60),
      formatMinutes(wf.totalBilledMinutes),
      `${formatMinutes(wf.roundUpTaxMinutes)} (${Math.round(wf.roundUpTaxPercent)}%)`,
      formatUsd(wf.totalCostUsd),
      formatUsd(wf.estimatedMonthlyCostUsd),
    ]);

    lines.push(...renderAsciiTable(headers, tableRows, alignments, p));
  }

  // Top Offenders list
  if (report.topOffenders.length > 0) {
    lines.push('');
    lines.push(p.bold('Top Offenders'));
    lines.push(p.dim('-'.repeat(72)));

    report.topOffenders.forEach((offender: LiveOffender, idx: number) => {
      const rank = p.bold(`${idx + 1}.`);
      const title = `${p.white(p.bold(offender.workflowName))} ${p.dim('>')} ${p.cyan(offender.jobName)} ${p.dim(`[${offender.runnerLabel}]`)}`;
      lines.push(`  ${rank} ${title}`);
      lines.push(
        `     ${offender.executions} runs | ${formatDurationSeconds(offender.avgActualSeconds)} avg | ` +
          `${formatMinutes(offender.totalBilledMinutes)} billed | ` +
          `${p.yellow(`${formatPercent(offender.roundUpTaxPercent)} round-up tax`)} | ` +
          `${p.red(`${formatUsd(offender.estimatedMonthlyWasteUsd)}/mo waste`)}`,
      );
      lines.push(`     ${p.dim('Why:')} ${offender.reason}`);
    });
  }

  lines.push(p.dim(hr));
  return lines.join('\n');
}

/**
 * Format a static report, live report, or both for terminal output.
 */
export function formatTerminalReport(
  input: StaticReport | LiveReport | CombinedReportInput,
  options: TerminalReportOptions = {},
): string {
  if ('diagnostics' in input && 'healthScore' in input) {
    return formatStaticTerminalReport(input, options);
  }
  if ('repo' in input && 'roundUpTaxMinutes' in input) {
    return formatLiveTerminalReport(input, options);
  }

  const sections: string[] = [];
  if (input.static) {
    sections.push(formatStaticTerminalReport(input.static, options));
  }
  if (input.live) {
    sections.push(formatLiveTerminalReport(input.live, options));
  }
  return sections.join('\n\n');
}

/**
 * Format the built-in `CB001`–`CB015` rule catalog for `ci-burn --rules`.
 */
export function formatRulesListTerminal(
  rules: readonly Rule[],
  options: TerminalReportOptions = {},
): string {
  const useColor = shouldUseColor(options.color, options.isTTY, options.env);
  const p = createPalette(useColor);
  const version = options.version ?? CI_BURN_VERSION;
  const hr = '='.repeat(72);

  const lines: string[] = [
    `${p.bold(p.cyan(`ci-burn v${version}`))} ${p.dim(`- Built-in Rules (${rules.length})`)}`,
    p.dim(hr),
  ];

  for (const rule of rules) {
    const sev =
      rule.defaultSeverity === 'error'
        ? p.red('error  ')
        : rule.defaultSeverity === 'warning'
          ? p.yellow('warning')
          : p.cyan('info   ');
    const cat = p.dim(rule.category.padEnd(11, ' '));
    lines.push(`  ${p.bold(p.magenta(rule.id))}  ${sev}  ${cat}  ${p.bold(rule.title)}`);
    lines.push(`         ${p.dim(rule.description)}`);
  }

  lines.push(p.dim(hr));
  return lines.join('\n');
}
