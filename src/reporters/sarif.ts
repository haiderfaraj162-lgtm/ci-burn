/**
 * Spec-compliant SARIF 2.1.0 reporter for ci-burn.
 *
 * Compatible with GitHub Code Scanning (`github/codeql-action/upload-sarif`),
 * VS Code SARIF Viewer, and OASIS SARIF 2.1.0 validators.
 */

import path from 'node:path';
import { ALL_RULES } from '../rules/index.js';
import { CI_BURN_VERSION } from './terminal.js';
import type { Diagnostic, Rule, Severity, StaticReport } from '../types.js';

export const SARIF_SCHEMA_URI = 'https://json.schemastore.org/sarif-2.1.0.json';
export const SARIF_VERSION = '2.1.0' as const;
export const TOOL_INFORMATION_URI = 'https://github.com/haiderfaraj162-lgtm/ci-burn';

export type SarifLevel = 'error' | 'warning' | 'note';

export interface SarifMessage {
  text: string;
}

export interface SarifReportingDescriptor {
  id: string;
  name: string;
  shortDescription: SarifMessage;
  fullDescription: SarifMessage;
  helpUri: string;
  defaultConfiguration: {
    level: SarifLevel;
  };
  properties: {
    category: string;
    tags: string[];
  };
}

export interface SarifRegion {
  startLine: number;
  startColumn: number;
  endLine?: number;
}

export interface SarifLocation {
  physicalLocation: {
    artifactLocation: {
      uri: string;
      uriBaseId: string;
    };
    region: SarifRegion;
  };
}

export interface SarifResult {
  ruleId: string;
  ruleIndex?: number;
  level: SarifLevel;
  message: SarifMessage;
  locations: SarifLocation[];
  properties?: Record<string, unknown>;
}

export interface SarifRun {
  tool: {
    driver: {
      name: string;
      version: string;
      semanticVersion: string;
      informationUri: string;
      rules: SarifReportingDescriptor[];
    };
  };
  results: SarifResult[];
}

export interface SarifLog {
  $schema: string;
  version: typeof SARIF_VERSION;
  runs: SarifRun[];
}

export interface SarifReportOptions {
  /** Rule metadata list included in `tool.driver.rules` (default: `ALL_RULES`). */
  rules?: readonly Rule[];
  /** Override version string (default: `1.0.1`). */
  version?: string;
  /** Override tool documentation URL. */
  informationUri?: string;
  /** Base directory used to relativize absolute diagnostic file paths (default: `process.cwd()`). */
  baseDir?: string;
  /** JSON indentation spaces (default: 2). */
  indent?: number;
}

/**
 * Map a ci-burn `Severity` to a SARIF 2.1.0 `level`.
 */
export function mapSeverityToSarifLevel(severity: Severity): SarifLevel {
  switch (severity) {
    case 'error':
      return 'error';
    case 'warning':
      return 'warning';
    case 'info':
      return 'note';
  }
}

/**
 * Normalize any file path to a relative POSIX URI suitable for SARIF `artifactLocation.uri`.
 *
 * When given an absolute path located inside `baseDir` (default `process.cwd()`),
 * computes the path relative to `baseDir` so machine-specific directory prefixes
 * are never leaked into SARIF output.
 */
