/**
 * Verified 2026 GitHub Actions runner pricing and billing calculations.
 *
 * Pricing source: Official GitHub Actions billing documentation (2026 rate schedule,
 * effective after GitHub's hosted-runner price reductions):
 *
 * Standard GitHub-hosted runners (private repos beyond included allowance; free on public repos):
 * - Linux 1-core x64 (slim, `actions_linux_slim`):  $0.002 / min
 * - Linux 2-core x64 (`actions_linux`):             $0.006 / min
 * - Linux 2-core arm64 (`actions_linux_arm`):       $0.005 / min
 * - Windows 2-core x64 (`actions_windows`):         $0.010 / min
 * - Windows 2-core arm64 (`actions_windows_arm`):   $0.010 / min
 * - macOS 3-core/4-core M1/Intel (`actions_macos`): $0.062 / min
 *
 * Larger GitHub-hosted runners (billed on BOTH private and public repos):
 * - Linux x64:   4c $0.012 | 8c $0.022 | 16c $0.042 | 32c $0.082 | 64c $0.162 | 96c $0.252
 * - Linux arm64: 2c $0.005 | 4c $0.008 | 8c $0.014  | 16c $0.026 | 32c $0.050 | 64c $0.098
 * - Windows x64: 4c $0.022 | 8c $0.042 | 16c $0.082 | 32c $0.162 | 64c $0.322 | 96c $0.552
 * - Windows arm: 2c $0.008 | 4c $0.014 | 8c $0.026  | 16c $0.050 | 32c $0.098 | 64c $0.194
 * - macOS 12-core large (`macos_l`):                $0.077 / min
 * - macOS 5-core M2 Pro XL (`macos_xl`):            $0.102 / min
 * - Linux 4-core GPU:                               $0.052 / min
 * - Windows 4-core GPU:                             $0.102 / min
 * - Self-hosted runners:                            $0.000 / min (no GitHub platform charge)
 *
 * Billing rounding rule:
 * GitHub rounds the execution time of EACH individual job UP to the nearest whole minute.
 * A job running for 12 seconds is billed as 1 full minute (48 seconds of "round-up tax").
 * A job running for 61 seconds is billed as 2 full minutes (59 seconds of "round-up tax").
 */

import type { RunnerPricingInfo } from './types.js';

/**
 * Verified 2026 GitHub Actions per-minute USD rates indexed by lowercase runner label / SKU alias.
 */
