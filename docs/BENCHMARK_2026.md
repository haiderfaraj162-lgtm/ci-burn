# 2026 Real-World OSS GitHub Actions Benchmark

> **Date:** 2026-12-23  
> **Tool:** `ci-burn` (`action-dist/cli.mjs`, rules `CB001`–`CB015`, read-only static analysis)  
> **Scope:** **20 popular public open-source repositories** • **274 workflow files** • **0 parse errors**

---

## Why We Ran This Audit

Before announcing `ci-burn` publicly, we ran it read-only against `.github/workflows/*.{yml,yaml}` across 20 widely used open-source repositories spanning **TypeScript, JavaScript, Python, Rust, and Go**.

We had two goals:
1. **Battle-test accuracy and kill false positives** against complex, real-world production workflows — not just synthetic fixtures.
2. **Measure which CI waste and reliability patterns actually occur** across mature engineering teams.

> **Important fairness note:** Public open-source repositories receive **free standard GitHub-hosted runners**, so dollar estimates in this report represent *illustrative private-repo / larger-runner equivalents* (at verified 2026 GitHub pricing). For public OSS maintainers, the practical win is **faster PR feedback, shorter runner queues, lower artifact retention bloat, and preventing hung 6-hour jobs**. None of these repositories were contacted, opened PRs on, or modified in any way.

---

## Headline Results

| Metric | Value |
| --- | ---: |
| Repositories audited | **20** |
| Workflow YAML files scanned | **274** |
| YAML parse errors | **0** |
| Total findings (after false-positive cleanup) | **751** (`7` errors, `585` warnings, `159` info) |
| Findings by category | Reliability: **434** • Storage: **120** • Billing: **100** • Speed: **97** |
| Mean health score | **53.6 / 100** |
| Median health score | **66.5 / 100** (range: `0` – `86`) |
| False positives eliminated during battle-test | **173** (`924` -> `751` findings) |

---

## Prevalence by Rule (`CB001`–`CB015`)

| Rule | Description | Findings | Repos Affected | % of Repos |
| --- | --- | ---: | ---: | ---: |
| **`CB002`** | Missing `timeout-minutes` (defaults to 360 min / 6 hours) | 434 | 20 / 20 | **100%** |
| **`CB004`** | Missing `paths` or `paths-ignore` on CI workflows | 33 | 18 / 20 | **90%** |
| **`CB001`** | Missing `concurrency: cancel-in-progress: true` | 45 | 17 / 20 | **85%** |
| **`CB005`** | Uncached `actions/setup-node` step | 19 | 9 / 20 | **45%** |
| **`CB009`** | Unguarded `strategy.matrix` explosion (`>= 6` legs) | 15 | 9 / 20 | **45%** |
| **`CB012`** | `upload-artifact` missing `retention-days` (90-day default) | 120 | 8 / 20 | **40%** |
| **`CB007`** | Uncached Go, Rust, or Docker build/setup step | 23 | 6 / 20 | **30%** |
| **`CB006`** | Uncached `setup-python` or `astral-sh/setup-uv` | 46 | 4 / 20 | **20%** |
| **`CB014`** | High-frequency `schedule` cron (`<= 30m` or hourly) | 5 | 3 / 20 | **15%** |
| **`CB003`** | Duplicate unfiltered `push` + `pull_request` triggers | 2 | 2 / 20 | **10%** |
| **`CB011`** | Unnecessary `fetch-depth: 0` on non-release job | 6 | 2 / 20 | **10%** |
| **`CB013`** | `npm install` / unpinned `yarn install` instead of `npm ci` | 3 | 1 / 20 | **5%** |
| **`CB008`** | macOS/Windows runner on OS-agnostic job | 0 | 0 / 20 | **0%** |
| **`CB010`** | Split micro-jobs (60s round-up tax risk) | 0 | 0 / 20 | **0%** |
| **`CB015`** | Redundant checkout/install across `>= 3` serial jobs | 0 | 0 / 20 | **0%** |

> **Key takeaway:** Even elite engineering teams consistently overlook **`timeout-minutes` (100%)**, **doc/path filtering (90%)**, and **`concurrency: cancel-in-progress` (85%)**. Meanwhile, `CB008`, `CB010`, and `CB015` emitted **zero** noise across all 274 production workflows.

