#!/usr/bin/env node

/**
 * Command-line interface for ci-burn (v1.0.1).
 *
 * Zero-dependency strict argument parser supporting static workflow analysis,
 * live GitHub Actions billing & 60-second round-up tax profiling (`--live`),
 * and Terminal / JSON / SARIF 2.1.0 / Markdown output formats.
 *
 * Exit codes:
 * - 0: Pass (or --help / --version / --rules)
 * - 1: Static diagnostics met or exceeded --fail-on threshold
 * - 2: CLI usage error or runtime error
 */

import { realpathSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, mergeConfig, shouldFail } from './config.js';
import { detectGitHubRepo, runLiveProfile } from './live/index.js';
import {
  CI_BURN_VERSION,
  formatCsvReport,
  formatJsonReport,
  formatMarkdownReport,
  formatRulesListTerminal,
  formatSarifReport,
  formatTerminalReport,
  shouldUseColor,
} from './reporters/index.js';
import { ALL_RULES, analyzeTarget } from './rules/index.js';
import { ALL_RULE_IDS } from './types.js';
import type {
  CiBurnConfig,
  FailOnLevel,
  LiveOptions,
  LiveReport,
  Rule,
  RuleId,
  StaticReport,
} from './types.js';

export type CliFormat = 'terminal' | 'json' | 'sarif' | 'markdown' | 'csv';

export interface ParsedCliArgs {
  targetPath: string;
  hasExplicitPath: boolean;
  format: CliFormat;
  outputPath?: string;
  live: boolean;
  repo?: string;
  days: number;
  limit: number;
  token?: string;
  workflow?: string;
  configPath?: string;
  failOn?: FailOnLevel;
  disabledRules: RuleId[];
  color?: boolean;
  showRules: boolean;
  showVersion: boolean;
  showHelp: boolean;
}

export interface CliIO {
  stdout?: (text: string) => void;
  stderr?: (text: string) => void;
  isTTY?: boolean;
  env?: NodeJS.ProcessEnv;
  cwd?: string;
  /** Optional dependency injections for fast deterministic testing */
  rules?: readonly Rule[];
  analyzeTarget?: (targetPath: string, config?: CiBurnConfig) => Promise<StaticReport>;
  runLiveProfile?: (options: LiveOptions) => Promise<LiveReport>;
  detectGitHubRepo?: (cwd?: string) => Promise<string | undefined>;
  loadConfig?: (targetPath: string, explicitConfigPath?: string) => Promise<CiBurnConfig>;
}

/**
 * Thrown when CLI arguments are invalid or contradictory.
 */
export class CliUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CliUsageError';
  }
}

const VALID_FORMATS = new Set<CliFormat>(['terminal', 'json', 'sarif', 'markdown', 'csv']);
const VALID_FAIL_ON = new Set<FailOnLevel>(['error', 'warning', 'info', 'none']);
const VALID_RULE_IDS = new Set<string>(ALL_RULE_IDS);

function parsePositiveInt(flagName: string, raw: string): number {
  if (!/^\d+$/.test(raw.trim())) {
    throw new CliUsageError(`Invalid value for ${flagName}: "${raw}" (expected a positive integer)`);
  }
  const value = Number.parseInt(raw.trim(), 10);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new CliUsageError(`Invalid value for ${flagName}: "${raw}" (expected a positive integer)`);
  }
  return value;
}

function parseDisableList(raw: string): RuleId[] {
  const tokens = raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (tokens.length === 0) {
    throw new CliUsageError('Option --disable requires one or more comma-separated rule IDs (e.g. CB001,CB002)');
  }

  const parsed: RuleId[] = [];
  for (const token of tokens) {
    const upper = token.toUpperCase();
    if (!VALID_RULE_IDS.has(upper)) {
      throw new CliUsageError(
        `Unknown rule ID "${token}" in --disable. Valid rule IDs: ${ALL_RULE_IDS.join(', ')}`,
      );
    }
    if (!parsed.includes(upper as RuleId)) {
      parsed.push(upper as RuleId);
    }
  }
  return parsed;
}

/**
 * Parse raw CLI arguments strictly (without mutating `process`).
 */
