/**
 * Configuration loader, defaults, and diagnostic filtering for ci-burn.
 *
 * Automatically discovers `.ciburnrc.json` or `ci-burn.config.json` from the
 * target repository root, merges with defaults, and applies rule disables,
 * severity overrides, path ignores, and inline `# ci-burn-ignore` directives.
 */

import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { ALL_RULE_IDS } from './types.js';
import type {
  CiBurnConfig,
  CiBurnUserConfig,
  Diagnostic,
  FailOnLevel,
  IgnoreDirective,
  ParsedWorkflow,
  Rule,
  RuleId,
  RuleSeveritySetting,
  Severity,
} from './types.js';

/** Supported configuration filenames checked in priority order. */
export const CONFIG_FILE_NAMES = ['.ciburnrc.json', 'ci-burn.config.json'] as const;

const VALID_RULE_IDS = new Set<string>(ALL_RULE_IDS);
const VALID_SEVERITIES = new Set<string>(['error', 'warning', 'info']);
const VALID_FAIL_ON = new Set<string>(['error', 'warning', 'info', 'none']);

const SEVERITY_RANK: Readonly<Record<Severity, number>> = {
  error: 3,
  warning: 2,
  info: 1,
};

/** Default configuration applied when no config file or override is supplied. */
export const DEFAULT_CONFIG: Readonly<CiBurnConfig> = Object.freeze({
  disabledRules: [],
  rules: {},
  ignorePaths: [],
  customRunnerRates: {},
  failOn: 'error',
  monthlyRunEstimate: 100,
});

function toPosixPath(p: string): string {
  return p.replace(/\\/g, '/');
}

function normalizeRuleId(value: string): RuleId | undefined {
  const upper = value.trim().toUpperCase();
  return VALID_RULE_IDS.has(upper) ? (upper as RuleId) : undefined;
}

function sanitizeUserConfig(raw: unknown): CiBurnUserConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('ci-burn configuration must be a JSON object');
  }

  const obj = raw as Record<string, unknown>;
  const clean: CiBurnUserConfig = {};

  if (Array.isArray(obj['disabledRules'])) {
    const disabled: RuleId[] = [];
    for (const item of obj['disabledRules']) {
      if (typeof item !== 'string') continue;
      const id = normalizeRuleId(item);
      if (id && !disabled.includes(id)) {
        disabled.push(id);
      }
    }
    clean.disabledRules = disabled;
  }

  if (obj['rules'] && typeof obj['rules'] === 'object' && !Array.isArray(obj['rules'])) {
    const rules: Partial<Record<RuleId, RuleSeveritySetting>> = {};
    for (const [key, val] of Object.entries(obj['rules'] as Record<string, unknown>)) {
      const id = normalizeRuleId(key);
      if (!id || typeof val !== 'string') continue;
      const lower = val.trim().toLowerCase();
      if (lower === 'off' || VALID_SEVERITIES.has(lower)) {
        rules[id] = lower as RuleSeveritySetting;
      }
    }
    clean.rules = rules;
  }

  if (Array.isArray(obj['ignorePaths'])) {
    clean.ignorePaths = obj['ignorePaths']
      .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
      .map((p) => p.trim());
  }

  if (
    obj['customRunnerRates'] &&
    typeof obj['customRunnerRates'] === 'object' &&
    !Array.isArray(obj['customRunnerRates'])
  ) {
    const rates: Record<string, number> = {};
    for (const [key, val] of Object.entries(obj['customRunnerRates'] as Record<string, unknown>)) {
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        rates[key.trim()] = val;
      }
    }
    clean.customRunnerRates = rates;
  }

  if (typeof obj['failOn'] === 'string') {
    const lower = obj['failOn'].trim().toLowerCase();
    if (VALID_FAIL_ON.has(lower)) {
      clean.failOn = lower as FailOnLevel;
    }
  }

  if (
    typeof obj['monthlyRunEstimate'] === 'number' &&
    Number.isFinite(obj['monthlyRunEstimate']) &&
    obj['monthlyRunEstimate'] > 0
  ) {
    clean.monthlyRunEstimate = obj['monthlyRunEstimate'];
  }

  return clean;
}

