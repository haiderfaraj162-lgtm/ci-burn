# Changelog

All notable changes to **`ci-burn`** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-22

Initial public release of **`ci-burn`** — the zero-config GitHub Actions cost, 60-second round-up tax, and CI waste profiler.

### Added

#### Static Workflow Analysis (`CB001`–`CB015`)
- Zero-auth, offline YAML AST workflow analyzer scanning `.github/workflows/*.{yml,yaml}` with exact 1-based line and column diagnostics, health score (`0–100`), actionable `fixYaml` snippets, and graceful malformed-YAML error handling.
- Inline suppression directives (`# ci-burn-ignore CB001,CB002` and `# ci-burn-ignore-file`) and optional repository configuration via `.ciburnrc.json` / `ci-burn.config.json`.
- **15 built-in cost, speed, storage, and reliability rules:**
  - `CB001` — Missing `concurrency` with `cancel-in-progress: true`
  - `CB002` — Missing `timeout-minutes` on job
  - `CB003` — Duplicate `push` + `pull_request` triggers running twice on pull requests
  - `CB004` — Missing `paths` or `paths-ignore` filters on CI workflow
  - `CB005` — Uncached `actions/setup-node`
  - `CB006` — Uncached `actions/setup-python` or `astral-sh/setup-uv`
  - `CB007` — Uncached Go, Rust, or Docker build/setup steps
  - `CB008` — macOS or Windows runner used on OS-agnostic jobs
  - `CB009` — Unguarded `strategy.matrix` explosion
  - `CB010` — Split micro-jobs triggering the 60-second round-up billing tax
  - `CB011` — Unnecessary `fetch-depth: 0` on `actions/checkout`
  - `CB012` — `actions/upload-artifact` missing `retention-days`
  - `CB013` — `npm install` used instead of `npm ci`
  - `CB014` — High-frequency `schedule` cron trigger
  - `CB015` — Redundant checkout/dependency install across serial jobs

#### Live 60-Second Round-Up Profiler (`--live`)
- Read-only GitHub Actions REST API profiler (auto-detecting `GITHUB_TOKEN` or `gh auth token` with `actions:read` scope; never uploads workflow files to any third-party service).
- Computes actual execution seconds vs. billed whole minutes, exact **60-second round-up tax** (minutes and percentage), superseded-run burn, rerun burn, per-workflow summaries, top offending jobs, and estimated monthly USD cost and waste using verified 2026 GitHub Actions runner pricing rates.

#### Reporters & Output Formats
- **Terminal reporter:** Colorized diagnostics with source locations, fix previews, health score, and clean ASCII tables for `--live` profiles.
- **JSON reporter (`--format json`):** Structured machine-readable output for custom dashboards and CI pipelines.
- **SARIF v2.1.0 reporter (`--format sarif`):** Native GitHub Code Scanning / Security tab integration.
- **Markdown reporter (`--format markdown`):** Concise summary table designed for pull request comments and job summaries (`$GITHUB_STEP_SUMMARY`).

#### GitHub Action & Programmatic API
- Composite GitHub Action (`action.yml`) enabling drop-in `uses: haiderfaraj162-lgtm/ci-burn@v1` PR audits with configurable severity thresholds and SARIF/Markdown outputs.
- TypeScript / ESM programmatic exports (`ci-burn`) built on a single runtime dependency (`yaml`).

[Unreleased]: https://github.com/haiderfaraj162-lgtm/ci-burn/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/haiderfaraj162-lgtm/ci-burn/releases/tag/v1.0.0
