/**
 * Public programmatic API for ci-burn (v1.0.1).
 *
 * GitHub Actions cost, 60-second round-up tax, and CI workflow waste profiler.
 */

// Core types & constants
export { ALL_RULE_IDS } from './types.js';
export type {
  RuleId,
  Severity,
  RuleCategory,
  RuleSeveritySetting,
  FailOnLevel,
  SourceLocation,
  IgnoreDirective,
  WorkflowParseError,
  ParsedCronSchedule,
  ParsedTrigger,
  ParsedConcurrency,
  ParsedMatrix,
  ParsedStrategy,
  ParsedStep,
  ParsedJob,
  ParsedWorkflow,
  Diagnostic,
  Rule,
  CiBurnConfig,
  CiBurnUserConfig,
  RunnerPricingInfo,
  LiveOptions,
  LiveJobSample,
  LiveWorkflowSummary,
  LiveOffender,
  LiveReport,
  StaticSummary,
  StaticReport,
} from './types.js';

// Workflow parser & file discovery
export {
  parseWorkflowString,
  parseWorkflowFile,
  parseIgnoreDirectives,
  discoverWorkflowFiles,
} from './parser.js';

// Configuration & diagnostic filtering
export {
  CONFIG_FILE_NAMES,
  DEFAULT_CONFIG,
  loadConfig,
  mergeConfig,
  isRuleEnabled,
  getEffectiveRuleSeverity,
  filterDiagnostics,
  shouldFail,
  computeHealthScore,
} from './config.js';

// Verified 2026 GitHub Actions pricing & billing calculations
export {
  RUNNER_RATES_USD_PER_MIN,
  resolveRunnerRate,
  resolveRunnerDetails,
  calculateBilledMinutes,
  calculateRoundUpTaxSeconds,
  calculateRoundUpTaxMinutes,
  calculateJobCostUsd,
  formatUsd,
} from './pricing.js';

// Static analysis rules engine (CB001-CB015)
export {
  ALL_RULES,
  RULES_BY_ID,
  runStaticRules,
  analyzeTarget,
} from './rules/index.js';

// Live GitHub Actions billing & 60-second round-up tax profiler
export {
  runLiveProfile,
  detectGitHubRepo,
  resolveGitHubToken,
} from './live/index.js';

// Output reporters (Terminal, JSON, SARIF 2.1.0, Markdown)
export * from './reporters/index.js';

// Programmatic CLI runner & argument parser
export {
  runCli,
  parseCliArgs,
  formatHelpText,
  CliUsageError,
} from './cli.js';
export type {
  CliFormat,
  ParsedCliArgs,
  CliIO,
} from './cli.js';