/**
 * Immutably merge a base `CiBurnConfig` with a partial override.
 */
export function mergeConfig(
  base: CiBurnConfig,
  override: CiBurnUserConfig,
  configPath?: string,
): CiBurnConfig {
  const disabledSet = new Set<RuleId>(base.disabledRules);
  if (override.disabledRules) {
    for (const id of override.disabledRules) {
      disabledSet.add(id);
    }
  }

  return {
    disabledRules: Array.from(disabledSet),
    rules: {
      ...base.rules,
      ...(override.rules ?? {}),
    },
    ignorePaths: override.ignorePaths
      ? Array.from(new Set([...base.ignorePaths, ...override.ignorePaths]))
      : [...base.ignorePaths],
    customRunnerRates: {
      ...base.customRunnerRates,
      ...(override.customRunnerRates ?? {}),
    },
    failOn: override.failOn ?? base.failOn,
    monthlyRunEstimate: override.monthlyRunEstimate ?? base.monthlyRunEstimate,
    configPath: configPath ?? base.configPath,
  };
}

async function readConfigFile(filePath: string): Promise<CiBurnUserConfig> {
  const rawText = await readFile(filePath, 'utf8');
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON in config file ${filePath}: ${msg}`);
  }
  return sanitizeUserConfig(parsed);
}

async function findConfigInDirectories(searchDirs: string[]): Promise<string | undefined> {
  for (const dir of searchDirs) {
    for (const fileName of CONFIG_FILE_NAMES) {
      const candidate = path.join(dir, fileName);
      try {
        const info = await stat(candidate);
        if (info.isFile()) {
          return candidate;
        }
      } catch {
        // File does not exist; continue searching
      }
    }
  }
  return undefined;
}

/**
 * Load optional `.ciburnrc.json` / `ci-burn.config.json` from `targetPath`
 * (or from an explicit config file path) and merge with `DEFAULT_CONFIG`.
 */
export async function loadConfig(
  targetPath: string,
  explicitConfigPath?: string,
): Promise<CiBurnConfig> {
  const base: CiBurnConfig = {
    disabledRules: [],
    rules: {},
    ignorePaths: [],
    customRunnerRates: {},
    failOn: DEFAULT_CONFIG.failOn,
    monthlyRunEstimate: DEFAULT_CONFIG.monthlyRunEstimate,
  };

  if (explicitConfigPath) {
    const absConfig = path.resolve(explicitConfigPath);
    const userCfg = await readConfigFile(absConfig);
    return mergeConfig(base, userCfg, absConfig);
  }

  const resolvedTarget = path.resolve(targetPath);
  let startDir = resolvedTarget;

  try {
    const info = await stat(resolvedTarget);
    if (info.isFile()) {
      startDir = path.dirname(resolvedTarget);
    }
  } catch {
    startDir = path.dirname(resolvedTarget);
  }

  // Search target dir; if inside `.github/workflows`, also check repo root two levels up.
  const searchDirs = [startDir];
  const normalizedStart = toPosixPath(startDir);
  if (normalizedStart.endsWith('/.github/workflows')) {
    searchDirs.push(path.resolve(startDir, '..', '..'));
  } else if (normalizedStart.endsWith('/.github')) {
    searchDirs.push(path.resolve(startDir, '..'));
  }

  const foundPath = await findConfigInDirectories(searchDirs);
  if (!foundPath) {
    return base;
  }

  const userCfg = await readConfigFile(foundPath);
  return mergeConfig(base, userCfg, foundPath);
}

/**
 * Determine whether a rule is enabled under the resolved configuration.
 */
export function isRuleEnabled(ruleId: RuleId, config: CiBurnConfig): boolean {
  if (config.disabledRules.includes(ruleId)) {
    return false;
  }
  if (config.rules[ruleId] === 'off') {
    return false;
  }
  return true;
}

/**
 * Return the effective severity for a rule after applying config disables & overrides.
 */
export function getEffectiveRuleSeverity(
  rule: Pick<Rule, 'id' | 'defaultSeverity'>,
  config: CiBurnConfig,
): RuleSeveritySetting {
  if (!isRuleEnabled(rule.id, config)) {
    return 'off';
  }
  const override = config.rules[rule.id];
  if (override && override !== 'off') {
    return override;
  }
  return rule.defaultSeverity;
}

function directiveMatchesRule(directive: IgnoreDirective, ruleId: RuleId): boolean {
  if (directive.rules === 'all') {
    return true;
  }
  return directive.rules.includes(ruleId);
}

function isSuppressedByWorkflowDirectives(
  diagnostic: Diagnostic,
  workflow: ParsedWorkflow | undefined,
): boolean {
  if (!workflow || workflow.ignores.length === 0) {
    return false;
  }

  for (const directive of workflow.ignores) {
    if (!directiveMatchesRule(directive, diagnostic.ruleId)) {
      continue;
    }
    if (directive.scope === 'file') {
      return true;
    }
    if (directive.targetLine === diagnostic.line) {
      return true;
    }
  }

  return false;
}

/**
 * Apply config disables, severity overrides, and inline `# ci-burn-ignore` directives
 * to a list of raw diagnostics.
 */
export function filterDiagnostics(
  diagnostics: Diagnostic[],
  workflows: ParsedWorkflow[],
  config: CiBurnConfig,
): { diagnostics: Diagnostic[]; suppressedCount: number } {
  const workflowByFile = new Map<string, ParsedWorkflow>();
  for (const wf of workflows) {
    workflowByFile.set(toPosixPath(wf.file), wf);
    workflowByFile.set(toPosixPath(wf.relativePath), wf);
    workflowByFile.set(toPosixPath(wf.filePath), wf);
  }

  const kept: Diagnostic[] = [];
  let suppressedCount = 0;

  for (const diag of diagnostics) {
    // 1. Config-level rule disable
    if (!isRuleEnabled(diag.ruleId, config)) {
      suppressedCount += 1;
      continue;
    }

    // 2. Inline comment ignore directives
    const wf = workflowByFile.get(toPosixPath(diag.file));
    if (isSuppressedByWorkflowDirectives(diag, wf)) {
      suppressedCount += 1;
      continue;
    }

    // 3. Config-level severity override
    const override = config.rules[diag.ruleId];
    const effectiveSeverity: Severity =
      override && override !== 'off' ? override : diag.severity;

    kept.push(
      effectiveSeverity === diag.severity
        ? diag
        : { ...diag, severity: effectiveSeverity },
    );
  }

  return { diagnostics: kept, suppressedCount };
}

/**
 * Check whether any diagnostic meets or exceeds the configured `failOn` threshold.
 */
export function shouldFail(diagnostics: Diagnostic[], failOn: FailOnLevel): boolean {
  if (failOn === 'none') {
    return false;
  }
  const threshold = SEVERITY_RANK[failOn];
  return diagnostics.some((diag) => SEVERITY_RANK[diag.severity] >= threshold);
}

/**
 * Compute a 0–100 CI efficiency health score from static diagnostics.
 */
export function computeHealthScore(
  diagnostics: Diagnostic[],
  filesScanned: number,
): number {
  if (filesScanned <= 0 || diagnostics.length === 0) {
    return 100;
  }

  let penalty = 0;
  for (const diag of diagnostics) {
    switch (diag.severity) {
      case 'error':
        penalty += 15;
        break;
      case 'warning':
        penalty += 6;
        break;
      case 'info':
        penalty += 2;
        break;
    }
  }

  // Normalize slightly for larger repos so a 10-workflow repo with 1 warning per file isn't penalized as harshly as a single file with 10 warnings.
  const normalizationFactor = Math.max(1, Math.sqrt(filesScanned));
  const normalizedPenalty = penalty / normalizationFactor;
  return Math.max(0, Math.min(100, Math.round(100 - normalizedPenalty)));
}