export function parseCliArgs(argv: readonly string[]): ParsedCliArgs {
  const result: ParsedCliArgs = {
    targetPath: '.',
    hasExplicitPath: false,
    format: 'terminal',
    live: false,
    days: 30,
    limit: 50,
    disabledRules: [],
    showRules: false,
    showVersion: false,
    showHelp: false,
  };

  let endOfOptions = false;

  const consumeValue = (flag: string, inlineVal: string | undefined, idx: number): { value: string; nextIdx: number } => {
    if (inlineVal !== undefined) {
      if (inlineVal.length === 0) {
        throw new CliUsageError(`Option ${flag} requires a value`);
      }
      return { value: inlineVal, nextIdx: idx };
    }
    const next = argv[idx + 1];
    if (next === undefined || (next.startsWith('-') && next !== '-')) {
      throw new CliUsageError(`Option ${flag} requires a value`);
    }
    return { value: next, nextIdx: idx + 1 };
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (!endOfOptions && arg === '--') {
      endOfOptions = true;
      continue;
    }

    if (endOfOptions || !arg.startsWith('-') || arg === '-') {
      if (result.hasExplicitPath) {
        throw new CliUsageError(
          `Unexpected extra positional argument "${arg}". Only one target path may be specified.`,
        );
      }
      result.targetPath = arg;
      result.hasExplicitPath = true;
      continue;
    }

    // Split --flag=value syntax if present
    let flag = arg;
    let inlineVal: string | undefined;
    if (arg.startsWith('--')) {
      const eqIdx = arg.indexOf('=');
      if (eqIdx !== -1) {
        flag = arg.slice(0, eqIdx);
        inlineVal = arg.slice(eqIdx + 1);
      }
    }

    const rejectInlineValue = (): void => {
      if (inlineVal !== undefined) {
        throw new CliUsageError(`Flag ${flag} does not accept a value`);
      }
    };

    switch (flag) {
      case '-h':
      case '--help':
        rejectInlineValue();
        result.showHelp = true;
        break;

      case '-v':
      case '-V':
      case '--version':
        rejectInlineValue();
        result.showVersion = true;
        break;

      case '--rules':
        rejectInlineValue();
        result.showRules = true;
        break;

      case '--live':
        rejectInlineValue();
        result.live = true;
        break;

      case '--no-color':
        rejectInlineValue();
        result.color = false;
        break;

      case '--color':
        rejectInlineValue();
        result.color = true;
        break;

      case '-f':
      case '--format': {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        const lower = value.toLowerCase() as CliFormat;
        if (!VALID_FORMATS.has(lower)) {
          throw new CliUsageError(
            `Invalid format "${value}". Supported formats: terminal, json, sarif, markdown, csv`,
          );
        }
        result.format = lower;
        break;
      }

      case '-o':
      case '--output': {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        result.outputPath = value;
        break;
      }

      case '--repo': {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        const trimmed = value.trim();
        if (!/^[^/\s]+\/[^/\s]+$/.test(trimmed)) {
          throw new CliUsageError(
            `Invalid --repo value "${value}". Expected "owner/repo" format.`,
          );
        }
        result.repo = trimmed;
        break;
      }

      case '--days': {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        result.days = parsePositiveInt('--days', value);
        break;
      }

      case '--limit': {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        result.limit = parsePositiveInt('--limit', value);
        break;
      }

      case '--token': {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        result.token = value;
        break;
      }

      case '--workflow': {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        result.workflow = value;
        break;
      }

      case '-c':
      case '--config': {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        result.configPath = value;
        break;
      }

      case '--fail-on': {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        const lower = value.toLowerCase() as FailOnLevel;
        if (!VALID_FAIL_ON.has(lower)) {
          throw new CliUsageError(
            `Invalid --fail-on value "${value}". Supported levels: error, warning, info, none`,
          );
        }
        result.failOn = lower;
        break;
      }

      case '--disable': {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        for (const id of parseDisableList(value)) {
          if (!result.disabledRules.includes(id)) {
            result.disabledRules.push(id);
          }
        }
        break;
      }

      default:
        throw new CliUsageError(`Unknown option "${arg}". Run "ci-burn --help" to see valid options.`);
    }
  }

  return result;
}

/**
 * Format CLI usage help text.
 */
