/**
 * Rule registry and static analysis orchestration engine for ci-burn (`CB001`–`CB015`).
 */

import { stat } from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_CONFIG,
  computeHealthScore,
  filterDiagnostics,
  getEffectiveRuleSeverity,
  isRuleEnabled,
  loadConfig,
} from '../config.js';
import { discoverWorkflowFiles, parseWorkflowFile } from '../parser.js';
import type {
  CiBurnConfig,
  Diagnostic,
  ParsedWorkflow,
  Rule,
  RuleCategory,
  RuleId,
  Severity,
  StaticReport,
  StaticSummary,
} from '../types.js';
import {
  cb005UncachedNode,
  cb006UncachedPython,
  cb007UncachedBuildToolchains,
  cb013UnpinnedPackageInstall,
} from './caching.js';
import {
  cb010MicroJobRoundUpTax,
  cb011UnnecessaryFullClone,
  cb012MissingArtifactRetention,
  cb015RedundantSerialInstalls,
} from './efficiency.js';
import {
  cb002MissingTimeout,
  cb008ExpensiveRunnerOnOsAgnosticJob,
  cb009MatrixExplosion,
} from './runners.js';
import {
  cb001MissingConcurrency,
  cb003DuplicateTriggers,
  cb004MissingPathFilters,
  cb014HighFrequencySchedule,
} from './triggers.js';

export {
  cb001MissingConcurrency,
  cb002MissingTimeout,
  cb003DuplicateTriggers,
  cb004MissingPathFilters,
  cb005UncachedNode,
  cb006UncachedPython,
  cb007UncachedBuildToolchains,
  cb008ExpensiveRunnerOnOsAgnosticJob,
  cb009MatrixExplosion,
  cb010MicroJobRoundUpTax,
  cb011UnnecessaryFullClone,
  cb012MissingArtifactRetention,
  cb013UnpinnedPackageInstall,
  cb014HighFrequencySchedule,
  cb015RedundantSerialInstalls,
};

/** Canonical ordered list of all built-in static analysis rules (`CB001`–`CB015`). */
export const ALL_RULES: readonly Rule[] = Object.freeze([
  cb001MissingConcurrency,
  cb002MissingTimeout,
  cb003DuplicateTriggers,
  cb004MissingPathFilters,
  cb005UncachedNode,
  cb006UncachedPython,
  cb007UncachedBuildToolchains,
  cb008ExpensiveRunnerOnOsAgnosticJob,
  cb009MatrixExplosion,
  cb010MicroJobRoundUpTax,
  cb011UnnecessaryFullClone,
  cb012MissingArtifactRetention,
  cb013UnpinnedPackageInstall,
  cb014HighFrequencySchedule,
  cb015RedundantSerialInstalls,
]);

/** Built-in static analysis rules indexed by `RuleId`. */
export const RULES_BY_ID: Readonly<Record<RuleId, Rule>> = Object.freeze({
  CB001: cb001MissingConcurrency,
  CB002: cb002MissingTimeout,
  CB003: cb003DuplicateTriggers,
  CB004: cb004MissingPathFilters,
  CB005: cb005UncachedNode,
  CB006: cb006UncachedPython,
  CB007: cb007UncachedBuildToolchains,
  CB008: cb008ExpensiveRunnerOnOsAgnosticJob,
  CB009: cb009MatrixExplosion,
  CB010: cb010MicroJobRoundUpTax,
  CB011: cb011UnnecessaryFullClone,
  CB012: cb012MissingArtifactRetention,
  CB013: cb013UnpinnedPackageInstall,
  CB014: cb014HighFrequencySchedule,
  CB015: cb015RedundantSerialInstalls,
});

function compareDiagnostics(a: Diagnostic, b: Diagnostic): number {
  const fileCmp = a.file.localeCompare(b.file);
  if (fileCmp !== 0) return fileCmp;
  if (a.line !== b.line) return a.line - b.line;
  if (a.column !== b.column) return a.column - b.column;
  return a.ruleId.localeCompare(b.ruleId);
}

function buildStaticSummary(
  diagnostics: Diagnostic[],
  workflows: ParsedWorkflow[],
  suppressedCount: number,
): StaticSummary {
  const bySeverity: Record<Severity, number> = {
    error: 0,
    warning: 0,
    info: 0,
  };
  const byCategory: Record<RuleCategory, number> = {
    billing: 0,
    speed: 0,
    storage: 0,
    reliability: 0,
  };

  for (const diag of diagnostics) {
    bySeverity[diag.severity] += 1;
    byCategory[diag.category] += 1;
  }

  const parseErrors = workflows.reduce((sum, wf) => sum + wf.parseErrors.length, 0);

  return {
    total: diagnostics.length,
    bySeverity,
    byCategory,
    parseErrors,
    suppressedCount,
  };
}