export const RUNNER_RATES_USD_PER_MIN: Readonly<Record<string, number>> = Object.freeze({
  // Standard Linux x64 1-core (slim)
  'ubuntu-slim': 0.002,
  'linux-1-core': 0.002,

  // Standard Linux x64 2-core
  'ubuntu-latest': 0.006,
  'ubuntu-24.04': 0.006,
  'ubuntu-22.04': 0.006,
  'ubuntu-20.04': 0.006,
  'linux-2-core': 0.006,

  // Standard Linux arm64 2-core
  'ubuntu-latest-arm': 0.005,
  'ubuntu-24.04-arm': 0.005,
  'ubuntu-22.04-arm': 0.005,
  'linux-2-core-arm': 0.005,

  // Standard Windows x64 2-core
  'windows-latest': 0.010,
  'windows-2025': 0.010,
  'windows-2022': 0.010,
  'windows-2019': 0.010,
  'windows-2-core': 0.010,

  // Standard Windows arm64 2-core
  'windows-11-arm': 0.010,
  'windows-latest-arm': 0.010,

  // Standard macOS 3-core (M1) / 4-core (Intel)
  'macos-latest': 0.062,
  'macos-15': 0.062,
  'macos-15-intel': 0.062,
  'macos-14': 0.062,
  'macos-13': 0.062,
  'macos-13-intel': 0.062,
  'macos-12': 0.062,

  // Larger Linux x64 runners
  'linux-4-core': 0.012,
  'ubuntu-latest-4-cores': 0.012,
  'linux-8-core': 0.022,
  'ubuntu-latest-8-cores': 0.022,
  'linux-16-core': 0.042,
  'ubuntu-latest-16-cores': 0.042,
  'linux-32-core': 0.082,
  'ubuntu-latest-32-cores': 0.082,
  'linux-64-core': 0.162,
  'ubuntu-latest-64-cores': 0.162,
  'linux-96-core': 0.252,
  'ubuntu-latest-96-cores': 0.252,

  // Larger Linux arm64 runners
  'linux-4-core-arm': 0.008,
  'linux-8-core-arm': 0.014,
  'linux-16-core-arm': 0.026,
  'linux-32-core-arm': 0.050,
  'linux-64-core-arm': 0.098,

  // Larger Windows x64 runners
  'windows-4-core': 0.022,
  'windows-latest-4-cores': 0.022,
  'windows-8-core': 0.042,
  'windows-latest-8-cores': 0.042,
  'windows-16-core': 0.082,
  'windows-latest-16-cores': 0.082,
  'windows-32-core': 0.162,
  'windows-latest-32-cores': 0.162,
  'windows-64-core': 0.322,
  'windows-latest-64-cores': 0.322,
  'windows-96-core': 0.552,
  'windows-latest-96-cores': 0.552,

  // Larger Windows arm64 runners
  'windows-2-core-arm': 0.008,
  'windows-4-core-arm': 0.014,
  'windows-8-core-arm': 0.026,
  'windows-16-core-arm': 0.050,
  'windows-32-core-arm': 0.098,
  'windows-64-core-arm': 0.194,

  // Larger macOS runners (12-core L / 5-core M2 Pro XL)
  'macos-l': 0.077,
  'macos-latest-large': 0.077,
  'macos-15-large': 0.077,
  'macos-14-large': 0.077,
  'macos-13-large': 0.077,
  'macos-xl': 0.102,
  'macos-latest-xlarge': 0.102,
  'macos-15-xlarge': 0.102,
  'macos-14-xlarge': 0.102,
  'macos-13-xlarge': 0.102,

  // GPU larger runners
  'linux-4-core-gpu': 0.052,
  'ubuntu-gpu': 0.052,
  'windows-4-core-gpu': 0.102,
  'windows-gpu': 0.102,

  // Self-hosted runners (override via customRunnerRates to model cloud infra cost)
  'self-hosted': 0,
});

const DEFAULT_LINUX_RATE = 0.006;

const LINUX_X64_CORE_RATES: Readonly<Record<number, number>> = {
  1: 0.002,
  2: 0.006,
  4: 0.012,
  8: 0.022,
  16: 0.042,
  32: 0.082,
  64: 0.162,
  96: 0.252,
};

const LINUX_ARM_CORE_RATES: Readonly<Record<number, number>> = {
  2: 0.005,
  4: 0.008,
  8: 0.014,
  16: 0.026,
  32: 0.050,
  64: 0.098,
};

const WINDOWS_X64_CORE_RATES: Readonly<Record<number, number>> = {
  2: 0.010,
  4: 0.022,
  8: 0.042,
  16: 0.082,
  32: 0.162,
  64: 0.322,
  96: 0.552,
};

const WINDOWS_ARM_CORE_RATES: Readonly<Record<number, number>> = {
  2: 0.008,
  4: 0.014,
  8: 0.026,
  16: 0.050,
  32: 0.098,
  64: 0.194,
};

function normalizeLabels(runsOn: string | string[] | undefined): string[] {
  if (!runsOn) {
    return [];
  }
  const raw = Array.isArray(runsOn) ? runsOn : [runsOn];
  return raw
    .map((item) => String(item).trim())
    .filter((item) => item.length > 0);
}

function lookupCustomRate(
  labels: string[],
  customRates?: Record<string, number>,
): { key: string; rate: number } | undefined {
  if (!customRates) {
    return undefined;
  }
  const normalizedCustom = new Map<string, { key: string; rate: number }>();
  for (const [key, value] of Object.entries(customRates)) {
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
      normalizedCustom.set(key.trim().toLowerCase(), { key, rate: value });
    }
  }
  if (normalizedCustom.size === 0) {
    return undefined;
  }

  for (const label of labels) {
    const match = normalizedCustom.get(label.toLowerCase());
    if (match) {
      return match;
    }
  }

  const joined = labels.join(',').toLowerCase();
  return normalizedCustom.get(joined);
}