export function formatHelpText(version = CI_BURN_VERSION): string {
  return [
    `ci-burn v${version} - GitHub Actions cost, 60-second round-up tax & CI waste profiler`,
    '',
    'Usage:',
    '  ci-burn [path] [options]',
    '',
    'Arguments:',
    '  path                     Workflow file, workflows directory, or repo root (default: ".")',
    '',
    'Options:',
    '  -f, --format <fmt>       Output format: terminal | json | sarif | markdown | csv (default: terminal)',
    '  -o, --output <file>      Write formatted report to a file instead of stdout',
    '  -c, --config <path>      Path to .ciburnrc.json or ci-burn.config.json',
    '      --fail-on <level>    Exit 1 when diagnostics meet level: error | warning | info | none (default: error)',
    '      --disable <ids>      Comma-separated rule IDs to disable (e.g. CB004,CB012)',
    '      --live               Profile live GitHub Actions billing & 60s round-up tax via API',
    '      --repo <owner/repo>  Target GitHub repository for --live (auto-detected from git remote)',
    '      --days <n>           Lookback window in days for --live (default: 30)',
    '      --limit <n>          Maximum workflow runs to sample for --live (default: 50)',
    '      --token <token>      GitHub token for --live (defaults to GITHUB_TOKEN / GH_TOKEN / gh auth)',
    '      --workflow <name>    Filter --live analysis to a single workflow name or filename',
    '      --no-color           Disable ANSI color output (also respects NO_COLOR env var)',
    '      --rules              List all built-in rules (CB001-CB015) and exit',
    '  -v, --version            Print version and exit',
    '  -h, --help               Show this help message and exit',
    '',
    'Examples:',
    '  ci-burn                                        # Scan .github/workflows in current repo',
    '  ci-burn .github/workflows/ci.yml --fail-on warning',
    '  ci-burn --format sarif --output ci-burn.sarif  # Export SARIF 2.1.0 for GitHub Code Scanning',
    '  ci-burn --format markdown --output report.md   # Generate sticky GitHub PR comment',
    '  ci-burn --live --days 30                       # Measure real 60s round-up tax via GitHub API',
    '  ci-burn . --live --repo acme/app               # Run static scan + live billing profile together',
    '',
    'Exit Codes:',
    '  0  Clean run (diagnostics below --fail-on threshold)',
    '  1  Diagnostics met or exceeded --fail-on threshold',
    '  2  Invalid CLI usage or runtime error',
  ].join('\n');
}

async function emitOutput(
  content: string,
  outputPath: string | undefined,
  cwd: string,
  stdout: (text: string) => void,
): Promise<void> {
  const withNewline = content.endsWith('\n') ? content : `${content}\n`;
  if (outputPath) {
    const resolvedOut = path.resolve(cwd, outputPath);
    await mkdir(path.dirname(resolvedOut), { recursive: true });
    await writeFile(resolvedOut, withNewline, 'utf8');
    return;
  }
  stdout(withNewline);
}

/**
 * Execute the ci-burn CLI programmatically and return a numeric exit code (`0`, `1`, or `2`).
 */