export function toRelativePosixUri(
  filePath: string,
  baseDir: string = process.cwd(),
): string {
  const trimmed = filePath.trim();
  if (!trimmed) {
    return 'workflow.yml';
  }

  const isWinAbs = /^[a-zA-Z]:[\\/]/.test(trimmed);
  const isAbs = isWinAbs || path.isAbsolute(trimmed);

  let candidate = trimmed;
  if (isAbs) {
    const pathImpl = isWinAbs ? path.win32 : path;
    const rel = pathImpl.relative(baseDir, trimmed);
    const escapesBase = rel === '..' || rel.startsWith('../') || rel.startsWith('..\\');
    if (rel.length > 0 && !escapesBase && !pathImpl.isAbsolute(rel)) {
      candidate = rel;
    }
  }

  let normalized = candidate.replace(/\\/g, '/');
  // Strip Windows drive letter prefix if an absolute path outside baseDir slipped in
  normalized = normalized.replace(/^[a-zA-Z]:\//, '');
  // Strip leading ./ or / segments so artifactLocation.uri is cleanly relative
  while (normalized.startsWith('./')) {
    normalized = normalized.slice(2);
  }
  while (normalized.startsWith('/')) {
    normalized = normalized.slice(1);
  }
  return normalized || 'workflow.yml';
}

function buildRuleDescriptor(rule: Rule, infoUri: string): SarifReportingDescriptor {
  return {
    id: rule.id,
    name: rule.id,
    shortDescription: { text: rule.title },
    fullDescription: { text: rule.description },
    helpUri: `${infoUri}#rule-${rule.id.toLowerCase()}`,
    defaultConfiguration: {
      level: mapSeverityToSarifLevel(rule.defaultSeverity),
    },
    properties: {
      category: rule.category,
      tags: ['github-actions', 'ci-cost', rule.category],
    },
  };
}

function buildResultMessage(diag: Diagnostic): string {
  const parts = [diag.message];
  if (diag.why) {
    parts.push(`Why: ${diag.why}`);
  }
  if (diag.estimatedSavings) {
    parts.push(`Estimated savings: ${diag.estimatedSavings}`);
  }
  return parts.join(' ');
}

function sortDiagnosticsForSarif(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  return [...diagnostics].sort((a, b) => {
    const fileCmp = a.file.localeCompare(b.file);
    if (fileCmp !== 0) return fileCmp;
    if (a.line !== b.line) return a.line - b.line;
    if (a.column !== b.column) return a.column - b.column;
    return a.ruleId.localeCompare(b.ruleId);
  });
}

/**
 * Construct a strongly-typed SARIF 2.1.0 log object from a `StaticReport`.
 */
export function buildSarifLog(
  report: StaticReport,
  options: SarifReportOptions = {},
): SarifLog {
  const rules = options.rules ?? ALL_RULES;
  const version = options.version ?? CI_BURN_VERSION;
  const informationUri = options.informationUri ?? TOOL_INFORMATION_URI;
  const baseDir = options.baseDir ?? process.cwd();

  const descriptors = rules.map((rule) => buildRuleDescriptor(rule, informationUri));
  const ruleIndexById = new Map<string, number>();
  descriptors.forEach((desc, idx) => {
    ruleIndexById.set(desc.id, idx);
  });

  const sortedDiagnostics = sortDiagnosticsForSarif(report.diagnostics);

  const results: SarifResult[] = sortedDiagnostics.map((diag) => {
    const startLine = Math.max(1, Math.floor(diag.line));
    const startColumn = Math.max(1, Math.floor(diag.column));
    const region: SarifRegion = {
      startLine,
      startColumn,
      ...(diag.endLine !== undefined && diag.endLine >= startLine
        ? { endLine: Math.floor(diag.endLine) }
        : {}),
    };

    const properties: Record<string, unknown> = {
      category: diag.category,
    };
    if (diag.jobId) {
      properties['jobId'] = diag.jobId;
    }
    if (diag.estimatedSavings) {
      properties['estimatedSavings'] = diag.estimatedSavings;
    }
    if (diag.fixYaml) {
      properties['fixYaml'] = diag.fixYaml;
    }

    const ruleIndex = ruleIndexById.get(diag.ruleId);

    return {
      ruleId: diag.ruleId,
      ...(ruleIndex !== undefined ? { ruleIndex } : {}),
      level: mapSeverityToSarifLevel(diag.severity),
      message: {
        text: buildResultMessage(diag),
      },
      locations: [
        {
          physicalLocation: {
            artifactLocation: {
              uri: toRelativePosixUri(diag.file, baseDir),
              uriBaseId: '%SRCROOT%',
            },
            region,
          },
        },
      ],
      properties,
    };
  });

  return {
    $schema: SARIF_SCHEMA_URI,
    version: SARIF_VERSION,
    runs: [
      {
        tool: {
          driver: {
            name: 'ci-burn',
            version,
            semanticVersion: version,
            informationUri,
            rules: descriptors,
          },
        },
        results,
      },
    ],
  };
}

/**
 * Format a `StaticReport` as a SARIF 2.1.0 JSON string.
 */
export function formatSarifReport(
  report: StaticReport,
  options: SarifReportOptions = {},
): string {
  const indent = options.indent ?? 2;
  const log = buildSarifLog(report, options);
  return JSON.stringify(log, null, indent > 0 ? indent : undefined);
}