function inferOsFromLabel(lower: string): RunnerPricingInfo['os'] {
  if (lower.includes('self-hosted')) {
    return 'self-hosted';
  }
  if (lower.includes('macos') || lower.includes('osx')) {
    return 'macos';
  }
  if (lower.includes('windows') || lower.includes('win32')) {
    return 'windows';
  }
  if (lower.includes('ubuntu') || lower.includes('linux')) {
    return 'linux';
  }
  return 'unknown';
}

function extractCoreCount(lower: string): number | undefined {
  const match = lower.match(/(?:^|[-_])(1|2|4|8|16|32|64|96)[-_]?(?:cores?|vcpu)(?:$|[-_])/);
  if (!match) {
    return undefined;
  }
  return Number.parseInt(match[1], 10);
}

function isArmLabel(lower: string): boolean {
  return /(?:^|[-_])(arm64|arm)(?:$|[-_])/.test(lower);
}

function isGpuLabel(lower: string): boolean {
  return /(?:^|[-_])gpu(?:$|[-_])/.test(lower);
}

/**
 * Resolve full runner classification and 2026 per-minute USD rate metadata.
 */
export function resolveRunnerDetails(
  runsOn: string | string[] | undefined,
  customRates?: Record<string, number>,
): RunnerPricingInfo {
  const labels = normalizeLabels(runsOn);
  if (labels.length === 0) {
    return {
      ratePerMinuteUsd: DEFAULT_LINUX_RATE,
      matchedKey: 'default-linux',
      os: 'unknown',
      isLargerRunner: false,
      isSelfHosted: false,
      isDynamic: false,
    };
  }

  // 1. User-supplied custom rates always win (enables pricing self-hosted or custom larger runners).
  const customMatch = lookupCustomRate(labels, customRates);
  if (customMatch) {
    const lowerKey = customMatch.key.toLowerCase();
    const isSelfHosted = labels.some((l) => l.toLowerCase() === 'self-hosted');
    return {
      ratePerMinuteUsd: customMatch.rate,
      matchedKey: customMatch.key,
      os: isSelfHosted ? 'self-hosted' : inferOsFromLabel(lowerKey),
      isLargerRunner: false,
      isSelfHosted,
      isDynamic: labels.some((l) => l.includes('${{')),
    };
  }

  // 2. Self-hosted runners incur $0.00/min in GitHub platform fees.
  if (labels.some((l) => l.toLowerCase() === 'self-hosted')) {
    return {
      ratePerMinuteUsd: 0,
      matchedKey: 'self-hosted',
      os: 'self-hosted',
      isLargerRunner: false,
      isSelfHosted: true,
      isDynamic: false,
    };
  }

  // 3. Exact canonical table match on any label.
  for (const label of labels) {
    const lower = label.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(RUNNER_RATES_USD_PER_MIN, lower)) {
      const rate = RUNNER_RATES_USD_PER_MIN[lower];
      const os = inferOsFromLabel(lower);
      const cores = extractCoreCount(lower);
      const isLargerRunner =
        (cores !== undefined && cores >= 4) ||
        lower.endsWith('-large') ||
        lower.endsWith('-xlarge') ||
        lower === 'macos-l' ||
        lower === 'macos-xl' ||
        isGpuLabel(lower);
      return {
        ratePerMinuteUsd: rate,
        matchedKey: lower,
        os,
        isLargerRunner,
        isSelfHosted: false,
        isDynamic: false,
      };
    }
  }

  // 4. Heuristic pattern resolution for versioned / custom larger runner labels.
  const hasDynamic = labels.some((l) => l.includes('${{'));
  const combined = labels.join('-').toLowerCase();

  if (hasDynamic) {
    return {
      ratePerMinuteUsd: DEFAULT_LINUX_RATE,
      matchedKey: 'dynamic-default-linux',
      os: 'unknown',
      isLargerRunner: false,
      isSelfHosted: false,
      isDynamic: true,
    };
  }

  const isArm = isArmLabel(combined);
  const isGpu = isGpuLabel(combined);
  const cores = extractCoreCount(combined);

  // macOS detection
  if (combined.includes('macos')) {
    if (/(?:^|[-_])(xlarge|xl)(?:$|[-_])/.test(combined)) {
      return {
        ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN['macos-xl'],
        matchedKey: 'macos-xl',
        os: 'macos',
        isLargerRunner: true,
        isSelfHosted: false,
        isDynamic: false,
      };
    }
    if (/(?:^|[-_])(large|l)(?:$|[-_])/.test(combined) || cores === 12) {
      return {
        ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN['macos-l'],
        matchedKey: 'macos-l',
        os: 'macos',
        isLargerRunner: true,
        isSelfHosted: false,
        isDynamic: false,
      };
    }
    return {
      ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN['macos-latest'],
      matchedKey: 'macos-latest',
      os: 'macos',
      isLargerRunner: false,
      isSelfHosted: false,
      isDynamic: false,
    };
  }

  // Windows detection
  if (combined.includes('windows')) {
    if (isGpu) {
      return {
        ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN['windows-4-core-gpu'],
        matchedKey: 'windows-4-core-gpu',
        os: 'windows',
        isLargerRunner: true,
        isSelfHosted: false,
        isDynamic: false,
      };
    }
    if (cores !== undefined) {
      const rateTable = isArm ? WINDOWS_ARM_CORE_RATES : WINDOWS_X64_CORE_RATES;
      const matchedRate = rateTable[cores];
      if (matchedRate !== undefined) {
        return {
          ratePerMinuteUsd: matchedRate,
          matchedKey: `windows-${cores}-core${isArm ? '-arm' : ''}`,
          os: 'windows',
          isLargerRunner: cores >= 4,
          isSelfHosted: false,
          isDynamic: false,
        };
      }
    }
    return {
      ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN['windows-latest'],
      matchedKey: isArm ? 'windows-latest-arm' : 'windows-latest',
      os: 'windows',
      isLargerRunner: false,
      isSelfHosted: false,
      isDynamic: false,
    };
  }

  // Linux / Ubuntu detection
  if (combined.includes('ubuntu') || combined.includes('linux')) {
    if (isGpu) {
      return {
        ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN['linux-4-core-gpu'],
        matchedKey: 'linux-4-core-gpu',
        os: 'linux',
        isLargerRunner: true,
        isSelfHosted: false,
        isDynamic: false,
      };
    }
    if (/(?:^|[-_])slim(?:$|[-_])/.test(combined)) {
      return {
        ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN['ubuntu-slim'],
        matchedKey: 'ubuntu-slim',
        os: 'linux',
        isLargerRunner: false,
        isSelfHosted: false,
        isDynamic: false,
      };
    }
    if (cores !== undefined) {
      const rateTable = isArm ? LINUX_ARM_CORE_RATES : LINUX_X64_CORE_RATES;
      const matchedRate = rateTable[cores];
      if (matchedRate !== undefined) {
        return {
          ratePerMinuteUsd: matchedRate,
          matchedKey: `linux-${cores}-core${isArm ? '-arm' : ''}`,
          os: 'linux',
          isLargerRunner: cores >= 4,
          isSelfHosted: false,
          isDynamic: false,
        };
      }
    }
    if (isArm) {
      return {
        ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN['linux-2-core-arm'],
        matchedKey: 'linux-2-core-arm',
        os: 'linux',
        isLargerRunner: false,
        isSelfHosted: false,
        isDynamic: false,
      };
    }
    return {
      ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN['ubuntu-latest'],
      matchedKey: 'ubuntu-latest',
      os: 'linux',
      isLargerRunner: false,
      isSelfHosted: false,
      isDynamic: false,
    };
  }

  // Fallback for unrecognized runner labels
  return {
    ratePerMinuteUsd: DEFAULT_LINUX_RATE,
    matchedKey: 'default-linux',
    os: 'unknown',
    isLargerRunner: false,
    isSelfHosted: false,
    isDynamic: false,
  };
}

