import { describe, expect, it } from 'vitest';
import {
  RUNNER_RATES_USD_PER_MIN,
  calculateBilledMinutes,
  calculateJobCostUsd,
  calculateRoundUpTaxMinutes,
  calculateRoundUpTaxSeconds,
  formatUsd,
  resolveRunnerDetails,
  resolveRunnerRate,
} from '../src/pricing.js';

describe('RUNNER_RATES_USD_PER_MIN (verified 2026 GitHub Actions pricing)', () => {
  it('contains verified 2026 standard hosted runner rates', () => {
    expect(RUNNER_RATES_USD_PER_MIN['ubuntu-slim']).toBe(0.002);
    expect(RUNNER_RATES_USD_PER_MIN['ubuntu-latest']).toBe(0.006);
    expect(RUNNER_RATES_USD_PER_MIN['ubuntu-24.04']).toBe(0.006);
    expect(RUNNER_RATES_USD_PER_MIN['ubuntu-24.04-arm']).toBe(0.005);
    expect(RUNNER_RATES_USD_PER_MIN['windows-latest']).toBe(0.010);
    expect(RUNNER_RATES_USD_PER_MIN['windows-2022']).toBe(0.010);
    expect(RUNNER_RATES_USD_PER_MIN['windows-11-arm']).toBe(0.010);
    expect(RUNNER_RATES_USD_PER_MIN['macos-latest']).toBe(0.062);
    expect(RUNNER_RATES_USD_PER_MIN['macos-14']).toBe(0.062);
    expect(RUNNER_RATES_USD_PER_MIN['macos-15']).toBe(0.062);
  });

  it('contains verified 2026 larger runner and GPU rates', () => {
    expect(RUNNER_RATES_USD_PER_MIN['linux-4-core']).toBe(0.012);
    expect(RUNNER_RATES_USD_PER_MIN['linux-8-core']).toBe(0.022);
    expect(RUNNER_RATES_USD_PER_MIN['linux-16-core']).toBe(0.042);
    expect(RUNNER_RATES_USD_PER_MIN['linux-32-core']).toBe(0.082);
    expect(RUNNER_RATES_USD_PER_MIN['linux-64-core']).toBe(0.162);
    expect(RUNNER_RATES_USD_PER_MIN['linux-96-core']).toBe(0.252);
    expect(RUNNER_RATES_USD_PER_MIN['windows-4-core']).toBe(0.022);
    expect(RUNNER_RATES_USD_PER_MIN['windows-64-core']).toBe(0.322);
    expect(RUNNER_RATES_USD_PER_MIN['windows-96-core']).toBe(0.552);
    expect(RUNNER_RATES_USD_PER_MIN['macos-l']).toBe(0.077);
    expect(RUNNER_RATES_USD_PER_MIN['macos-xl']).toBe(0.102);
    expect(RUNNER_RATES_USD_PER_MIN['linux-4-core-gpu']).toBe(0.052);
    expect(RUNNER_RATES_USD_PER_MIN['windows-4-core-gpu']).toBe(0.102);
    expect(RUNNER_RATES_USD_PER_MIN['self-hosted']).toBe(0);
  });
});

describe('resolveRunnerRate & resolveRunnerDetails', () => {
  it('resolves exact standard runner labels case-insensitively', () => {
    expect(resolveRunnerRate('ubuntu-latest')).toBe(0.006);
    expect(resolveRunnerRate('UBUNTU-24.04')).toBe(0.006);
    expect(resolveRunnerRate('ubuntu-slim')).toBe(0.002);
    expect(resolveRunnerRate('ubuntu-24.04-arm')).toBe(0.005);
    expect(resolveRunnerRate('windows-latest')).toBe(0.010);
    expect(resolveRunnerRate('macos-14')).toBe(0.062);
  });

  it('resolves larger runners, ARM64, macOS L/XL, and GPU patterns', () => {
    expect(resolveRunnerRate('ubuntu-24.04-8-cores')).toBe(0.022);
    expect(resolveRunnerRate('ubuntu-22.04-16cores')).toBe(0.042);
    expect(resolveRunnerRate('ubuntu-24.04-arm-8core')).toBe(0.014);
    expect(resolveRunnerRate('windows-2025-16-cores')).toBe(0.082);
    expect(resolveRunnerRate('windows-2025-arm-8-core')).toBe(0.026);
    expect(resolveRunnerRate('macos-15-large')).toBe(0.077);
    expect(resolveRunnerRate('macos-15-xlarge')).toBe(0.102);
    expect(resolveRunnerRate('macos-16')).toBe(0.062);
    expect(resolveRunnerRate('ubuntu-24.04-gpu')).toBe(0.052);
    expect(resolveRunnerRate('windows-2022-gpu')).toBe(0.102);

    const details = resolveRunnerDetails('ubuntu-24.04-8-cores');
    expect(details.os).toBe('linux');
    expect(details.isLargerRunner).toBe(true);
    expect(details.isSelfHosted).toBe(false);
  });

  it('resolves self-hosted runners to $0 by default and supports custom rate overrides', () => {
    expect(resolveRunnerRate('self-hosted')).toBe(0);
    expect(resolveRunnerRate(['self-hosted', 'linux', 'x64'])).toBe(0);

    const selfDetails = resolveRunnerDetails(['self-hosted', 'linux']);
    expect(selfDetails.isSelfHosted).toBe(true);
    expect(selfDetails.os).toBe('self-hosted');

    // Custom rate override for self-hosted cloud compute modeling
    expect(resolveRunnerRate(['self-hosted', 'gpu-box'], { 'gpu-box': 0.035 })).toBe(0.035);
    expect(resolveRunnerRate('my-org-runner', { 'MY-ORG-RUNNER': 0.018 })).toBe(0.018);
  });

  it('handles dynamic matrix expressions and undefined inputs safely', () => {
    const dyn = resolveRunnerDetails('${{ matrix.os }}');
    expect(dyn.isDynamic).toBe(true);
    expect(dyn.ratePerMinuteUsd).toBe(0.006);

    expect(resolveRunnerRate(undefined)).toBe(0.006);
    expect(resolveRunnerRate([])).toBe(0.006);
  });
});