export async function runCli(argv: readonly string[], io: CliIO = {}): Promise<number> {
  const stdout = io.stdout ?? ((text: string) => { process.stdout.write(text); });
  const stderr = io.stderr ?? ((text: string) => { process.stderr.write(text); });
  const env = io.env ?? process.env;
  const cwd = io.cwd ?? process.cwd();
  const rules = io.rules ?? ALL_RULES;

  const loadConfigFn = io.loadConfig ?? loadConfig;
  const analyzeTargetFn = io.analyzeTarget ?? analyzeTarget;
  const runLiveProfileFn = io.runLiveProfile ?? runLiveProfile;
  const detectGitHubRepoFn = io.detectGitHubRepo ?? detectGitHubRepo;

  let args: ParsedCliArgs;
  try {
    args = parseCliArgs(argv);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    stderr(`Error: ${message}\n`);
    return 2;
  }

  if (args.showHelp) {
    stdout(`${formatHelpText(CI_BURN_VERSION)}\n`);
    return 0;
  }

  if (args.showVersion) {
    stdout(`ci-burn v${CI_BURN_VERSION}\n`);
    return 0;
  }

  const useColor = shouldUseColor(args.color, io.isTTY, env);

  if (args.showRules) {
    try {
      const rendered =
        args.format === 'json'
          ? JSON.stringify(
              {
                tool: 'ci-burn',
                version: CI_BURN_VERSION,
                rules: rules.map((r) => ({
                  id: r.id,
                  title: r.title,
                  category: r.category,
                  defaultSeverity: r.defaultSeverity,
                  description: r.description,
                })),
              },
              null,
              2,
            )
          : formatRulesListTerminal(rules, { color: useColor, version: CI_BURN_VERSION });

      await emitOutput(rendered, args.outputPath, cwd, stdout);
      return 0;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      stderr(`Error: ${message}\n`);
      return 2;
    }
  }

  const runStatic = !args.live || args.hasExplicitPath;
  const runLive = args.live;

  if (args.format === 'sarif' && !runStatic) {
    stderr(
      'Error: --format sarif requires static workflow analysis. Pass a workflow path alongside --live or omit --live.\n',
    );
    return 2;
  }

  try {
    const effectiveTarget =
      io.cwd && !path.isAbsolute(args.targetPath)
        ? path.resolve(io.cwd, args.targetPath)
        : args.targetPath;

    const configTarget = runStatic ? effectiveTarget : cwd;
    const resolvedConfigPath =
      args.configPath && io.cwd && !path.isAbsolute(args.configPath)
        ? path.resolve(io.cwd, args.configPath)
        : args.configPath;

    const baseConfig = await loadConfigFn(configTarget, resolvedConfigPath);
    const config = mergeConfig(baseConfig, {
      ...(args.disabledRules.length > 0 ? { disabledRules: args.disabledRules } : {}),
      ...(args.failOn ? { failOn: args.failOn } : {}),
    });

    let staticReport: StaticReport | undefined;
    let liveReport: LiveReport | undefined;

    if (runStatic) {
      staticReport = await analyzeTargetFn(effectiveTarget, config);
    }

    if (runLive) {
      const repo = args.repo ?? (await detectGitHubRepoFn(cwd));
      if (!repo) {
        stderr(
          'Error: Unable to detect GitHub repository for --live mode. Pass --repo <owner/repo> or run inside a git repository with a GitHub origin remote.\n',
        );
        return 2;
      }

      const liveOptions: LiveOptions = {
        repo,
        days: args.days,
        limit: args.limit,
        ...(args.token ? { token: args.token } : {}),
        ...(args.workflow ? { workflow: args.workflow } : {}),
        ...(Object.keys(config.customRunnerRates).length > 0
          ? { customRunnerRates: config.customRunnerRates }
          : {}),
      };

      liveReport = await runLiveProfileFn(liveOptions);
    }

    let rendered: string;
    switch (args.format) {
      case 'terminal':
        if (staticReport && liveReport) {
          rendered = formatTerminalReport(
            { static: staticReport, live: liveReport },
            { color: useColor, version: CI_BURN_VERSION },
          );
        } else if (staticReport) {
          rendered = formatTerminalReport(staticReport, {
            color: useColor,
            version: CI_BURN_VERSION,
          });
        } else if (liveReport) {
          rendered = formatTerminalReport(liveReport, {
            color: useColor,
            version: CI_BURN_VERSION,
          });
        } else {
          rendered = '';
        }
        break;

      case 'json':
        if (staticReport && liveReport) {
          rendered = formatJsonReport(
            { static: staticReport, live: liveReport },
            { version: CI_BURN_VERSION },
          );
        } else if (staticReport) {
          rendered = formatJsonReport(staticReport, { version: CI_BURN_VERSION });
        } else if (liveReport) {
          rendered = formatJsonReport(liveReport, { version: CI_BURN_VERSION });
        } else {
          rendered = '{}';
        }
        break;

      case 'csv':
        if (staticReport && liveReport) {
          rendered = formatCsvReport({ static: staticReport, live: liveReport });
        } else if (staticReport) {
          rendered = formatCsvReport(staticReport);
        } else if (liveReport) {
          rendered = formatCsvReport(liveReport);
        } else {
          rendered = '';
        }
        break;

      case 'sarif':
        rendered = formatSarifReport(staticReport!, {
          rules,
          version: CI_BURN_VERSION,
          baseDir: cwd,
        });
        break;

      case 'markdown':
        if (staticReport && liveReport) {
          rendered = formatMarkdownReport(
            { static: staticReport, live: liveReport },
            { version: CI_BURN_VERSION },
          );
        } else if (staticReport) {
          rendered = formatMarkdownReport(staticReport, { version: CI_BURN_VERSION });
        } else if (liveReport) {
          rendered = formatMarkdownReport(liveReport, { version: CI_BURN_VERSION });
        } else {
          rendered = '';
        }
        break;
    }

    await emitOutput(rendered, args.outputPath, cwd, stdout);

    if (staticReport && shouldFail(staticReport.diagnostics, config.failOn)) {
      return 1;
    }

    return 0;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    stderr(`Error: ${message}\n`);
    return 2;
  }
}

function isDirectExecution(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }

  const normalize = (p: string): string =>
    process.platform === 'win32' ? p.toLowerCase() : p;

  try {
    const entryReal = realpathSync(path.resolve(entry));
    const selfReal = realpathSync(fileURLToPath(import.meta.url));
    return normalize(entryReal) === normalize(selfReal);
  } catch {
    return normalize(path.resolve(entry)) === normalize(fileURLToPath(import.meta.url));
  }
}

if (isDirectExecution()) {
  void runCli(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