/**
 * Resolve the verified 2026 per-minute USD billing rate for a `runs-on` label or label array.
 *
 * Accepts standard labels (`ubuntu-latest`, `macos-14`, `windows-2022`), larger runner labels
 * (`ubuntu-24.04-8-cores`, `macos-15-xlarge`, `linux-4-core-gpu`), `self-hosted`, and optional
 * user-defined `customRates` overrides.
 */
export function resolveRunnerRate(
  runsOn: string | string[] | undefined,
  customRates?: Record<string, number>,
): number {
  return resolveRunnerDetails(runsOn, customRates).ratePerMinuteUsd;
}

/**
 * Compute GitHub Actions billed minutes for a single job execution.
 *
 * GitHub bills every job by rounding execution time UP to the nearest whole minute:
 * - `0` (or negative/non-finite) seconds -> `0` minutes
 * - Any positive duration (`> 0`) -> `Math.max(1, Math.ceil(durationSeconds / 60))`
 */
export function calculateBilledMinutes(durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return 0;
  }
  return Math.max(1, Math.ceil(durationSeconds / 60));
}

/**
 * Compute unexecuted "round-up tax" seconds billed due to GitHub's 60-second ceiling rule.
 *
 * Examples:
 * - `12s` actual -> billed `60s` -> `48s` round-up tax
 * - `60s` actual -> billed `60s` -> `0s` round-up tax
 * - `61s` actual -> billed `120s` -> `59s` round-up tax
 */