describe('60-second round-up billing math', () => {
  it('calculates billed minutes using GitHub whole-minute ceiling rule', () => {
    expect(calculateBilledMinutes(0)).toBe(0);
    expect(calculateBilledMinutes(-10)).toBe(0);
    expect(calculateBilledMinutes(Number.NaN)).toBe(0);
    expect(calculateBilledMinutes(0.5)).toBe(1);
    expect(calculateBilledMinutes(1)).toBe(1);
    expect(calculateBilledMinutes(12)).toBe(1);
    expect(calculateBilledMinutes(59)).toBe(1);
    expect(calculateBilledMinutes(60)).toBe(1);
    expect(calculateBilledMinutes(61)).toBe(2);
    expect(calculateBilledMinutes(120)).toBe(2);
    expect(calculateBilledMinutes(121)).toBe(3);
  });

  it('calculates round-up tax seconds and minutes accurately', () => {
    expect(calculateRoundUpTaxSeconds(0)).toBe(0);
    expect(calculateRoundUpTaxSeconds(-5)).toBe(0);
    expect(calculateRoundUpTaxSeconds(12)).toBe(48);
    expect(calculateRoundUpTaxSeconds(15)).toBe(45);
    expect(calculateRoundUpTaxSeconds(60)).toBe(0);
    expect(calculateRoundUpTaxSeconds(61)).toBe(59);
    expect(calculateRoundUpTaxSeconds(120)).toBe(0);
    expect(calculateRoundUpTaxSeconds(125)).toBe(55);

    expect(calculateRoundUpTaxMinutes(15)).toBeCloseTo(0.75, 6);
    expect(calculateRoundUpTaxMinutes(60)).toBe(0);
  });

  it('calculates job USD cost from duration and runner rate', () => {
    expect(calculateJobCostUsd(0, 0.062)).toBe(0);
    expect(calculateJobCostUsd(12, 0.062)).toBeCloseTo(0.062, 6);
    expect(calculateJobCostUsd(61, 0.006)).toBeCloseTo(0.012, 6);
    expect(calculateJobCostUsd(180, 0.010)).toBeCloseTo(0.030, 6);
    expect(calculateJobCostUsd(100, 0)).toBe(0);
  });
});

describe('formatUsd', () => {
  it('formats standard, small, zero, and negative USD amounts cleanly', () => {
    expect(formatUsd(0)).toBe('$0.00');
    expect(formatUsd(-0)).toBe('$0.00');
    expect(formatUsd(Number.NaN)).toBe('$0.00');
    expect(formatUsd(0.006)).toBe('$0.006');
    expect(formatUsd(0.002)).toBe('$0.002');
    expect(formatUsd(0.0005)).toBe('$0.0005');
    expect(formatUsd(0.01)).toBe('$0.01');
    expect(formatUsd(0.54)).toBe('$0.54');
    expect(formatUsd(0.9999)).toBe('$1.00');
    expect(formatUsd(1.5)).toBe('$1.50');
    expect(formatUsd(1234.567)).toBe('$1,234.57');
    expect(formatUsd(-42.1)).toBe('-$42.10');
  });

  it('preserves 3-decimal precision on 2026 sub-dollar per-minute runner rates', () => {
    expect(formatUsd(0.012)).toBe('$0.012');
    expect(formatUsd(0.022)).toBe('$0.022');
    expect(formatUsd(0.052)).toBe('$0.052');
    expect(formatUsd(0.062)).toBe('$0.062');
    expect(formatUsd(0.077)).toBe('$0.077');
    expect(formatUsd(0.102)).toBe('$0.102');
    expect(formatUsd(0.552)).toBe('$0.552');
    expect(formatUsd(-0.062)).toBe('-$0.062');
  });
});
