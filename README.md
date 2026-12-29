# `ci-burn`

[![GitHub release](https://img.shields.io/github/v/release/haiderfaraj162-lgtm/ci-burn?label=release&color=orange)](https://github.com/haiderfaraj162-lgtm/ci-burn/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-orange.svg)](LICENSE)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen.svg)](package.json)

**`actionlint` checks syntax. `zizmor` checks security. `ci-burn` checks GitHub Actions cost, 60-second round-up tax, and CI speed.**

![ci-burn terminal demo](assets/demo.svg)

`ci-burn` is a zero-config CLI, programmatic TypeScript library, and **self-contained Composite GitHub Action** that audits `.github/workflows/*.yml` for 15 expensive or slow CI patterns **100% offline**, and optionally profiles your real GitHub Actions billing waste—including per-job **60-second round-up tax**, superseded runs, and flaky reruns—using read-only GitHub API access.

- **Works for every repository:** Cuts **billable minutes & USD spend** on private repos and larger runners, and cuts **wall-clock wait time & runner queue pressure** on free public OSS repos.
- **Zero-install Action & tiny footprint:** Committed self-contained `action-dist/` bundle (`<1s` Action startup, zero `npm install` in CI), built from **1 runtime dependency (`yaml`)**.
- **Privacy-first:** Static mode makes zero network calls; `--live` talks only to `api.github.com` with read-only `actions:read` scope (never uploads workflows to any third-party service).

---

## Sample Output

### Static Workflow Audit (`npx --yes github:haiderfaraj162-lgtm/ci-burn tests/fixtures/bloated-ci.yml`)

Real output from running `node action-dist/cli.mjs tests/fixtures/bloated-ci.yml --no-color` (excerpted from 21 findings):

```text
ci-burn v1.0.1 - GitHub Actions Cost & Efficiency Profiler
========================================================================
Health Score: [0/100] High Burn   |   Files: 1   |   Findings: 21

tests/fixtures/bloated-ci.yml (21 findings)
------------------------------------------------------------------------
  ! warning [CB001] tests/fixtures/bloated-ci.yml:3:1
    Workflow is missing a concurrency block with cancel-in-progress: true.
    Why:     Rapid commits pushed to an active PR or branch leave stale workflow runs executing in parallel, wasting billable runner minutes.
    Savings: 20–40% fewer redundant runs on active PRs
    Fix:
      concurrency:
        group: ${{ github.workflow }}-${{ github.event.pull_request.number || github.ref }}
        cancel-in-progress: true

  x error   [CB003] tests/fixtures/bloated-ci.yml:4:3
    Workflow triggers on both unfiltered push and pull_request, running CI twice on every PR commit.
    Why:     Pushing to a branch with an open pull request triggers both push and pull_request events simultaneously, immediately doubling runner billing.
    Savings: ~50% reduction in PR CI runner minutes
    Fix:
      on:
        push:
          branches: [main]
        pull_request:
          branches: [main]

  x error   [CB014] tests/fixtures/bloated-ci.yml:7:7
    Scheduled cron "*/15 * * * *" fires every 15 minutes (~2,880 runs/month).
    Why:     High-frequency scheduled workflows execute continuously around the clock even when no code has changed, accumulating ~2,880 runs/mo (at least $904.32/mo at 1 min/job across 13 jobs/run) in runner billing and 60-second round-up overhead.
    Savings: Switching to daily cuts scheduled runs by ~99% (~2,880 runs/mo, at least $904.32/mo at 1 min/job across 13 jobs/run)
    Fix:
      on:
        schedule:
          - cron: '0 3 * * *' # Run once daily at 03:00 UTC

  x error   [CB008] tests/fixtures/bloated-ci.yml:12:5
    Job "lint" runs an OS-agnostic check on macos-latest ($0.062/min) instead of ubuntu-latest ($0.006/min).
    Why:     macos-latest costs 10.3x more per minute than ubuntu-latest ($0.062 vs $0.006/min) while no macOS/Apple-specific tooling was detected in this job.
    Savings: ~90% lower runner cost on "lint" ($0.062 -> $0.006/min)
    Fix:
      jobs:
        lint:
          runs-on: ubuntu-latest

  ! warning [CB009] tests/fixtures/bloated-ci.yml:63:7
    Job "compat-matrix" expands a 9-combination matrix that runs a full multi-OS cross-product on every pull request and does not explicitly set fail-fast.
    Why:     Each matrix leg provisions a separate runner and incurs GitHub's 60-second ceiling round-up tax. Running 9 jobs per commit—especially across macOS/Windows—multiplies CI spend rapidly.
    Savings: 40–75% fewer matrix jobs per PR (9 legs -> slim PR matrix + full nightly)
    Fix:
      strategy:
        fail-fast: true
        max-parallel: 4
        matrix:
          os: [ubuntu-latest]
          node: [20, 22]

========================================================================
Summary: 3 errors, 15 warnings, 3 info (1 file scanned)
Categories: billing: 6 | speed: 10 | storage: 1 | reliability: 4
```

### Live 60-Second Round-Up Tax Profiler (`npx --yes github:haiderfaraj162-lgtm/ci-burn --live`)

Generated by `analyzeLiveRuns()` and rendered by `formatLiveTerminalReport()` (50 CI runs across 4 jobs):

```text
ci-burn v1.0.1 - Live GitHub Actions Billing & 60s Round-Up Tax
========================================================================
Repository: acme/web-app   |   Window: Last 29.5d   |   Sampled: 50 runs / 200 jobs

Billing & Waste Breakdown
------------------------------------------------------------------------
  Actual Execution Time:   97.5m (1h 37m)
  GitHub Billed Time:      250m ($4.30 observed)

  60s Round-Up Tax:        153m (61.0% of billed time, $3.06)
    Round-Up Tax  [##################............] 61.0%
    Actual Work   [############..................] 39.0%

  Superseded / Cancelled:  25.0m
  Rerun / Flaky Burn:      15.0m
  Total Observed Waste:    $3.24

  Estimated Monthly Spend: $4.37/mo   |   Est. Monthly Savings: $3.29/mo

Per-Workflow Breakdown
+----------+------+------+--------+--------+------------+-------+--------+
| Workflow | Runs | Jobs | Actual | Billed |    60s Tax |  Cost | Est/Mo |
+----------+------+------+--------+--------+------------+-------+--------+
| CI       |   50 |  200 |  97.5m |   250m | 153m (61%) | $4.30 |  $4.37 |
+----------+------+------+--------+--------+------------+-------+--------+

Top Offenders
------------------------------------------------------------------------
  1. CI > lint [macos-latest]
     50 runs | 14s avg | 50.0m billed | 76.7% round-up tax | $2.52/mo waste
     Why: Micro-job on macos-latest ($0.062/min) averages 14s with 77% 60s round-up tax — combine jobs or move to ubuntu-latest
  2. CI > test [ubuntu-latest]
     50 runs | 1m 14s avg | 100m billed | 38.3% round-up tax | $0.287/mo waste
     Why: 5/50 cancelled runs (10 billed min) and 38% 60s round-up tax
  3. CI > format [ubuntu-latest]
     50 runs | 11s avg | 50.0m billed | 81.7% round-up tax | $0.257/mo waste
     Why: Micro-job averaging 11s loses 82% of billed minutes to 60s round-up tax — merge with sibling lightweight jobs
  4. CI > typecheck [ubuntu-latest]
     50 runs | 18s avg | 50.0m billed | 70.0% round-up tax | $0.226/mo waste
     Why: Micro-job averaging 18s loses 70% of billed minutes to 60s round-up tax — merge with sibling lightweight jobs
========================================================================
```

---

## Quickstart

### 1. GitHub Action (Recommended — Zero Install, `<1s` Startup)

Runs directly from the committed self-contained bundle (`action-dist/index.mjs`) with zero `npm install` or external registry dependency. Drop into `.github/workflows/ci-burn.yml`:

```yaml
name: Workflow Cost Audit

on:
  pull_request:
    paths:
      - '.github/workflows/**'

permissions:
  contents: read
  pull-requests: write
  security-events: write

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  ci-burn:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 1

      - uses: haiderfaraj162-lgtm/ci-burn@v1
        with:
          fail-on: warning
          sarif-file: ci-burn.sarif

      - if: always()
        uses: github/codeql-action/upload-sarif@v3
        with:
          sarif_file: ci-burn.sarif
```

<details>
<summary><strong>GitHub Action Inputs & Outputs</strong></summary>

#### Inputs

| Input | Default | Description |
| --- | --- | --- |
| `path` | `.` | Repo root, `.github/workflows`, or a single workflow file |
| `fail-on` | `error` | Minimum severity to fail (`error`, `warning`, `info`, `none`) |
| `disable` | `""` | Comma-separated rule IDs to disable (e.g. `CB004,CB014`) |
| `config` | `""` | Path to `.ciburnrc.json` or `ci-burn.config.json` |
| `sarif-file` | `""` | Optional output path for SARIF 2.1.0 report |
| `comment-pr` | `true` | Post/update sticky PR comment (`<!-- ci-burn-report -->`) |
| `live` | `false` | Also run the `--live` 60s round-up profiler |
| `days` | `30` | Lookback window in days for `--live` |
| `github-token` | `${{ github.token }}` | Token for PR comments and `--live` API calls |

#### Outputs

| Output | Description |
| --- | --- |
| `health-score` | Composite CI efficiency score (`0`–`100`) |
| `diagnostics-count` | Total static findings reported |
| `sarif-file` | Path to generated SARIF file (if configured) |

</details>

### 2. Instant Static Audit (Works Today straight from GitHub)

Run directly in any repository with `.github/workflows/` (Node 20+, zero auth, offline analysis):

```bash
npx --yes github:haiderfaraj162-lgtm/ci-burn
```

Common static flags:

```bash
# Scan a single workflow file
npx --yes github:haiderfaraj162-lgtm/ci-burn .github/workflows/ci.yml

# Fail CI on warnings or above
npx --yes github:haiderfaraj162-lgtm/ci-burn --fail-on warning

# Emit SARIF 2.1.0 for GitHub Code Scanning
npx --yes github:haiderfaraj162-lgtm/ci-burn --format sarif --output ci-burn.sarif

# Emit Markdown for PR comments / $GITHUB_STEP_SUMMARY
npx --yes github:haiderfaraj162-lgtm/ci-burn --format markdown

# Export findings as CSV for spreadsheets / BI dashboards
npx --yes github:haiderfaraj162-lgtm/ci-burn --format csv --output ci-burn.csv

# List all built-in rules (CB001-CB015)
npx --yes github:haiderfaraj162-lgtm/ci-burn --rules
```

Or download the standalone single-file **`ci-burn.mjs`** from the latest [GitHub Release](https://github.com/haiderfaraj162-lgtm/ci-burn/releases/latest) and run `node ci-burn.mjs` anywhere! *(Optional npm registry package: `npx ci-burn` once published to npmjs.org.)*

### 3. Live 60-Second Round-Up Tax Profiler (`--live`)

Measure actual compute seconds vs. GitHub's whole-minute billed time across recent workflow runs:

```bash
# Auto-detects repo from git remote and token from GITHUB_TOKEN, GH_TOKEN, or `gh auth token`
npx --yes github:haiderfaraj162-lgtm/ci-burn --live

# Target a specific repository and lookback window
npx --yes github:haiderfaraj162-lgtm/ci-burn --live --repo owner/repo --days 30 --limit 50
```

`--live` requires only read-only `actions:read` access and quantifies:
- **60-second round-up tax** (unexecuted seconds billed solely due to whole-minute ceiling rounding)
- **Superseded / cancelled burn** (minutes consumed before runs were cancelled)
- **Rerun / flaky burn** (minutes spent re-running failed attempts)
- **Estimated monthly spend & avoidable waste** using verified 2026 GitHub Actions runner rates

### 4. Programmatic TypeScript / ESM API

```bash
# Install directly from GitHub today (or `npm install -D ci-burn` once published to npmjs.org)
npm install -D github:haiderfaraj162-lgtm/ci-burn
```

```ts
import { analyzeTarget, formatStaticTerminalReport, runLiveProfile } from 'ci-burn';

const staticReport = await analyzeTarget('.github/workflows');
console.log(formatStaticTerminalReport(staticReport));

const liveReport = await runLiveProfile({
  repo: 'owner/repo',
  days: 30,
  limit: 50,
});
console.log(`Round-up tax: ${liveReport.roundUpTaxPercent.toFixed(1)}%`);
```

---

## Why Not X?

`ci-burn` is built to **complement** existing GitHub Actions tools—not replace them:

| Tool | Primary Focus | Offline YAML Lint | 60s Round-Up Tax & Cost Math | SARIF + PR Comment Action | Self-Hosted / Local Privacy |
| --- | --- | :---: | :---: | :---: | :---: |
| **`ci-burn`** | **Cost, 60s round-up tax & CI speed** | Yes (`CB001`–`CB015`) | **Yes (2026 SKU rates)** | **Yes** | **100% local / read-only API** |
| [`actionlint`](https://github.com/rhysd/actionlint) | Workflow syntax, expressions & ShellCheck | Yes | No | Via third-party | Yes |
| [`zizmor`](https://github.com/zizmorcore/zizmor) | Workflow security & supply-chain audits | Yes | No | Yes | Yes |
| Usage scripts (`actions-usage`, `gh-workflow-stats`) | Historical run/duration summaries | No | Partial / manual | No | Yes |
| Paid CI FinOps SaaS (BuildPulse, Pipetrics, etc.) | Org-wide hosted dashboards & alerts | Limited | Hosted | Paid / OAuth app | Sends telemetry to SaaS |

**Best practice:** Run `actionlint` (syntax) + `zizmor` (security) + `ci-burn` (cost & speed) together in CI.

---

## Real-World Benchmark (20 Popular OSS Repos)

Before launch, we ran `ci-burn` read-only across **274 real workflow files** in 20 major OSS repositories (`vitejs/vite`, `fastapi/fastapi`, `pydantic/pydantic`, `openai/codex`, `anthropics/claude-code`, `astral-sh/ruff`, `oven-sh/bun`, `biomejs/biome`, `cli/cli`, `prettier/prettier`, and more) — **0 parse errors**, **173 false positives eliminated** in `v1.0.1`, and **751 verified findings** (mean score `53.6/100`, median `66.5/100`):

| Most Common Findings | Rule | Findings | Repos Affected |
| --- | --- | ---: | ---: |
| Missing `timeout-minutes` (defaults to 6h!) | `CB002` | 434 | **20 / 20 (100%)** |
| Missing `paths` / `paths-ignore` filters | `CB004` | 33 | **18 / 20 (90%)** |
| Missing `concurrency: cancel-in-progress` | `CB001` | 45 | **17 / 20 (85%)** |
| Uncached `actions/setup-node` | `CB005` | 19 | **9 / 20 (45%)** |
| Unguarded `strategy.matrix` (`>= 6` legs) | `CB009` | 15 | **9 / 20 (45%)** |
| `upload-artifact` missing `retention-days` (90d) | `CB012` | 120 | **8 / 20 (40%)** |

See the full methodology, per-repo scores, and notable findings in **[`docs/BENCHMARK_2026.md`](docs/BENCHMARK_2026.md)**. *(Public OSS repos get free standard runners, so their practical wins are faster queues, quicker feedback, and preventing hung 6-hour jobs.)*

---

## The 60-Second Round-Up Tax & Verified 2026 Pricing

GitHub Actions bills each job individually by **rounding execution time UP to the next whole minute**:

- A **12-second** lint job is billed as **1 full minute** -> **48 seconds (80%) pure round-up tax**.
- **5 split 12-second micro-jobs** (lint, format, typecheck, commitlint, lockfile) use **60 seconds** of compute, but bill **5 full minutes** (**4 minutes wasted** on every push).
- A **61-second** job is billed as **2 full minutes** -> **59 seconds wasted**.

`ci-burn` ships verified **2026 GitHub Actions per-minute runner rates** (see [`src/pricing.ts`](src/pricing.ts)):

| Runner Tier | Example `runs-on` Labels | 2026 Rate (USD / min) |
| --- | --- | ---: |
| Linux 1-core slim | `ubuntu-slim`, `linux-1-core` | **$0.002** |
| Linux 2-core (standard) | `ubuntu-latest`, `ubuntu-24.04`, `ubuntu-22.04` | **$0.006** |
| Linux 2-core ARM64 | `ubuntu-latest-arm`, `ubuntu-24.04-arm` | **$0.005** |
| Windows 2-core (standard) | `windows-latest`, `windows-2025`, `windows-2022` | **$0.010** |
| macOS 3/4-core (standard) | `macos-latest`, `macos-15`, `macos-14` | **$0.062** |
| Larger Linux x64 (4c–96c) | `ubuntu-latest-4-cores` … `ubuntu-latest-96-cores` | **$0.012 – $0.252** |
| Larger Linux ARM64 (4c–64c) | `linux-4-core-arm` … `linux-64-core-arm` | **$0.008 – $0.098** |
| Larger Windows x64 (4c–96c) | `windows-latest-4-cores` … `windows-latest-96-cores` | **$0.022 – $0.552** |
| Larger macOS (L / XL) | `macos-15-large` / `macos-15-xlarge` | **$0.077 / $0.102** |
| GPU runners (4-core) | `linux-4-core-gpu` / `windows-4-core-gpu` | **$0.052 / $0.102** |
| Self-hosted | `self-hosted` | **$0.000** *(overridable)* |

> **Note:** Standard GitHub-hosted runners are free on public repositories (where `ci-burn` optimizes wall-clock latency and queue times). Larger runners and private repositories beyond included minutes are billed per minute at the rates above.

---

## Built-in Rules (`CB001`–`CB015`)

| Rule | Default Severity | Category | What It Catches |
| --- | --- | --- | --- |
| `CB001` | `warning` | `billing` | Missing `concurrency` with `cancel-in-progress: true` on PR/push workflows |
| `CB002` | `warning` | `reliability` | Missing `timeout-minutes` on a non-reusable job (defaults to 360 min / 6 hours) |
| `CB003` | `error` | `billing` | Duplicate unfiltered `push` + `pull_request` triggers running CI twice per PR commit |
| `CB004` | `info` | `billing` | Missing `paths` or `paths-ignore` on CI workflows (docs edits trigger full builds) |
| `CB005` | `warning` | `speed` | Uncached `actions/setup-node` step |
| `CB006` | `warning` | `speed` | Uncached `actions/setup-python` or `astral-sh/setup-uv` step |
| `CB007` | `warning` | `speed` | Uncached Go (`setup-go`), Rust (`cargo`), or Docker (`build-push-action`) steps |
| `CB008` | `error` | `billing` | Expensive `macos-*` or `windows-*` runner on clearly OS-agnostic jobs (lint/docs/format) |
| `CB009` | `warning` | `billing` | Unguarded `strategy.matrix` explosion (`>= 6` combinations without `fail-fast` / PR guard) |
| `CB010` | `warning` | `billing` | Split micro-jobs (`>= 3` tiny jobs on same runner) triggering the 60s round-up billing tax |
| `CB011` | `info` | `speed` | Unnecessary `fetch-depth: 0` on `actions/checkout` in non-release/non-CodeQL jobs |
| `CB012` | `info` | `storage` | `actions/upload-artifact` missing `retention-days` (defaults to 90 days storage billing) |
| `CB013` | `warning` | `speed` | `npm install` or unpinned `yarn install` used instead of `npm ci` / `--frozen-lockfile` |
| `CB014` | `error` | `billing` | High-frequency `schedule` cron trigger running every `<= 30m` or hourly without guards |
| `CB015` | `warning` | `speed` | Redundant `actions/checkout` + dependency install repeated across `>= 3` serial `needs:` jobs |

---

## Configuration & Inline Ignores

### `.ciburnrc.json` (or `ci-burn.config.json`)

Place an optional config file in your repository root:

```json
{
  "failOn": "warning",
  "disabledRules": ["CB004"],
  "rules": {
    "CB002": "error",
    "CB012": "info",
    "CB014": "off"
  },
  "ignorePaths": [".github/workflows/legacy-*.yml"],
  "customRunnerRates": {
    "self-hosted": 0.003
  },
  "monthlyRunEstimate": 250
}
```

### Inline Suppression Directives

Suppress specific rules right in your workflow YAML:

```yaml
# ci-burn-ignore-file CB004 -- workflow intentionally runs on all file changes

jobs:
  lint:
    runs-on: macos-latest # ci-burn-ignore CB008 -- requires Xcode toolchain
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      # ci-burn-ignore-next-line CB005 -- lockfile generated dynamically
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
```

---

## CLI Reference

| Flag | Default | Description |
| --- | --- | --- |
| `[path]` | `.` | Target repo directory, `.github/workflows`, or workflow YAML file |
| `--format <fmt>` | `terminal` | Output format: `terminal`, `json`, `sarif`, `markdown`, or `csv` (spreadsheet/BI export) |
| `--output <file>` | stdout | Write formatted report to a file |
| `--live` | `false` | Run live GitHub Actions 60s round-up & billing profiler |
| `--repo <owner/repo>` | auto-detect | GitHub repository for `--live` (defaults to `GITHUB_REPOSITORY` or `git remote`) |
| `--days <n>` | `30` | Lookback window in days for `--live` |
| `--limit <n>` | `50` | Maximum workflow runs sampled in `--live` |
| `--token <token>` | env / `gh` | GitHub token override for `--live` (`actions:read` scope) |
| `--workflow <name>` | — | Filter `--live` analysis to a single workflow name or filename |
| `--config <path>` | auto-detect | Explicit `.ciburnrc.json` / `ci-burn.config.json` path |
| `--fail-on <level>` | `error` | Exit with code `1` at or above `error`, `warning`, `info`, or `none` |
| `--disable <ids>` | — | Comma-separated rule IDs to disable (e.g. `CB004,CB014`) |
| `--no-color` | `false` | Disable ANSI colors (also honors `NO_COLOR`) |
| `--rules` | — | Print the built-in `CB001`–`CB015` rule catalog and exit |
| `--version` | — | Print `ci-burn` version |
| `--help` | — | Print CLI usage help |

Exit codes: `0` pass, `1` diagnostics met `--fail-on`, `2` CLI usage or runtime error.

---

## Security & Privacy

- **Static mode** runs 100% locally with zero network access and zero telemetry.
- **`--live` mode** only sends read-only requests (`actions:read`) to `https://api.github.com` and never writes tokens to disk or reports.
- See [SECURITY.md](SECURITY.md) for our trust model, supported versions, and 48-hour vulnerability response SLA.

---

## Contributing

Adding a new rule (`CB016+`) takes **~30–80 lines of TypeScript** plus a focused unit test! Check [`good first issue`](https://github.com/haiderfaraj162-lgtm/ci-burn/labels/good%20first%20issue) tickets and read [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

---

## License

[MIT](LICENSE) © 2026 `ci-burn` Contributors