---

## Repository-by-Repository Summary

Sorted by health score (highest to lowest):

| Repository | Language | Files | Score | Findings | Err / Warn / Info | Rules Triggered |
| --- | --- | ---: | ---: | ---: | :---: | --- |
| `nestjs/nest` | TypeScript | 4 | **86** | 4 | 1 / 2 / 1 | `CB001`, `CB002`, `CB004`, `CB014` |
| `anthropics/claude-code` | TypeScript | 15 | **82** | 12 | 0 / 11 / 1 | `CB001`, `CB002`, `CB004` |
| `vercel/ai` | TypeScript | 12 | **79** | 13 | 0 / 12 / 1 | `CB001`, `CB002`, `CB004` |
| `TanStack/query` | TypeScript | 4 | **77** | 9 | 0 / 7 / 2 | `CB001`, `CB002`, `CB004` |
| `vitest-dev/vitest` | TypeScript | 15 | **72** | 19 | 0 / 18 / 1 | `CB002`, `CB004`, `CB005`, `CB009` |
| `colinhacks/zod` | TypeScript | 8 | **69** | 16 | 0 / 14 / 2 | `CB001`, `CB002`, `CB004` |
| `prettier/prettier` | JavaScript | 18 | **69** | 25 | 0 / 20 / 5 | `CB002`, `CB004`, `CB005`, `CB009`, `CB012` |
| `fastapi/fastapi` | Python | 17 | **68** | 24 | 2 / 15 / 7 | `CB001`, `CB002`, `CB004`, `CB006`, `CB009`, `CB011`, `CB012`, `CB014` |
| `vitejs/vite` | TypeScript | 13 | **67** | 20 | 0 / 20 / 0 | `CB001`, `CB002`, `CB009` |
| `trpc/trpc` | TypeScript | 11 | **67** | 24 | 0 / 15 / 9 | `CB001`, `CB002`, `CB004`, `CB005`, `CB009`, `CB011` |
| `drizzle-team/drizzle-orm` | TypeScript | 6 | **66** | 13 | 1 / 11 / 1 | `CB001`, `CB002`, `CB003`, `CB004` |
| `oven-sh/bun` | Rust | 23 | **59** | 34 | 0 / 32 / 2 | `CB001`, `CB002`, `CB004`, `CB005`, `CB007`, `CB012` |
| `expressjs/express` | JavaScript | 5 | **53** | 18 | 0 / 17 / 1 | `CB001`, `CB002`, `CB004`, `CB005`, `CB009`, `CB013` |
| `honojs/hono` | TypeScript | 7 | **50** | 24 | 0 / 21 / 3 | `CB001`, `CB002`, `CB012` |
| `evanw/esbuild` | Go | 4 | **47** | 17 | 1 / 15 / 1 | `CB001`, `CB002`, `CB003`, `CB004`, `CB005`, `CB007` |
| `cli/cli` | Go | 15 | **42** | 35 | 2 / 32 / 1 | `CB001`, `CB002`, `CB004`, `CB007`, `CB014` |
| `astral-sh/ruff` | Rust | 30 | **18** | 106 | 0 / 59 / 47 | `CB002`, `CB004`, `CB005`, `CB006`, `CB007`, `CB009`, `CB012` |
| `pydantic/pydantic` | Python | 10 | **0** | 103 | 0 / 89 / 14 | `CB001`, `CB002`, `CB004`, `CB006`, `CB009`, `CB012` |
| `biomejs/biome` | Rust | 28 | **0** | 117 | 0 / 100 / 17 | `CB001`, `CB002`, `CB004`, `CB005`, `CB007`, `CB012` |
| `openai/codex` | Rust | 29 | **0** | 118 | 0 / 75 / 43 | `CB001`, `CB002`, `CB004`, `CB005`, `CB006`, `CB007`, `CB009`, `CB012` |

> *Note on scores:* Repos with 25–30 workflow files and 45–80 jobs missing `timeout-minutes` or `retention-days` can reach `0/100` under `v1.0` default scoring weights even when their builds are otherwise well-engineered (`CB002` alone accounted for 434/751 findings). Adjusting per-repo score normalization is a welcome discussion topic in issues!

---

## Notable Verified Findings