export function calculateRoundUpTaxSeconds(durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return 0;
  }
  const billedSeconds = calculateBilledMinutes(durationSeconds) * 60;
  const tax = Math.max(0, billedSeconds - durationSeconds);
  return Math.round(tax * 1_000_000) / 1_000_000;
}

/**
 * Compute unexecuted round-up tax expressed in fractional minutes.
 */
export function calculateRoundUpTaxMinutes(durationSeconds: number): number {
  return calculateRoundUpTaxSeconds(durationSeconds) / 60;
}

/**
 * Compute the USD cost of a single job execution given its duration and per-minute rate.
 */
export function calculateJobCostUsd(
  durationSeconds: number,
  ratePerMinuteUsd: number,
): number {
  if (!Number.isFinite(ratePerMinuteUsd) || ratePerMinuteUsd <= 0) {
    return 0;
  }
  return calculateBilledMinutes(durationSeconds) * ratePerMinuteUsd;
}

/**
 * Format a USD dollar amount cleanly for terminal, Markdown, and JSON summaries.
 *
 * - Amounts `>= $1.00` format with standard 2 decimal places and thousands separators (`$1,234.56`).
 * - Sub-dollar amounts (`$0.01` .. `< $1.00`) preserve a non-zero 3rd decimal place so 2026
 *   per-minute runner rates like `$0.062`, `$0.077`, `$0.052`, `$0.102`, `$0.012`, and `$0.552`
 *   remain exact, while clean cent amounts format with 2 decimal places (`$0.01`, `$0.54`, `$1.00`).
 * - Tiny amounts (`$0.0001` .. `< $0.01`) keep 3–4 decimal places so rates like `$0.006` and
 *   `$0.002` remain readable instead of rounding to `$0.01` or `$0.00`.
 */
export function formatUsd(amount: number): string {
  if (!Number.isFinite(amount) || Object.is(amount, -0) || amount === 0) {
    return '$0.00';
  }

  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);

  if (abs < 0.0001) {
    return '$0.00';
  }

  if (abs < 0.01) {
    const fixed4 = abs.toFixed(4);
    const trimmed = fixed4.endsWith('0') ? abs.toFixed(3) : fixed4;
    return `${sign}$${trimmed}`;
  }

  if (abs < 1) {
    const fixed3 = abs.toFixed(3);
    if (!fixed3.endsWith('0')) {
      return `${sign}$${fixed3}`;
    }
  }

  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}$${formatted}`;
}
