/**
 * Core TypeScript contracts for ci-burn (v1.0.0).
 *
 * Covers:
 * - Parsed GitHub Actions workflow AST with 1-based source locations
 * - Static rule engine contracts (CB001–CB015) and diagnostics
 * - Configuration & ignore-directive schemas
 * - Live 60-second round-up tax profiler models
 * - Static analysis report schema
 */

/** Canonical list of built-in static analysis rule IDs. */
export const ALL_RULE_IDS = [
  'CB001',
  'CB002',
  'CB003',
  'CB004',
  'CB005',
  'CB006',
  'CB007',
  'CB008',
  'CB009',
  'CB010',
  'CB011',
  'CB012',
  'CB013',
  'CB014',
  'CB015',
] as const;

/** Built-in ci-burn rule identifier. */
export type RuleId = (typeof ALL_RULE_IDS)[number];

/** Diagnostic severity levels. */
export type Severity = 'error' | 'warning' | 'info';

/** Logical waste category for a rule or diagnostic. */
export type RuleCategory = 'billing' | 'speed' | 'storage' | 'reliability';

/** Per-rule severity override, including disabling a rule completely. */
export type RuleSeveritySetting = Severity | 'off';

/** Threshold controlling non-zero CLI exit codes. */
export type FailOnLevel = Severity | 'none';

/**
 * 1-based source position within a workflow YAML file.
 */
export interface SourceLocation {
  /** 1-based starting line number */
  line: number;
  /** 1-based starting column number */
  column: number;
  /** 1-based ending line number (inclusive) */
  endLine: number;
  /** Optional 1-based ending column number */
  endColumn?: number;
}

/**
 * Parsed inline comment directive (`# ci-burn-ignore ...` or `# ci-burn-ignore-file`).
 */
export interface IgnoreDirective {
  /** Whether the directive applies to the whole file, the same line, or the next code line */
  scope: 'file' | 'line' | 'next-line';
  /** 1-based line number where the comment appeared */
  line: number;
  /** 1-based target line suppressed (omitted for `file` scope) */
  targetLine?: number;
  /** Suppressed rule IDs, or `'all'` to suppress every rule */
  rules: RuleId[] | 'all';
  /** Optional justification comment supplied after `--` */
  reason?: string;
}

/**
 * Structured YAML syntax or top-level structural parse error.
 */
export interface WorkflowParseError {
  message: string;
  /** 1-based line number */
  line: number;
  /** 1-based column number */
  column: number;
  code?: string;
}

/**
 * A single cron entry inside `on.schedule`.
 */
export interface ParsedCronSchedule {
  expression: string;
  loc: SourceLocation;
}

/**
 * Parsed workflow trigger under `on:`.
 */
export interface ParsedTrigger {
  /** Trigger event name (e.g. `push`, `pull_request`, `schedule`, `workflow_dispatch`) */
  name: string;
  loc: SourceLocation;
  branches?: string[];
  branchesIgnore?: string[];
  paths?: string[];
  pathsIgnore?: string[];
  tags?: string[];
  tagsIgnore?: string[];
  types?: string[];
  /** Populated when `name === 'schedule'` */
  crons?: ParsedCronSchedule[];
  /** Raw parsed JS value for this trigger */
  raw: unknown;
}

/**
 * Parsed workflow-level or job-level `concurrency:` configuration.
 */
export interface ParsedConcurrency {
  group?: string;
  cancelInProgress?: boolean | string;
  loc: SourceLocation;
  raw: unknown;
}

/**
 * Parsed `strategy.matrix` configuration.
 */
export interface ParsedMatrix {
  /** Matrix axis keys (excluding `include` and `exclude`) mapped to their values */
  dimensions: Record<string, unknown[]>;
  /** True when the matrix or any axis value uses a `${{ ... }}` expression */
  isDynamic: boolean;
  include?: Record<string, unknown>[];
  exclude?: Record<string, unknown>[];
  /** Estimated total job combinations expanded by this matrix */
  estimatedCombinations: number;
  loc: SourceLocation;
  raw: unknown;
}

/**
 * Parsed `jobs.<id>.strategy` configuration.
 */
export interface ParsedStrategy {
  matrix?: ParsedMatrix;
  failFast?: boolean | string;
  maxParallel?: number | string;
  loc: SourceLocation;
}

/**
 * Parsed step inside `jobs.<id>.steps[]`.
 */
export interface ParsedStep {
  /** 0-based index within the parent job's `steps` array */
  index: number;
  id?: string;
  name?: string;
  uses?: string;
  usesLoc?: SourceLocation;
  run?: string;
  runLoc?: SourceLocation;
  shell?: string;
  workingDirectory?: string;
  if?: string;
  with: Record<string, unknown>;
  /** Exact 1-based source locations for each key inside `with:` */
  withLocs: Record<string, SourceLocation>;
  env: Record<string, string>;
  continueOnError?: boolean | string;
  timeoutMinutes?: number | string;
  loc: SourceLocation;
  raw: Record<string, unknown>;
}

/**
 * Parsed job inside `jobs.<id>`.
 */
