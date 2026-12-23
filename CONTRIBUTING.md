# Contributing to `ci-burn`

Thank you for your interest in contributing to **`ci-burn`**! Whether you are adding a new GitHub Actions cost/speed rule (`CB016+`), updating runner pricing rates, fixing a false positive, or improving documentation, we welcome your PRs and aim to review them quickly.

All contributors are expected to follow our [Code of Conduct](CODE_OF_CONDUCT.md). For security vulnerabilities, please follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

---

## Why Contributing Here Is Fast

`ci-burn` is intentionally modular: **every static analysis rule lives in one self-contained TypeScript file (~30–80 lines)** with a matching unit test and YAML fixture. You do not need to learn the whole codebase to ship a high-impact contribution.

High-value contributions include:

- **New static rules (`CB016+`)** — ecosystem caching (Bun, pnpm, Gradle, Playwright, etc.), matrix/runner inefficiencies, artifact/cache waste, or 60s round-up patterns.
- **False-positive fixes** — real-world workflow edge cases (reusable workflows, conditional steps, self-hosted runners).
- **Runner pricing & SKU updates** — keeping `src/pricing.ts` accurate whenever GitHub updates per-minute runner rates.
- **Reporters & live profiler improvements** — better terminal formatting, SARIF metadata, or new export formats (e.g., CSV).

---

## Local Development Setup

### Prerequisites

- **Node.js** `>= 20.0.0`
- **npm** (bundled with Node.js)
- **Git**

### Install & Verify

```bash
git clone https://github.com/haiderfaraj162-lgtm/ci-burn.git
cd ci-burn
npm install
npm test
npm run typecheck
npm run build
```

> **Windows PowerShell tip:** If your PowerShell execution policy blocks `npm.ps1`, run `npm.cmd install`, `npm.cmd test`, `npm.cmd run typecheck`, and `npm.cmd run build` instead.

### Useful Scripts

| Command | Purpose |
| --- | --- |
| `npm test` | Run the full Vitest unit & fixture test suite (`vitest run`) |
| `npm run typecheck` | Strict TypeScript type checking without emitting files (`tsc --noEmit`) |
| `npm run build` | Compile TypeScript to `dist/` (`tsc`) |
| `npm run dev` | Watch-mode TypeScript compilation (`tsc --watch`) |

### Minimal Dependency Policy

`ci-burn` deliberately keeps its runtime dependency footprint tiny (`yaml` only) so installs stay fast and supply-chain risk stays near zero. Please discuss in an issue before introducing any new runtime dependency.

---

## Existing Rules (`CB001`–`CB015`)

Before proposing or writing a new rule, check that it is not already covered:

| Rule ID | Category | Summary |
| --- | --- | --- |
| `CB001` | `billing` | Missing `concurrency` block with `cancel-in-progress: true` |
| `CB002` | `reliability` | Missing `timeout-minutes` on a job |
| `CB003` | `billing` | Duplicate `push` + `pull_request` triggers running twice on PRs |
| `CB004` | `billing` | Missing `paths` or `paths-ignore` filters on CI workflows |
| `CB005` | `speed` | Uncached `actions/setup-node` step |
| `CB006` | `speed` | Uncached `actions/setup-python` or `astral-sh/setup-uv` step |
| `CB007` | `speed` | Uncached Go, Rust, or Docker build/setup steps |
| `CB008` | `billing` | macOS or Windows runner used on OS-agnostic jobs (e.g., lint/docs) |
| `CB009` | `billing` | Unguarded `strategy.matrix` explosion |
| `CB010` | `billing` | Split micro-jobs triggering the 60-second round-up billing tax |
| `CB011` | `speed` | Unnecessary `fetch-depth: 0` on `actions/checkout` |
| `CB012` | `storage` | `actions/upload-artifact` missing explicit `retention-days` |
| `CB013` | `speed` | `npm install` used instead of `npm ci` |
| `CB014` | `billing` | High-frequency `schedule` cron trigger |
| `CB015` | `speed` | Redundant checkout/dependency install across serial jobs |

---

## How to Add a New Rule (`CB016+`)

Adding a rule typically takes 30–80 lines of clean TypeScript plus a focused unit test.

### 1. Reserve a Rule ID