- **Duplicate `push` + `pull_request` (`CB003`, error):** Found in `drizzle-team/drizzle-orm` (`.github/workflows/router.yaml:4`) and `evanw/esbuild` (`.github/workflows/ci.yml:4`).
- **High-frequency cron (`CB014`, error):** `nestjs/nest` (`pr-content-guard-sweep.yml:15`, `*/15 * * * *` -> ~2,880 runs/mo) and `fastapi/fastapi` (`detect-conflicts.yml:5`, `16 * * * *` -> ~720 runs/mo).
- **Large unguarded PR matrices (`CB009`, warning):** `fastapi/fastapi` (`test.yml:53`, 15 combinations with `fail-fast: false` and no `max-parallel`) and `vitejs/vite` (`ci.yml:65`, 6 combinations with `fail-fast: false`).
- **Uncached Docker / Rust / uv steps (`CB006`/`CB007`, warning):** `astral-sh/ruff` (`build-docker.yml:92`, `docker/build-push-action` without `cache-from`/`cache-to`), `biomejs/biome` (`beta.yml:86`, Cargo without `rust-cache`), and `fastapi/fastapi` (`create-draft-release.yml:34`, `setup-uv` without `enable-cache: true`).
- **Default 90-day artifact retention (`CB012`, info):** **120** `actions/upload-artifact` calls across 8 repos omit `retention-days`.
- **`npm install` instead of `npm ci` (`CB013`, warning):** `expressjs/express` (`ci.yml:39`).
- **Unnecessary `fetch-depth: 0` (`CB011`, info):** `trpc/trpc` (`main.yml:24` and 4 sibling jobs) and `fastapi/fastapi` (`translate.yml:91`).

---

## 9 False-Positive Classes Found & Eliminated (`924` -> `751`)

Running on 274 real-world workflows immediately surfaced edge cases that synthetic tests missed. Every fix shipped in `v1.0.1` with regression tests:

1. **`CB001`/`CB003`/`CB004`:** Skip lifecycle-only PR triggers lacking `synchronize` (`types: [closed]` / `[labeled]`), pure API/metadata bots with no checkout/build steps, stateful backport/subtree workflows, `autofix`/`pre-commit` formatters, and GitHub's `copilot-setup-steps.yml`.
2. **`CB005`:** Recognize `pnpm/action-setup` & `pnpm/setup` with `cache: true` (18 FPs fixed in `honojs/hono`), skip standalone `node` script jobs with no dependency install, and cap at 1 diagnostic per job.
3. **`CB006`:** Recognize `astral-sh/setup-uv` `cache-dependency-glob` as cached, avoid double-flagging paired `actions/setup-python` inside `uv` jobs (`fastapi/fastapi`), and skip stdlib-only helper jobs.
4. **`CB007`:** Respect `actions/setup-go@v4+` default `cache: true` (still flagging explicit `cache: false` and `@v1`–`@v3`, including SHA-pinned version comments!), recognize `moonrepo/setup-rust` (20 FPs fixed in `biomejs/biome`), and skip prebuilt `cargo nextest --archive-file` runs.
5. **`CB009`:** Skip non-PR release/beta/preview/canary binary-build matrices (`biomejs/biome`, `openai/codex`).
6. **`CB010`:** Group lightweight micro-jobs by `(runner, normalized if, write-permission signature)` so mutually exclusive conditional jobs and least-privilege jobs are never merged incorrectly.
7. **`CB011`:** Recognize git diff/range patterns (`git diff`, `base.sha`, `GITHUB_BASE_REF`, `--from-ref`, `pre-commit`, `autofix-ci/action`, `git-subtree-action`).
8. **`CB013`:** Ignore explicit `yarn --no-immutable`, `yarn dedupe --check`, `yarn` after an earlier `--immutable`/`--frozen-lockfile` install in the same job (`prettier/prettier`), and `npm install --no-save`.
9. **Parser robustness:** Zero fixes needed — `yaml`'s AST parser handled all **274** production workflows with **0 parse errors**.

---

## Reproducing This Benchmark

1. Fetch `.github/workflows/*.{yml,yaml}` from any public repository into a temporary folder (read-only).
2. Run:

```bash
npx --yes github:haiderfaraj162-lgtm/ci-burn ./path/to/repo --format json
```