export interface ParsedJob {
  /** Job key under `jobs:` */
  id: string;
  name?: string;
  /** Normalized runner labels (flattened strings; empty for reusable workflow calls) */
  runsOn: string[];
  /** Raw parsed value of `runs-on` (string, array, or object with `group`/`labels`) */
  runsOnRaw?: unknown;
  runsOnLoc?: SourceLocation;
  /** Reusable workflow reference (`jobs.<id>.uses`) */
  uses?: string;
  /** Normalized dependency job IDs from `needs:` */
  needs: string[];
  if?: string;
  timeoutMinutes?: number | string;
  timeoutMinutesLoc?: SourceLocation;
  concurrency?: ParsedConcurrency;
  strategy?: ParsedStrategy;
  container?: unknown;
  services?: Record<string, unknown>;
  environment?: unknown;
  permissions?: unknown;
  env: Record<string, string>;
  steps: ParsedStep[];
  stepsLoc?: SourceLocation;
  loc: SourceLocation;
  raw: Record<string, unknown>;
}

/**
 * Complete parsed representation of a single GitHub Actions workflow YAML file.
 */
export interface ParsedWorkflow {
  /** Display path used in diagnostics (same as `relativePath`, e.g. `.github/workflows/ci.yml`) */
  file: string;
  /** Absolute normalized file path */
  filePath: string;
  /** POSIX-style relative display path (e.g. `.github/workflows/ci.yml`) */
  relativePath: string;
  /** Root 1-based source location spanning the workflow document */
  loc: SourceLocation;
  /** Workflow `name` field, if declared */
  name?: string;
  /** Trigger map keyed by event name */
  on: Record<string, ParsedTrigger>;
  /** Source location of the `on:` section */
  onLoc?: SourceLocation;
  /** Raw parsed JS value of `on:` */
  onRaw?: unknown;
  concurrency?: ParsedConcurrency;
  permissions?: unknown;
  env: Record<string, string>;
  defaults?: Record<string, unknown>;
  /** Jobs in source declaration order */
  jobs: ParsedJob[];
  /** Jobs indexed by job ID */
  jobsById: Record<string, ParsedJob>;
  /** Source location of the `jobs:` section */
  jobsLoc?: SourceLocation;
  /** Exact raw YAML text read from disk or input */
  rawText: string;
  /** Total lines in `rawText` */
  lineCount: number;
  /** Inline `# ci-burn-ignore` and `# ci-burn-ignore-file` directives */
  ignores: IgnoreDirective[];
  /** Non-fatal YAML syntax or structural parse errors */
  parseErrors: WorkflowParseError[];
}

/**
 * Single static analysis finding emitted by a rule.
 */
export interface Diagnostic {
  ruleId: RuleId;
  severity: Severity;
  category: RuleCategory;
  /** Relative display path of the workflow file */
  file: string;
  /** 1-based line number */
  line: number;
  /** 1-based column number */
  column: number;
  /** Optional 1-based ending line number */
  endLine?: number;
  /** Job ID when finding targets a job or step */
  jobId?: string;
  /** Short, actionable headline describing the issue */
  message: string;
  /** Explanation of why this wastes runner minutes, storage, or reliability */
  why: string;
  /** Optional copy-paste YAML fix snippet */
  fixYaml?: string;
  /** Optional human-readable estimated savings (e.g. `~40% fewer redundant runs`) */
  estimatedSavings?: string;
  /** Optional rule documentation URL */
  docsUrl?: string;
}

/**
 * Static analysis rule contract implemented by each `CB001`–`CB015` module.
 */
export interface Rule {
  id: RuleId;
  title: string;
  category: RuleCategory;
  defaultSeverity: Severity;
  description: string;
  check(workflow: ParsedWorkflow, config: CiBurnConfig): Diagnostic[];
}

/**
 * Resolved runtime configuration for ci-burn.
 */
export interface CiBurnConfig {
  /** Rule IDs explicitly disabled */
  disabledRules: RuleId[];
  /** Per-rule severity overrides (`'error' | 'warning' | 'info' | 'off'`) */
  rules: Partial<Record<RuleId, RuleSeveritySetting>>;
  /** Glob or path patterns excluded from workflow discovery */
  ignorePaths: string[];
  /** Custom per-minute USD runner rates keyed by runner label (case-insensitive) */
  customRunnerRates: Record<string, number>;
  /** Minimum severity that triggers a non-zero exit status */
  failOn: FailOnLevel;
  /** Assumed monthly workflow executions for static cost estimation heuristics */
  monthlyRunEstimate: number;
  /** Absolute path to the loaded config file, if one was found */
  configPath?: string;
}

/**
 * Partial user configuration accepted in `.ciburnrc.json` or `ci-burn.config.json`.
 */
export type CiBurnUserConfig = Partial<Omit<CiBurnConfig, 'configPath'>>;

/**
 * Detailed runner classification and 2026 per-minute rate metadata.
 */