Check [open issues](https://github.com/haiderfaraj162-lgtm/ci-burn/issues) and [open PRs](https://github.com/haiderfaraj162-lgtm/ci-burn/pulls) or open a **New Rule / Pricing Update** issue so two contributors don't claim the same `CB###` ID. Look for issues tagged [`good first issue`](https://github.com/haiderfaraj162-lgtm/ci-burn/labels/good%20first%20issue) for ready-to-build rules.

### 2. Register the `RuleId`

Add the new ID (e.g., `'CB016'`) to the `ALL_RULE_IDS` tuple in `src/types.ts` (`RuleId` is derived automatically from `ALL_RULE_IDS`).

### 3. Implement the Rule

Create a new rule module under `src/rules/` (either a standalone file such as `src/rules/cb016-uncached-bun.ts` or in the matching category file: `triggers.ts`, `runners.ts`, `caching.ts`, or `efficiency.ts`) implementing the `Rule` interface from `src/types.ts`.

> **ESM import note:** This package uses `"type": "module"` with TypeScript `NodeNext` module resolution, so always use `.js` extensions on relative TypeScript imports (e.g., `'../types.js'`).

```ts
import type { CiBurnConfig, Diagnostic, ParsedWorkflow, Rule } from '../types.js';

export const cb016UncachedBun: Rule = {
  id: 'CB016',
  title: 'Uncached Bun setup',
  category: 'speed',
  defaultSeverity: 'warning',
  description: 'Detects oven-sh/setup-bun without caching the Bun install directory.',
  check(workflow: ParsedWorkflow, _config: CiBurnConfig): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];

    for (const job of workflow.jobs) {
      const hasCacheStep = job.steps.some((step) => step.uses?.startsWith('actions/cache@'));

      for (const step of job.steps) {
        if (!step.uses?.startsWith('oven-sh/setup-bun@')) continue;
        if (hasCacheStep) continue;

        const loc = step.usesLoc ?? step.loc;
        diagnostics.push({
          ruleId: 'CB016',
          severity: 'warning',
          category: 'speed',
          file: workflow.file,
          line: loc.line,
          column: loc.column,
          endLine: loc.endLine,
          jobId: job.id,
          message: `Job "${job.id}" uses oven-sh/setup-bun without dependency caching.`,
          why: 'Re-downloading dependencies on every run adds 15–60s of wall-clock latency and billable runner minutes.',
          fixYaml: [
            '- uses: actions/cache@v4',
            '  with:',
            '    path: ~/.bun/install/cache',
            "    key: bun-${{ runner.os }}-${{ hashFiles('**/bun.lock', '**/bun.lockb') }}",
          ].join('\n'),
          estimatedSavings: '15–45s per run',
        });
      }
    }

    return diagnostics;
  },
};
```

**Design guidelines for great rules:**

- **Exact positions:** Always attach the 1-based `line` and `column` (and optional `endLine`) from the parsed YAML AST node (`step.usesLoc`, `step.runLoc`, `step.withLocs`, `step.loc`, `job.loc`, `workflow.loc`, etc.).
- **Zero noise:** Err on the side of avoiding false positives. Document any intentional exclusions in comments and tests.
- **Actionable fixes:** Provide a copy-pasteable `fixYaml` snippet and a concise `why` explaining the real cost or latency impact.
- **Inline ignores work automatically:** The engine respects `# ci-burn-ignore CBXXX`, `# ci-burn-ignore-next-line CBXXX -- reason`, and `# ci-burn-ignore-file` directives without extra rule code.

### 4. Export & Register the Rule

Add your new rule to `ALL_RULES` in `src/rules/index.ts`.

### 5. Write Unit Tests & Fixtures

Add tests under `tests/` (and any YAML fixture files under `tests/fixtures/`) covering:

1. **Positive case ("bad" workflow):** Triggers your rule at the expected `line` and `ruleId`.
2. **Negative case ("good" workflow):** Produces zero diagnostics when properly configured.
3. **Edge cases:** Reusable workflows (`uses:` job calls), conditional steps, alternative valid caching patterns, or `# ci-burn-ignore CBXXX`.

Run `npm test` and `npm run typecheck` to confirm everything passes cleanly.

### 6. Update Docs

- Add the rule to the rules table in `README.md` (and `CONTRIBUTING.md` if applicable).
- Add a bullet under `## [Unreleased]` in `CHANGELOG.md`.

---

## Updating Runner Pricing

When GitHub changes per-minute runner rates or introduces new runner SKUs:

1. Cite the official GitHub Actions billing documentation URL in your PR description and inline comment in `src/pricing.ts`.
2. Update `RUNNER_RATES_USD_PER_MIN` / `resolveRunnerRate` in `src/pricing.ts`.
3. Update and verify `tests/pricing.test.ts`.

---

## Commit Conventions

We follow [Conventional Commits](https://www.conventionalcommits.org/):

- `feat(rules): add CB016 uncached Bun setup rule`
- `fix(parser): handle empty mapping in workflow triggers`
- `fix(cb008): ignore macos runner when xcodebuild is invoked`
- `docs: document SARIF integration in README`
- `test(pricing): add 2026 larger Linux runner SKU tests`
- `chore(deps): bump vitest`

Keep commits focused and atomic so release notes stay clear.

---

## Pull Request Checklist

Before requesting review, please verify:

- [ ] `npm run typecheck` passes with zero errors
- [ ] `npm test` passes with zero failures
- [ ] `npm run build` succeeds cleanly
- [ ] New rules include positive, negative, and edge-case tests plus a YAML fixture/snippet
- [ ] No new runtime dependencies were added without prior discussion
- [ ] `README.md` and `CHANGELOG.md` (`[Unreleased]`) are updated for user-facing changes
- [ ] No real tokens, private repo URLs, or secrets appear in test fixtures

Thank you for helping make GitHub Actions faster and less wasteful for everyone!