/**
 * Execute all enabled `CB001`–`CB015` static rules against parsed workflows,
 * applying configuration overrides, inline `# ci-burn-ignore` directives,
 * summary aggregation, and health-score computation.
 */
export function runStaticRules(
  workflows: ParsedWorkflow[],
  config: CiBurnConfig = DEFAULT_CONFIG,
  targetPath?: string,
): StaticReport {
  const rawDiagnostics: Diagnostic[] = [];

  for (const workflow of workflows) {
    // Skip rule execution on completely unreadable or structurally broken files
    if (
      workflow.parseErrors.length > 0 &&
      workflow.jobs.length === 0 &&
      Object.keys(workflow.on).length === 0
    ) {
      continue;
    }

    for (const rule of ALL_RULES) {
      if (!isRuleEnabled(rule.id, config)) {
        continue;
      }

      const effectiveSeverity = getEffectiveRuleSeverity(rule, config);
      if (effectiveSeverity === 'off') {
        continue;
      }

      const findings = rule.check(workflow, config);
      for (const finding of findings) {
        rawDiagnostics.push(
          finding.severity === effectiveSeverity
            ? finding
            : { ...finding, severity: effectiveSeverity },
        );
      }
    }
  }

  const { diagnostics: filtered, suppressedCount } = filterDiagnostics(
    rawDiagnostics,
    workflows,
    config,
  );

  const diagnostics = [...filtered].sort(compareDiagnostics);
  const filesScanned = workflows.length;
  const summary = buildStaticSummary(diagnostics, workflows, suppressedCount);
  const healthScore = computeHealthScore(diagnostics, filesScanned);

  return {
    targetPath: targetPath ?? (workflows.length === 1 ? workflows[0].relativePath : '.'),
    generatedAt: new Date().toISOString(),
    filesScanned,
    workflows,
    diagnostics,
    summary,
    healthScore,
  };
}

function isInsideBaseDir(baseDir: string, targetPath: string): boolean {
  const rel = path.relative(baseDir, targetPath);
  return (
    rel.length > 0 &&
    rel !== '..' &&
    !rel.startsWith(`..${path.sep}`) &&
    !rel.startsWith('../') &&
    !path.isAbsolute(rel)
  );
}

async function resolveRootDirForTarget(targetPath: string): Promise<string> {
  const resolvedTarget = path.resolve(targetPath);
  const info = await stat(resolvedTarget);
  const cwd = process.cwd();

  if (info.isDirectory()) {
    if (isInsideBaseDir(cwd, resolvedTarget)) {
      return cwd;
    }
    const posixDir = resolvedTarget.replace(/\\/g, '/').replace(/\/+$/, '');
    if (posixDir.endsWith('/.github/workflows')) {
      return path.resolve(resolvedTarget, '..', '..');
    }
    return resolvedTarget;
  }

  // For a single file target, keep clean relative display path from cwd when inside cwd,
  // preserve `.github/workflows/<file>` when pointing at an external workflow file,
  // and otherwise use its parent directory so SARIF URIs never contain leading `../`.
  if (isInsideBaseDir(cwd, resolvedTarget)) {
    return cwd;
  }
  const parentDir = path.dirname(resolvedTarget);
  const posixParent = parentDir.replace(/\\/g, '/').replace(/\/+$/, '');
  if (posixParent.endsWith('/.github/workflows')) {
    return path.resolve(parentDir, '..', '..');
  }
  return parentDir;
}

/**
 * Discover, parse, and analyze all GitHub Actions workflow files under `targetPath`
 * (a repository root, `.github/workflows` directory, or single YAML file).
 */
export async function analyzeTarget(
  targetPath: string,
  config?: CiBurnConfig,
): Promise<StaticReport> {
  const resolvedConfig = config ?? (await loadConfig(targetPath));
  const files = await discoverWorkflowFiles(targetPath, resolvedConfig.ignorePaths);
  const rootDir = files.length > 0 ? await resolveRootDirForTarget(targetPath) : path.resolve(targetPath);

  const workflows = await Promise.all(
    files.map((filePath) => parseWorkflowFile(filePath, rootDir)),
  );

  return runStaticRules(workflows, resolvedConfig, targetPath);
}