export interface RunnerPricingInfo {
  /** Verified USD per-minute billing rate */
  ratePerMinuteUsd: number;
  /** Canonical table key or fallback label matched */
  matchedKey: string;
  /** Detected operating system family */
  os: 'linux' | 'windows' | 'macos' | 'self-hosted' | 'unknown';
  /** True for GitHub larger runners (4-core+, macOS L/XL, GPU) */
  isLargerRunner: boolean;
  /** True when `self-hosted` runner label is used */
  isSelfHosted: boolean;
  /** True when `runs-on` contains an unresolved `${{ ... }}` expression */
  isDynamic: boolean;
}

/**
 * Options for live GitHub Actions billing and 60-second round-up tax profiling (`--live`).
 */
export interface LiveOptions {
  /** Target repository in `owner/repo` format */
  repo: string;
  /** GitHub personal access token or `GITHUB_TOKEN` with `actions:read` scope */
  token?: string;
  /** Lookback window in days (default: 30) */
  days?: number;
  /** Maximum workflow runs to fetch and inspect */
  limit?: number;
  /** Optional workflow name or filename filter */
  workflow?: string;
  /** Custom runner USD/min rate overrides */
  customRunnerRates?: Record<string, number>;
  /** Optional GitHub REST API base URL override (default: `https://api.github.com`) */
  apiBaseUrl?: string;
}

/**
 * Single completed job execution sampled from the GitHub Actions REST API.
 */
export interface LiveJobSample {
  runId: number;
  jobId: number;
  workflowId: number;
  workflowName: string;
  workflowPath?: string;
  jobName: string;
  runnerLabel: string;
  ratePerMinuteUsd: number;
  conclusion: string | null;
  status: string;
  runAttempt: number;
  event: string;
  startedAt: string;
  completedAt: string;
  /** Exact wall-clock execution seconds (`completedAt - startedAt`) */
  actualSeconds: number;
  /** GitHub billed minutes after per-job 60-second ceiling round-up */
  billedMinutes: number;
  /** Seconds billed due solely to GitHub's 60-second ceiling round-up */
  roundUpTaxSeconds: number;
  /** `roundUpTaxSeconds / 60` */
  roundUpTaxMinutes: number;
  /** `billedMinutes * ratePerMinuteUsd` */
  billedCostUsd: number;
  /** `roundUpTaxMinutes * ratePerMinuteUsd` */
  roundUpTaxCostUsd: number;
  /** True when cancelled because a newer run arrived on the same branch/PR */
  isSuperseded: boolean;
  /** True when `runAttempt > 1` */
  isRerun: boolean;
  htmlUrl?: string;
}

/**
 * Aggregated live billing and waste metrics for a single workflow.
 */
export interface LiveWorkflowSummary {
  workflowId: number;
  workflowName: string;
  workflowPath?: string;
  runCount: number;
  jobCount: number;
  totalActualSeconds: number;
  totalBilledMinutes: number;
  roundUpTaxMinutes: number;
  roundUpTaxPercent: number;
  supersededBurnMinutes: number;
  rerunBurnMinutes: number;
  totalCostUsd: number;
  wasteCostUsd: number;
  estimatedMonthlyCostUsd: number;
  estimatedMonthlyWasteUsd: number;
  avgJobActualSeconds: number;
  subMinuteJobCount: number;
}

/**
 * Highlighted high-waste job pattern surfaced in `LiveReport.topOffenders`.
 */
export interface LiveOffender {
  workflowName: string;
  jobName: string;
  runnerLabel: string;
  executions: number;
  avgActualSeconds: number;
  totalBilledMinutes: number;
  roundUpTaxMinutes: number;
  roundUpTaxPercent: number;
  estimatedMonthlyCostUsd: number;
  estimatedMonthlyWasteUsd: number;
  reason: string;
}

/**
 * Full live profiling report produced by `--live` mode.
 */
export interface LiveReport {
  repo: string;
  daysAnalyzed: number;
  runsAnalyzed: number;
  jobsAnalyzed: number;
  generatedAt: string;
  totalActualSeconds: number;
  totalBilledMinutes: number;
  roundUpTaxMinutes: number;
  roundUpTaxPercent: number;
  supersededBurnMinutes: number;
  rerunBurnMinutes: number;
  totalCostUsd: number;
  totalWasteCostUsd: number;
  estimatedMonthlyCostUsd: number;
  estimatedMonthlyWasteUsd: number;
  workflows: LiveWorkflowSummary[];
  topOffenders: LiveOffender[];
  samples?: LiveJobSample[];
}

/**
 * Severity and category totals for a static analysis run.
 */
export interface StaticSummary {
  total: number;
  bySeverity: Record<Severity, number>;
  byCategory: Record<RuleCategory, number>;
  parseErrors: number;
  suppressedCount: number;
}

/**
 * Complete static analysis report across one or more workflow files.
 */
export interface StaticReport {
  targetPath: string;
  generatedAt: string;
  filesScanned: number;
  workflows: ParsedWorkflow[];
  diagnostics: Diagnostic[];
  summary: StaticSummary;
  /** Composite CI efficiency score from 0 (worst) to 100 (clean) */
  healthScore: number;
}
