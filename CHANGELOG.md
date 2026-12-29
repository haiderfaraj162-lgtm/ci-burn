# Changelog

All notable changes to **`ci-burn`** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **CSV reporter (`--format csv`):** RFC 4180 spreadsheet/BI export for static diagnostics and live workflow summaries, with formula-injection neutralization. Exported as `formatCsvReport` / `formatStaticCsvReport` / `formatLiveCsvReport`.

## [1.0.1] - 2026-12-23

Real-world accuracy release based on auditing **274 production workflows across 20 popular OSS repositories** (0 parse errors, **173 false positives eliminated**: `924` -> `751` findings), plus GitHub Actions Marketplace polish and empirical benchmark report.

### Fixed
- **`CB001` / `CB003` / `CB004` (`src/rules/triggers.ts`):** Skip lifecycle-only PR triggers lacking `synchronize` (`types: [closed]` / `[labeled]`), pure API/metadata bots with no checkout/build steps, stateful backport/subtree workflows, `autofix`/`pre-commit` formatters, and GitHub's `copilot-setup-steps.yml`.
- **`CB005` (`src/rules/caching.ts`):** Recognize `pnpm/action-setup` & `pnpm/setup` with `cache: true`, skip standalone `node` script/publish jobs without dependency installs, and cap to 1 diagnostic per job.
- **`CB006` (`src/rules/caching.ts`):** Recognize `astral-sh/setup-uv` `cache-dependency-glob` as cached, avoid double-flagging paired `actions/setup-python` inside `uv` jobs, and skip stdlib-only helper jobs.
- **`CB007` (`src/rules/caching.ts`):** Respect `actions/setup-go@v4+` default `cache: true` (still flagging explicit `cache: false` and `@v1`–`@v3`, including SHA-pinned version comments), recognize `moonrepo/setup-rust` and local Rust setup actions, and ignore prebuilt `cargo nextest --archive-file` runs.
- **`CB009` (`src/rules/runners.ts`):** Skip non-PR release/beta/preview/canary binary-build matrices.
- **`CB010` (`src/rules/efficiency.ts`):** Group lightweight micro-jobs by `(runner, normalized if, write-permission signature)` so mutually exclusive conditional jobs and least-privilege write-permission jobs are never grouped together.
- **`CB011` (`src/rules/efficiency.ts`):** Recognize git diff/range checks (`git diff`, `base.sha`, `github.event.before`, `GITHUB_BASE_REF`, `--from-ref`, `pre-commit`, `autofix-ci/action`, `git-subtree-action`).
- **`CB013` (`src/rules/caching.ts`):** Ignore explicit `yarn --no-immutable`, `yarn dedupe --check`, `yarn` after an earlier `--immutable`/`--frozen-lockfile` in the same job, and `npm install --no-save`.
- **GitHub Actions Marketplace compliance (`action.yml`):** Replaced unsupported `branding.icon: 'flame'` with valid Feather icon `branding.icon: 'zap'` (`color: 'orange'`).

### Added
- **Self-contained GitHub-native bundle (`action-dist/`):** Zero-dependency `esbuild` bundles (`action-dist/index.mjs` and `action-dist/cli.mjs`) powering `<1s` zero-install GitHub Action runs, `npx --yes github:haiderfaraj162-lgtm/ci-burn`, and standalone `ci-burn.mjs` GitHub Release assets without requiring npmjs.org.
- **2026 Real-World Benchmark (`docs/BENCHMARK_2026.md`):** Reproducible empirical audit of 20 popular OSS repos (274 workflow files, 0 parse errors) and summary table in `README.md`.
- **Visual Assets:** Added `assets/demo.svg` terminal demo card and `assets/social-preview.png` (`1280x640`) GitHub social preview image.
- **1-Click Launch Links:** Updated `docs/LAUNCH_PLAYBOOK.md` with pre-filled Show HN, Reddit, Marketplace, Settings, and Console.dev submission links plus verified 20-repo benchmark stats.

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

[Unreleased]: https://github.com/haiderfaraj162-lgtm/ci-burn/compare/v1.0.1...HEAD
[1.0.1]: https://github.com/haiderfaraj162-lgtm/ci-burn/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/haiderfaraj162-lgtm/ci-burn/releases/tag/v1.0.0
