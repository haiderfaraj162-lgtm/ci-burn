# `ci-burn` Launch & OSS Growth Playbook

> **Principle:** 100% legitimate, developer-first, organic adoption. No spam, no fake stars, no drive-by PRs. Every step below builds genuine utility, visible maintenance discipline, and verifiable ecosystem usage.

---

## ⚡ 1-Click Launch & Publish Links

| Action | 1-Click Link |
| --- | --- |
| **Publish to GitHub Marketplace** | [Edit Release `v1.0.1`](https://github.com/haiderfaraj162-lgtm/ci-burn/releases/edit/v1.0.1) *(check "Publish this Action to the GitHub Marketplace")* — or [`v1.0.0`](https://github.com/haiderfaraj162-lgtm/ci-burn/releases/edit/v1.0.0) |
| **Upload `assets/social-preview.png`** (`1280x640`) | [Repository Settings](https://github.com/haiderfaraj162-lgtm/ci-burn/settings) *(scroll to Social preview -> Edit -> Upload)* |
| **Submit Show HN** *(Tue–Thu morning US ET)* | [Pre-filled Show HN Submission](https://news.ycombinator.com/submitlink?u=https%3A%2F%2Fgithub.com%2Fhaiderfaraj162-lgtm%2Fci-burn&t=Show%20HN%3A%20ci-burn%20-%20Find%20GitHub%20Actions%2060s%20round-up%20tax%20and%20YAML%20waste) |
| **Post to `r/devops`** *(Day 2)* | [Pre-filled `r/devops` Draft](https://www.reddit.com/r/devops/submit?type=TEXT&title=Auditing%2020%20popular%20OSS%20repos%20for%20GitHub%20Actions%20waste%20%26%2060s%20round-up%20tax%20%28MIT%20CLI%29) |
| **Post to `r/github`** *(Day 3)* | [Pre-filled `r/github` Draft](https://www.reddit.com/r/github/submit?type=TEXT&title=I%20built%20ci-burn%3A%20open-source%20GitHub%20Action%20%2B%20CLI%20that%20flags%20wasteful%20workflow%20YAML%20%28tested%20on%20274%20real%20workflows%29) |
| **Post to `r/programming`** *(Day 4 — benchmark link)* | [Pre-filled `r/programming` Draft](https://www.reddit.com/r/programming/submit?url=https%3A%2F%2Fgithub.com%2Fhaiderfaraj162-lgtm%2Fci-burn%2Fblob%2Fmain%2Fdocs%2FBENCHMARK_2026.md&title=We%20audited%20274%20GitHub%20Actions%20workflows%20across%2020%20popular%20OSS%20repos%20%28and%20killed%20173%20false%20positives%29) |
| **Pitch Console.dev** *(free newsletter)* | [Pre-filled `mailto:hello@console.dev`](mailto:hello@console.dev?subject=Tool%20submission%3A%20ci-burn%20-%20GitHub%20Actions%20cost%20%26%2060s%20round-up%20profiler&body=Hi%20Console%20team%2C%0A%0AI%27d%20like%20to%20submit%20ci-burn%20%28MIT%2C%20v1.0.1%29%20for%20consideration%3A%0Ahttps%3A%2F%2Fgithub.com%2Fhaiderfaraj162-lgtm%2Fci-burn%0A%0AIt%20complements%20actionlint%20%28syntax%29%20and%20zizmor%20%28security%29%20by%20checking%20GitHub%20Actions%20cost%2C%20CI%20speed%2C%20and%20the%2060-second%20per-job%20round-up%20tax.%0A%0A-%2015%20offline%20YAML%20rules%20%28CB001-CB015%29%2C%20SARIF%202.1.0%20%2B%20PR%20comment%20Action%20%28%3C1s%2C%20zero%20npm%20install%29%0A-%20Read-only%20--live%20profiler%20computing%20exact%2060s%20round-up%20tax%20using%202026%20runner%20rates%0A-%20Benchmarked%20on%20274%20real%20workflows%20across%2020%20popular%20OSS%20repos%20%280%20parse%20errors%29%0A%0ABest%2C%0AHaider) |

---

## ملخص سريع / قائمة التنفيذ السريعة (Quick Arabic Checklist)

خريطة الطريق المختصرة من النشر حتى التأهل لبرنامجي **OpenAI Codex for OSS** ثم **Claude for OSS**:

1. **قبل النشر (اليوم 1):**
   - تأكد من عدم بقاء أي نصوص مؤقتة (`YOUR_USERNAME` أو `[INSERT CONTACT EMAIL]`) في المستودع.
   - اضبط وصف المستودع والـ Topics (`github-actions`, `ci-cd`, `devops`, `cli`, `linter`, `finops`, `sarif`, `typescript`)، وفعّل **Private Vulnerability Reporting** و **Dependency Graph**.
   - **النشر الفوري عبر GitHub (لا يتطلب حساب npm أو `NPM_TOKEN`!):** أنشئ وسم `v1.0.0` + الوسم المتحرك `v1` لتفعيل `uses: haiderfaraj162-lgtm/ci-burn@v1` و `npx --yes github:haiderfaraj162-lgtm/ci-burn` وملف `ci-burn.mjs` المرفق في GitHub Releases، وانشر الـ Action في GitHub Actions Marketplace. *(النشر على npm اختياري لاحقًا.)*
   - افتح التذاكر الـ 5 الجاهزة بوسم `good first issue` الموجودة في القسم 2 أدناه قبل الإطلاق.
2. **أسبوع الإطلاق (الأسبوع 1):**
   - شعار `assets/demo.svg` مدمج بالفعل في `README.md` (يمكنك أيضًا إضافة GIF اختياري لتشغيل `ci-burn --live` لاحقًا).
   - انشر **Show HN** (الثلاثاء–الخميس، صباحًا بتوقيت شرق أمريكا) مع التعليق التقني الصادق وتابع الرد على كل سؤال تقني طوال اليوم.
   - انشر منشورات تقنية مخصصة (غير مكررة) في `r/devops` و `r/github` و `r/programming`، وأرسل للنشرات المجانية (`hello@console.dev`، Changelog News، TLDR DevOps، Node Weekly).
3. **التأهل والتقديم لـ OpenAI Codex for OSS (الأسابيع 3–8+):**
   - لا تقدّم في اليوم الأول؛ أطلق 3–4 إصدارات (`v1.0.1` إلى `v1.2.0`)، استجب للـ Issues/PRs خلال 24–48 ساعة، واجمع استخدامًا حقيقيًا (استهدف ~300+ نجمة عضوية و/أو تنزيلات npm ومستخدمي GitHub Action + تفاعل خارجي حقيقي).
   - قدّم عبر `https://openai.com/form/codex-for-oss/` باستخدام مسودة خطة الاستفادة من Codex (مراجعة PRs القواعد، فرز التذاكر، تحديث أسعار الـ Runners، وفحوصات الأمان).
4. **جسر الـ 12 شهرًا لـ Claude for OSS (عند بلوغ الحساب عامين):**
   - ركّز على المسارين الأقوى لـ `ci-burn`: الوصول إلى **500+ مستودع معتمد (`Used by`)** عبر `uses: owner/ci-burn@v1` و `package.json`، و/أو **20+ مساهمًا خارجيًا** عبر القواعد السهلة (`CB016`–`CB040+`).

---

## 1. Pre-Publish Checklist ("Channel Zero")

Complete every item below **before** sharing the repository publicly so first-time visitors convert into installs, Action users, and contributors.

### 1.1 Verify Repository Personalization

Confirm no unreplaced placeholder strings remain anywhere in the repository:

```powershell
Select-String -Path 'package.json','README.md','CONTRIBUTING.md','SECURITY.md','CHANGELOG.md','CODE_OF_CONDUCT.md','action.yml','src/reporters/sarif.ts','docs/LAUNCH_PLAYBOOK.md' -Pattern 'YOUR_USERNAME|INSERT CONTACT EMAIL'
```

### 1.2 GitHub Repository Settings

- **Repository name:** `ci-burn` (Public, MIT license auto-detected from `LICENSE`).
- **About -> Description:**
  > `actionlint checks syntax. zizmor checks security. ci-burn checks GitHub Actions cost, 60s round-up tax, and CI waste.`
- **About -> Website:** `https://github.com/haiderfaraj162-lgtm/ci-burn/releases/latest` *(or `https://www.npmjs.com/package/ci-burn` if you also publish to npm later)*
- **About -> Topics (exact 8 topics):**
  `github-actions`, `ci-cd`, `devops`, `cli`, `linter`, `finops`, `sarif`, `typescript`
- **Settings -> General -> Features:**
  - Enable **Issues**
  - Enable **Discussions** (optional Q&A for rule brainstorming)
  - Disable Wiki (keep docs version-controlled in `README.md` / `docs/`)
- **Settings -> Code security:**
  - Enable **Dependency graph** (required for GitHub `"Used by"` tracking!)
  - Enable **Private vulnerability reporting** (activates the Security Advisories flow referenced in `SECURITY.md`)
  - Enable **Dependabot alerts**
- **Settings -> Branches:**
  - Add branch protection / ruleset on `main` requiring CI checks (`typecheck`, `test`, `build`, `bundle`, dogfood) to pass before merge.
- **Labels to create:**
  - `good first issue`, `help wanted`, `rule-proposal`, `pricing-update`, `false-positive`, `triage`
- **Visual proof in `README.md`:**
  - `assets/demo.svg` is already embedded right below the tagline in `README.md` (crisp zero-dependency SVG showing static findings + the 61.0% 60s round-up tax bar). Optionally add a **Social Preview** image (`1280x640`) in **Settings -> General -> Social preview**.

### 1.3 GitHub-Native Distribution (No npm Token Required!)

`ci-burn` ships a committed, self-contained **`action-dist/`** bundle (`action-dist/index.mjs` and `action-dist/cli.mjs`), so ALL three distribution channels work straight from GitHub without needing an npm account or `NPM_TOKEN`:

1. **GitHub Action:** `uses: haiderfaraj162-lgtm/ci-burn@v1` (zero `npm install`, `<1s` startup)
2. **Instant CLI:** `npx --yes github:haiderfaraj162-lgtm/ci-burn`
3. **Standalone Release Asset:** `ci-burn.mjs` automatically attached to every GitHub Release by `.github/workflows/release.yml`

Verify everything locally before tagging (PowerShell-safe `npm.cmd` commands):

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run bundle
git diff --exit-code action-dist/
npm.cmd pack --dry-run
```

> **Optional — Publish to npm later:** `.github/workflows/release.yml` automatically skips `npm publish` when `NPM_TOKEN` is unset. Whenever you want to add `npx ci-burn` on npmjs.org, simply add an `NPM_TOKEN` repository secret (with 2FA/provenance) or run `npm.cmd login && npm.cmd publish --access public`.

### 1.4 Tag `v1.0.0`, Move Floating `v1` Tag, and List on GitHub Actions Marketplace

GitHub Actions users expect a floating major version tag (`uses: haiderfaraj162-lgtm/ci-burn@v1`) so they receive non-breaking rule/pricing updates automatically:

```powershell
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin v1.0.0

# Floating major tag for GitHub Action consumers (uses: haiderfaraj162-lgtm/ci-burn@v1)
git tag -fa v1 -m "Update floating v1 tag to v1.0.0"
git push origin v1 --force
```

Next, once `.github/workflows/release.yml` creates the `v1.0.0` GitHub Release (with `ci-burn.mjs` attached):
1. Edit the release notes to highlight `## [1.0.0]` from `CHANGELOG.md`.
2. Check **"Publish this Action to the GitHub Marketplace"** (uses `action.yml` metadata) under categories **Continuous integration** and **Code quality**.
3. On every subsequent `1.x.y` release, re-run `git tag -fa v1 -m "Update v1 tag to v1.x.y"` and `git push origin v1 --force`.

---

## 2. Five Ready-to-Open `good first issue` Tickets

Open these **5 distinct issues** *before* announcing on Show HN. Visitors frequently click the **Issues** tab to see whether a project is active and welcoming. None of these duplicate `CB001`–`CB015`.

---

### Issue 1 — `[Rule]: CB016 — Detect uncached Bun (oven-sh/setup-bun) and pnpm (pnpm/action-setup) workflows`

- **Labels:** `good first issue`, `help wanted`, `rule-proposal`
- **Body:**
  > ### Motivation
  > `CB005` covers `actions/setup-node`, `CB006` covers Python/uv, and `CB007` covers Go/Rust/Docker, but fast-growing **Bun** (`oven-sh/setup-bun`) and **pnpm** (`pnpm/action-setup`) workflows currently go unchecked when dependency caching is missing.
  >
  > ### Expected Behavior
  > Add rule **`CB016`** (`category: 'speed'`, `defaultSeverity: 'warning'`) that flags:
  > 1. Jobs using `oven-sh/setup-bun@*` without an `actions/cache@*` step targeting `~/.bun/install/cache` (or custom `BUN_INSTALL_CACHE_DIR`).
  > 2. Jobs using `pnpm/action-setup@*` followed by `pnpm install` without `actions/setup-node` `cache: 'pnpm'` or an explicit `actions/cache@*` step for the pnpm store.
  >
  > ### Acceptance Criteria
  > - [ ] Add `'CB016'` to `RuleId` in `src/types.ts`
  > - [ ] Implement `src/rules/cb016-uncached-bun-pnpm.ts` (~40–70 lines) with actionable `fixYaml`
  > - [ ] Register in `src/rules/index.ts`
  > - [ ] Add unit tests (bad Bun, bad pnpm, cached Bun, cached pnpm via `setup-node`, and `# ci-burn-ignore CB016`)
  > - [ ] Update `README.md` rules table and `CHANGELOG.md` (`[Unreleased]`)
  >
  > See `CONTRIBUTING.md` for a complete step-by-step rule guide!

---

### Issue 2 — `[Rule]: CB017 — Detect uncached Playwright browser installs and suggest sharding for slow E2E jobs`

- **Labels:** `good first issue`, `help wanted`, `rule-proposal`
- **Body:**
  > ### Motivation
  > `npx playwright install` downloads hundreds of megabytes of browser binaries on every CI run (~30–90s wasted per job, often pushing jobs across another 60s billing boundary). Additionally, unsharded E2E test commands on GitHub runners frequently become the CI critical-path bottleneck.
  >
  > ### Expected Behavior
  > Add rule **`CB017`** (`category: 'speed'`, `defaultSeverity: 'warning'`) that detects jobs running `playwright install` (via `npx`, `pnpm dlx`, `bunx`, or `yarn`) without:
  > - Caching `~/.cache/ms-playwright` (or `PLAYWRIGHT_BROWSERS_PATH`) via `actions/cache`, OR
  > - Running inside an official `mcr.microsoft.com/playwright` job `container:`.
  >
  > Include a `fixYaml` showing either the official Playwright container image or `actions/cache@v4` keyed on lockfile version, plus a short note on `--shard` for matrix parallelization.
  >
  > ### Acceptance Criteria
  > - [ ] Add `'CB017'` to `src/types.ts`
  > - [ ] Implement `src/rules/cb017-playwright-cache.ts` and register in `src/rules/index.ts`
  > - [ ] Guard against false positives when job specifies `container: mcr.microsoft.com/playwright:...` or `actions/cache`
  > - [ ] Add positive, negative, and container-image edge-case unit tests
  > - [ ] Update `README.md` and `CHANGELOG.md`

---

### Issue 3 — `[Rule]: CB018 — Detect Docker Buildx builds missing GHA layer cache (`cache-from`/`cache-to: type=gha`) or unguarded QEMU emulation`

- **Labels:** `good first issue`, `help wanted`, `rule-proposal`
- **Body:**
  > ### Motivation
  > While `CB007` performs basic Docker caching checks, production workflows using `docker/build-push-action` frequently forget `cache-from: type=gha` and `cache-to: type=gha,mode=max` — or run `docker/setup-qemu-action` for multi-arch (`linux/amd64,linux/arm64`) builds on every pull request instead of only on main/release tags (QEMU emulation can 5–10x build minutes).
  >
  > ### Expected Behavior
  > Add rule **`CB018`** (`category: 'billing'`, `defaultSeverity: 'warning'`) that inspects `docker/build-push-action@*` steps:
  > 1. Flags missing `cache-from` / `cache-to` (when neither `type=gha` nor registry cache `type=registry` is configured).
  > 2. Optionally emits an `info`/`warning` when `platforms:` includes multiple architectures on `pull_request` triggers alongside `docker/setup-qemu-action`.
  >
  > ### Acceptance Criteria
  > - [ ] Add `'CB018'` to `src/types.ts`
  > - [ ] Implement `src/rules/cb018-docker-buildx-cache.ts` and register in `src/rules/index.ts`
  > - [ ] Ignore `docker/build-push-action` steps that already use `type=gha` or `type=registry` caching
  > - [ ] Add unit tests covering Buildx uncached, GHA cached, registry cached, and PR multi-arch QEMU
  > - [ ] Update `README.md` and `CHANGELOG.md`

---

### Issue 4 — `[Feature]: Add self-hosted & third-party runner cost presets to .ciburnrc.json`

- **Labels:** `good first issue`, `help wanted`, `enhancement`
- **Body:**
  > ### Motivation
  > `ci-burn` already supports custom `customRunnerRates` in `.ciburnrc.json`, and ships accurate 2026 GitHub-hosted runner rates in `src/pricing.ts`. Teams using **self-hosted runners** (AWS EC2 Spot, GCP, Kubernetes ARC) or third-party runners (e.g., RunsOn, Blacksmith, Depot, Namespace) have to manually look up and enter per-minute estimates.
  >
  > ### Expected Behavior
  > Support a `"pricingPreset"` option in `.ciburnrc.json` (plus optional CLI flag `--pricing-preset`), e.g.:
  > - `"github-2026"` (default)
  > - `"self-hosted-aws-spot"` (documented rough estimate + easy per-label override)
  > - `"public-oss"` (`$0.00/min` for standard hosted runners, highlighting wall-clock minutes & round-up efficiency without dollar estimates)
  >
  > ### Acceptance Criteria
  > - [ ] Extend `CiBurnConfig` in `src/types.ts` and config loader in `src/config.ts`
  > - [ ] Define documented preset rate maps in `src/pricing.ts` (explicitly noting estimates vs. official GitHub rates)
  > - [ ] Ensure explicit `customRunnerRates` overrides always take precedence over presets
  > - [ ] Add unit tests in `tests/pricing.test.ts` and document in `README.md`

---

### Issue 5 — `[Feature]: Add CSV reporter (--format csv) for FinOps & spreadsheet exports`

- **Labels:** `good first issue`, `help wanted`, `enhancement`
- **Body:**
  > ### Motivation
  > Engineering managers and FinOps teams often paste `ci-burn --live` and static audit summaries into Google Sheets, Excel, or BI dashboards to track month-over-month CI cost reduction across dozens of repositories.
  >
  > ### Expected Behavior
  > Add a lightweight RFC-4180-compliant CSV reporter (zero new runtime dependencies!) accessible via `--format csv`:
  > - **Static mode columns:** `file,line,column,ruleId,severity,category,jobId,message,estimatedSavings`
  > - **Live mode columns:** `workflow,runs,actualSeconds,billedMinutes,roundUpTaxMinutes,roundUpTaxPercent,supersededMinutes,estimatedMonthlyCostUsd,estimatedMonthlyWasteUsd`
  >
  > ### Acceptance Criteria
  > - [ ] Implement `src/reporters/csv.ts` with proper RFC-4180 quoting/escaping (and CSV formula-injection neutralization for leading `=`, `+`, `-`, `@` characters in untrusted workflow names)
  > - [ ] Wire `--format csv` into `src/cli.ts` and export from `src/index.ts`
  > - [ ] Add unit tests covering escaping, special characters, static reports, and live reports
  > - [ ] Document `--format csv` in `README.md` and `CHANGELOG.md`

---

## 3. Launch Week Copy (Zero-Spam, Technical-First)

Stagger announcements across Week 1 so you can actually reply thoughtfully to every technical question and fix real bugs quickly.

### Day 1 (Tue–Thu, 08:30–10:30 AM US Eastern): Show HN

- **Primary Title (74 chars):**
  `Show HN: ci-burn – Find GitHub Actions 60s round-up tax and YAML waste`
- **Alternate Title (75 chars):**
  `Show HN: ci-burn – Linter and 60s billing round-up profiler for GitHub CI`
- **URL:** `https://github.com/haiderfaraj162-lgtm/ci-burn`

**Top Comment (post within 60 seconds of submitting — customize any repo stats with real numbers you measured!):**

> Hi HN — I built `ci-burn`, a zero-config MIT CLI and GitHub Action for finding cost waste, slow patterns, and the 60-second billing round-up tax in GitHub Actions workflows.
>
> The quick mental model: `actionlint` checks syntax, `zizmor` checks security, and `ci-burn` checks cost & CI efficiency.
>
> **Why I built it:**
> GitHub Actions bills private repos per job, rounded *up* to the next whole minute. A very common pattern I kept seeing was splitting fast checks (lint, typecheck, format, commitlint, lockfile check) into 5 separate 12–18 second jobs. Total actual compute: ~75 seconds. Total billed time: **5 full minutes** — roughly 75% pure round-up tax, multiplied across every push and PR. Combine that with missing `concurrency: cancel-in-progress`, duplicate `push` + `pull_request` triggers, missing `paths-ignore`, and uncached setup steps, and teams quietly burn hundreds of hours/dollars a month (and even on free public OSS repos, developers still wait in queues and burn wall-clock time).
>
> **How it works (two modes):**
> 1. **Static mode (`npx --yes github:haiderfaraj162-lgtm/ci-burn`):** 100% offline and zero-auth. Uses `yaml`'s AST/LineCounter (the only runtime dependency) to run 15 deterministic rules (`CB001`–`CB015`) with exact line/column numbers, copy-paste YAML fix snippets, inline `# ci-burn-ignore` directives, and Terminal/JSON/SARIF/Markdown output.
> 2. **Live mode (`npx --yes github:haiderfaraj162-lgtm/ci-burn --live`):** Connects *only* to the official GitHub REST API using your local `GITHUB_TOKEN` or `gh auth token` (`actions:read` read-only). It pulls recent workflow runs/jobs and calculates actual seconds vs. billed minutes, exact 60s round-up tax %, superseded-run waste, rerun burn, and estimated monthly USD using 2026 GitHub runner rates. Nothing is ever sent to any third-party server.
>
> **Battle-tested on 274 real workflows (2026-12-23):** Before posting, I ran `ci-burn` read-only across 20 popular OSS repos (`vitejs/vite`, `fastapi/fastapi`, `pydantic/pydantic`, `openai/codex`, `anthropics/claude-code`, `astral-sh/ruff`, `oven-sh/bun`, `biomejs/biome`, `cli/cli`, `prettier/prettier`, etc.) — **0 parse errors**, eliminated **173 false positives** (`924` -> `751`), and found:
> - **20/20 repos (100%)** had jobs missing `timeout-minutes` (`CB002`, 434 jobs — default 6h!)
> - **18/20 (90%)** lacked `paths`/`paths-ignore` filters (`CB004`)
> - **17/20 (85%)** lacked `concurrency: cancel-in-progress` (`CB001`)
> - **9/20 (45%)** had uncached `setup-node` (`CB005`) or unguarded `>= 6`-leg matrices (`CB009`)
> - **8/20 (40%)** omitted `retention-days` on `upload-artifact` (`CB012`, 120 calls defaulting to 90d)
> Full report: https://github.com/haiderfaraj162-lgtm/ci-burn/blob/main/docs/BENCHMARK_2026.md
>
> **Tradeoffs / limitations in v1.0:**
> - Static rules can't know every repo's intent (e.g., an intentional uncached matrix or required macOS job), so I built inline `# ci-burn-ignore` comments and `.ciburnrc.json` overrides from day one.
> - Live mode caps recent run lookback to stay fast and avoid hitting GitHub API rate limits on huge monorepos.
>
> Repo: https://github.com/haiderfaraj162-lgtm/ci-burn
>
> I'd love feedback from people running large GitHub Actions setups: which rules produce false positives on your real workflows, and what expensive CI anti-patterns should be `CB016+`?

**Show HN Day-Of Execution Tips:**
- Stay at your keyboard for the first 4–6 hours. Answer critiques directly without getting defensive.
- Whenever someone reports a legitimate false positive or missing rule, thank them, open a GitHub issue on the spot, and ship `v1.0.1` within 24–48 hours. Fast maintainer responsiveness converts skeptics into stars and contributors.

---

### Days 2–4: Targeted Non-Spam Reddit Posts

Never cross-post identical promotional blurbs. Check each subreddit's current self-promotion rules before posting, and lead with genuine engineering value.

#### 1. `r/devops` (Day 2 — Engineering Cost/FinOps Breakdown)

- **Title:** `Auditing GitHub Actions 60-second billing round-up tax across repos (built a small MIT CLI to measure it)`
- **Body:**
  > One sneaky GitHub Actions cost leak we kept running into wasn't slow builds — it was **fast micro-jobs**. Because GitHub bills each job rounded up to the next full minute, splitting lint/typecheck/format/schema checks into 5 separate 15-second jobs turns ~75s of compute into 5 billed minutes (75% round-up tax), before even counting duplicate `push` + `pull_request` runs or missing `concurrency: cancel-in-progress`.
  >
  > Since `actionlint` already owns syntax and `zizmor` owns security, I wrote a lightweight MIT TypeScript CLI + GitHub Action called **`ci-burn`** (1 runtime dep: `yaml`) to audit the cost/efficiency side:
  > - **Static mode (`npx --yes github:haiderfaraj162-lgtm/ci-burn`):** Offline YAML AST check for 15 rules (`CB001`–`CB015`: concurrency, timeouts, duplicate triggers, missing `paths-ignore`, uncached Node/Python/uv/Go/Rust/Docker, macOS/Windows on OS-agnostic jobs, micro-job splits, `fetch-depth: 0`, artifact `retention-days`, etc.) with YAML fix snippets and SARIF output.
  > - **Live mode (`npx --yes github:haiderfaraj162-lgtm/ci-burn --live`):** Uses read-only `actions:read` (`gh auth token` / `GITHUB_TOKEN`) against GitHub's API to compute actual compute seconds vs. billed minutes, exact round-up tax %, superseded runs, and estimated monthly spend using 2026 runner rates.
  >
  > I also benchmarked it read-only across **274 real workflows in 20 popular OSS repos** (Vite, FastAPI, Pydantic, Codex, Claude Code, Ruff, Bun, Biome, GitHub CLI, Prettier, etc.) — 0 parse errors, killed 173 false positives, and found **100%** missing `timeout-minutes` (434 jobs), **90%** missing `paths-ignore`, **85%** missing `concurrency: cancel-in-progress`, **45%** uncached `setup-node` / unguarded matrices, and **40%** omitting `retention-days` on artifacts (`CB012`, 120 calls). Full breakdown: https://github.com/haiderfaraj162-lgtm/ci-burn/blob/main/docs/BENCHMARK_2026.md
  >
  > Repo: https://github.com/haiderfaraj162-lgtm/ci-burn
  >
  > Curious what other subtle GitHub Actions billing traps your teams have caught (Docker Buildx QEMU? uncached Playwright browsers? self-hosted spot sizing?) — trying to prioritize what rules to add next.

#### 2. `r/github` (Day 3 — Practical Workflow Hygiene & GitHub Action)

- **Title:** `I built ci-burn: an open-source GitHub Action + CLI that flags wasteful workflow YAML (duplicate triggers, missing concurrency, 60s round-up tax)`
- **Body:**
  > If you maintain GitHub Actions workflows, you've probably seen PRs trigger double CI runs (`on: [push, pull_request]` without branch filters), old commits keep running after a force-push (missing `concurrency: cancel-in-progress`), or docs-only PRs run full test matrices.
  >
  > I just published **`ci-burn` v1.0.1** (MIT) to catch 15 common cost & CI speed issues statically (no auth needed) and optionally profile real 60-second billing round-up waste via `--live` (read-only `actions:read`, stays 100% local between your machine and GitHub's API).
  >
  > You can try it locally with `npx --yes github:haiderfaraj162-lgtm/ci-burn` or drop it into PRs via `uses: haiderfaraj162-lgtm/ci-burn@v1` (zero `npm install`, `<1s` startup, SARIF + sticky PR comment).
  >
  > We also tested it across 274 real workflows in 20 popular OSS repos (`0` parse errors, `173` false positives fixed): https://github.com/haiderfaraj162-lgtm/ci-burn/blob/main/docs/BENCHMARK_2026.md
  >
  > Repo: https://github.com/haiderfaraj162-lgtm/ci-burn — happy to fix any false positives you hit on your workflows!

#### 3. `r/programming` (Day 4 — Only if sharing a technical write-up / architecture post; respect subreddit rules on direct repo links)

- **Tip:** `r/programming` prefers deep technical posts over bare GitHub links. Publish a short, concrete technical post on your blog or GitHub Discussions/README section (*"How GitHub Actions' 60-Second Round-Up Tax Works — and Building a 1-Dependency YAML AST Linter + SARIF Profiler in TypeScript"*) detailing CST/AST line-accurate parsing with `yaml`'s `LineCounter`, why 15s split jobs cost 4x, and how SARIF v2.1.0 integrates with GitHub Code Scanning. Link that post (with zero clickbait).

---

### Days 3–5: Free Editorial Developer Newsletters

All of these are **100% free editorial curators** (no paid placements). Keep pitches short, technical, and verifiable.

#### 1. Console.dev (`hello@console.dev`)

- **Subject:** `Tool submission: ci-burn — open-source GitHub Actions cost & 60s round-up profiler`
- **Body:**
  > Hi Console team,
  >
  > I'd like to submit **`ci-burn`** (MIT, v1.0.0) for consideration:
  > https://github.com/haiderfaraj162-lgtm/ci-burn
  >
  > **What it does:** A lightweight TypeScript CLI and GitHub Action that audits `.github/workflows/*.yml` for 15 cost and CI latency anti-patterns (missing `concurrency`, duplicate triggers, uncached setup steps, split micro-jobs, missing `retention-days`, etc.) offline with line-accurate YAML fixes and SARIF output — plus a `--live` mode (read-only GitHub API) that calculates exact 60-second billing round-up tax, superseded-run waste, and monthly USD spend using 2026 runner rates.
  >
  > **Why it might interest readers:** Complements `actionlint` (syntax) and `zizmor` (security) by covering the cost/efficiency pillar with a single runtime dependency (`yaml`) and zero third-party telemetry.
  >
  > Best,
  > [Your Name]

#### 2. Changelog News (`https://changelog.com/news/submit`)

- **Title:** `ci-burn – Find GitHub Actions 60-second round-up tax and workflow YAML waste`
- **URL:** `https://github.com/haiderfaraj162-lgtm/ci-burn`
- **Note:** `MIT CLI + GitHub Action complementing actionlint and zizmor: runs 15 offline YAML cost/speed checks with SARIF output and a read-only --live profiler that quantifies GitHub's per-job 60s billing round-up tax.`

#### 3. TLDR / TLDR DevOps (`https://tldr.tech/submit`)

- **URL:** `https://github.com/haiderfaraj162-lgtm/ci-burn`
- **Blurb:** `ci-burn (MIT) is a zero-config CLI and GitHub Action that catches 15 GitHub Actions cost/speed anti-patterns statically and measures real 60-second billing round-up tax and superseded-run waste via GitHub's read-only API.`

#### 4. Node Weekly (Cooper Press submission form: `https://nodeweekly.com`)

- **URL:** `https://github.com/haiderfaraj162-lgtm/ci-burn`
- **Blurb:** `ci-burn: A 1-dependency (yaml) Node 20+/TypeScript CLI & GitHub Action that lints .github/workflows for CI cost/speed waste (with SARIF + fix snippets) and profiles GitHub Actions' 60-second billing round-up tax.`

#### 5. Awesome Lists (Week 2+, *after* real usage & clean docs)

Submit polite, rule-compliant PRs adding a single concise line to relevant curated lists (such as `awesome-actions` or FinOps lists), following each repository's exact PR template and sorting rules.

---

## 4. OpenAI Codex for Open Source Readiness (Weeks 3–8+)

Apply at **`https://openai.com/form/codex-for-oss/`** **only after** you have established visible, real-world traction and an active maintenance trail. OpenAI reviews applications on a rolling, case-by-case basis and filters out day-1 code dumps or vanity repos.

### 4.1 Readiness Gate Checklist (Target Before Applying)

- [ ] **Hard Prerequisites:**
  - Public GitHub profile & public `ci-burn` repository under MIT license
  - Verified **Primary Maintainer** (owner/admin permissions)
  - Valid OpenAI/ChatGPT account email + OpenAI Organization ID ready
- [ ] **Visible Active Maintenance Trail (Weeks 1–8):**
  - At least **3–4 semantic releases** shipped (`v1.0.0` -> `v1.0.1` -> `v1.1.0` -> `v1.2.0`) with clean `CHANGELOG.md` entries and moving `v1` Action tag
  - Consistent **<24–48h triage & response times** on community issues and PRs
  - At least **3–5+ merged external PRs** (e.g., `CB016`–`CB020` rules or false-positive fixes from contributors) and/or substantive external issue discussions
  - Security hygiene live: `SECURITY.md`, Private Vulnerability Reporting enabled, Dependabot/CI green
- [ ] **Real-World Adoption Signals:**
  - Target **~300+ organic GitHub stars** (stronger at 500–1,000+) **AND** measurable usage beyond stars:
  - Steady weekly **npm downloads** (`npm` package stats)
  - Verifiable **GitHub `"Used by"` dependent repositories** using `uses: haiderfaraj162-lgtm/ci-burn@v1` or `ci-burn` in `package.json`

### 4.2 Realistic Application Draft (`openai.com/form/codex-for-oss`)

Adapt the brackets below with your **exact, honest numbers and real links** at application time:

> **Project & Ecosystem Role:**
> `ci-burn` (`https://github.com/haiderfaraj162-lgtm/ci-burn`, npm: `ci-burn`, MIT) is an open-source GitHub Actions cost, 60-second billing round-up tax, and CI workflow efficiency profiler (CLI + programmatic TypeScript library + GitHub Action). While `actionlint` covers workflow syntax and `zizmor` covers security, `ci-burn` fills the missing FinOps and CI-speed pillar for repositories across any programming language.
>
> **Current Real-World Adoption & Maintenance Activity:**
> Since releasing `v1.0.0` on [DATE], `ci-burn` has shipped [N] semantic releases (currently `v1.x.y`), reached [X] GitHub stars, [Y] monthly npm downloads, and [Z] public dependent repositories using `uses: haiderfaraj162-lgtm/ci-burn@v1` / `ci-burn`. We have triaged [A] community issues and merged [B] external contributor PRs adding new static rules (`CB016`–`CB0XX`) and false-positive fixes (e.g., [link to 2–3 real merged external PRs]).
>
> **How We Will Use Codex / API Credits in Maintenance Workflows:**
> 1. **Automated Rule PR Review:** `ci-burn`'s modular 1-file-per-rule architecture attracts frequent community PRs adding `CB###` rules. We will use Codex to perform first-pass reviews checking YAML AST edge cases (reusable workflows, matrix expressions, conditional steps), SARIF output schema compliance, and positive/negative unit test coverage.
> 2. **Issue Triage & Minimal Fixture Reproduction:** Users frequently paste large, noisy workflow files when reporting false positives. Codex will help extract minimal, sanitized YAML test fixtures and classify incoming reports into parser bugs, rule false positives, or new rule proposals.
> 3. **GitHub Runner Pricing & Action Ecosystem Maintenance:** GitHub regularly updates runner SKUs, per-minute billing rates, and official action versions (`setup-node`, `setup-python`, `upload-artifact`, Docker Buildx). We will use Codex workflows to assist with verifying pricing table updates (`src/pricing.ts`), regenerating test cases, and drafting accurate `CHANGELOG.md` entries from merged PRs.
> 4. **Security & Parser Hardening:** Using Codex Security and targeted review runs to audit our YAML parser against malformed-input DoS edge cases, verify zero credential leakage in `--live` mode, and check `action.yml` against GitHub Actions workflow expression injection.

---

## 5. Claude for Open Source 12-Month Bridge (Year 1 -> Year 2)

Anthropic's **Claude for Open Source** program requires a **GitHub account ≥ 2 years old** (plus natural person 18+, supported region, OSI license, and public OSS activity in the past 90 days), and manually audits applications against gaming. Because your GitHub account is currently ~1 year old, the next 12 months give you a clean runway to hit **at least one** (ideally two!) Maintainer Track thresholds organically.

### 5.1 Maintainer Track Targets (Meet ANY ONE — Zero Gaming)

| Path | Official Threshold | How `ci-burn` Naturally Reaches It |
| --- | --- | --- |
| **Path A: Dependent Repos** *(Best Fit)* | **500+ dependent repositories** (or 100+ dependent packages) in GitHub Dependency Graph | Every public repo adding `uses: haiderfaraj162-lgtm/ci-burn@v1` in `.github/workflows/*.yml` **OR** `"ci-burn"` in `package.json` `devDependencies` automatically counts in GitHub's `"Used by"` graph! |
| **Path B: External Contributors** *(Strong Parallel Track)* | **20+ unique external contributors** with merged PRs in trailing 12 months | Modular 30–80 line `CB###` rules (`CB016`–`CB045+`), pricing presets, and reporter fixes make `ci-burn` unusually friendly to genuine first-time OSS contributors. |
| **Path C: Registry Downloads** | **200,000+ combined monthly downloads** across public registries | CI runs calling `npx ci-burn` or installing `ci-burn` via `npm ci` / composite Action compound installs on every commit/PR across adopter repos. |
| **Path D: External PR Backup Track** | **100+ merged substantive PRs** into public repos you do not own (trailing 12 months) | Independent personal lever: fix real bugs, workflow bottlenecks, or docs issues in OSS tools you actually use every week. *(Must be substantive and maintainer-welcomed — never trivial typo spam!)* |

### 5.2 Concrete Tactics for `"Used by"` Dependents (Path A)

1. **Keep the GitHub Action frictionless (`<5s`, zero secrets):** Maintain a rock-solid 3-line YAML example in `README.md` that triggers only on `paths: ['.github/workflows/**']` so adopters pay almost zero CI minutes to adopt `ci-burn`.
2. **Optimize GitHub Actions Marketplace discoverability:** Keep `action.yml` branding, description, and latest `v1` release notes crisp; publish each minor release to the Marketplace.
3. **First-class SARIF / Code Scanning integration:** Teams love tools that drop annotations directly onto PR workflow diffs in GitHub's Security tab without custom scripts.
4. **Never break `@v1`:** Maintain strict backwards compatibility on inputs/outputs across `v1.x` so adopters stay pinned to `uses: haiderfaraj162-lgtm/ci-burn@v1` long-term.

### 5.3 Concrete Tactics for 20+ External Contributors (Path B)

1. **Always keep 5–10 well-scoped `good first issue` tickets open** (new ecosystem rules: Gradle, Maven, Bazel, Swift/Xcode, Elixir, Ruby/Bundler, Terraform, Turborepo, Nx, Depot/Blacksmith runner presets).
2. **Fast, kind, high-standard reviews (<24–48h):** Give concrete, constructive feedback on edge cases and merge clean PRs promptly. Contributors who have a great first PR experience often come back for a second and recommend the repo to teammates.
3. **Credit every contributor** in `CHANGELOG.md` and GitHub Releases (`Thank you @handle!`).
4. **Hacktoberfest (October) with strict quality gates:** Add the `hacktoberfest` topic **only** if you have clear `CONTRIBUTING.md` guidelines and enforce real tests + fixtures — politely close spam/AI-slop PRs immediately with `invalid`/`spam` labels so every merged PR is genuinely valuable and passes manual program audits.

### 5.4 12-Month Execution Cadence

| Months | Focus | Concrete Milestones |
| --- | --- | --- |
| **Months 1–2** | Launch, bugfixes, early ecosystem rules | Publish `v1.0.0`, Show HN + Reddit + Newsletters, ship `v1.0.1`–`v1.2.0` (`CB016`–`CB020`), fast issue triage |
| **Months 3–4** | OpenAI Codex for OSS readiness & Marketplace polish | Hit 3–4+ releases, real external PRs, steady npm + Action usage -> submit `openai.com/form/codex-for-oss` |
| **Months 5–8** | Compounding Action `"Used by"` & contributor flywheel | Expand to `CB021`–`CB035` (JVM, Ruby, Terraform, monorepo caches, CSV/FinOps export, self-hosted presets); write 1–2 honest engineering case studies analyzing public OSS workflow speedups (never shaming repos!) |
| **Months 9–12** | Maturity, `v1.5+` / `v2.0` planning & Claude for OSS check | Audit `"Used by"` count, unique trailing-12m external contributors, monthly npm downloads, and 90-day public activity; apply for Claude for Open Source once GitHub account crosses 2 years old and at least one track is cleanly met |
