import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, mergeConfig } from '../src/config.js';
import { parseWorkflowString } from '../src/parser.js';
import {
  ALL_RULES,
  RULES_BY_ID,
  analyzeTarget,
  runStaticRules,
} from '../src/rules/index.js';
import { ALL_RULE_IDS } from '../src/types.js';
import type { Diagnostic, RuleId } from '../src/types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.join(__dirname, 'fixtures');
const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

function checkSingleRule(
  ruleId: RuleId,
  yamlText: string,
  fileName = '.github/workflows/ci.yml',
): Diagnostic[] {
  const wf = parseWorkflowString(yamlText, fileName, fileName);
  expect(wf.parseErrors).toEqual([]);
  return RULES_BY_ID[ruleId].check(wf, DEFAULT_CONFIG);
}

describe('Rule registry metadata', () => {
  it('registers all 15 canonical rules CB001–CB015 in order with complete metadata', () => {
    expect(ALL_RULES).toHaveLength(15);
    expect(ALL_RULES.map((r) => r.id)).toEqual([...ALL_RULE_IDS]);

    for (const id of ALL_RULE_IDS) {
      const rule = RULES_BY_ID[id];
      expect(rule).toBeDefined();
      expect(rule.id).toBe(id);
      expect(rule.title.length).toBeGreaterThan(3);
      expect(rule.description.length).toBeGreaterThan(10);
      expect(['billing', 'speed', 'storage', 'reliability']).toContain(rule.category);
      expect(['error', 'warning', 'info']).toContain(rule.defaultSeverity);
    }
  });
});

describe('CB001: Missing concurrency with cancel-in-progress', () => {
  it('triggers on PR/push workflow without concurrency block at exact on: line', () => {
    const yaml = `name: CI
on:
  pull_request:
    branches: [main]
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - run: npm test
`;
    const diags = checkSingleRule('CB001', yaml);
    expect(diags).toHaveLength(1);
    expect(diags[0].ruleId).toBe('CB001');
    expect(diags[0].line).toBe(2);
    expect(diags[0].column).toBe(1);
    expect(diags[0].fixYaml).toContain('cancel-in-progress: true');
    expect(diags[0].estimatedSavings).toBeTruthy();
  });

  it('triggers when concurrency exists without cancel-in-progress: true', () => {
    const yaml = `name: CI
on: pull_request
concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: false
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
`;
    const diags = checkSingleRule('CB001', yaml);
    expect(diags).toHaveLength(1);
    expect(diags[0].line).toBe(3);
  });

  it('does not trigger when cancel-in-progress is true or expression-controlled', () => {
    const yaml = `name: CI
on:
  push:
    branches: [main]
  pull_request:
concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: \${{ github.ref != 'refs/heads/main' }}
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
`;
    expect(checkSingleRule('CB001', yaml)).toEqual([]);
  });

  it('skips workflow_dispatch-only, tag release, and deploy workflows', () => {
    const manualOnly = `name: Manual Task
on: workflow_dispatch
jobs:
  run:
    runs-on: ubuntu-latest
    steps:
      - run: echo ok
`;
    const releaseTag = `name: Release
on:
  push:
    tags:
      - 'v*'
jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - run: npm publish
`;
    const deployEnv = `name: Deploy Production
on:
  push:
    branches: [main]
jobs:
  deploy:
    environment: production
    runs-on: ubuntu-latest
    steps:
      - run: ./deploy.sh
`;
    expect(checkSingleRule('CB001', manualOnly)).toEqual([]);
    expect(checkSingleRule('CB001', releaseTag, '.github/workflows/release.yml')).toEqual([]);
    expect(checkSingleRule('CB001', deployEnv, '.github/workflows/deploy.yml')).toEqual([]);
  });
});

describe('CB002: Missing timeout-minutes', () => {
  it('triggers on non-reusable job missing timeout-minutes with exact job line', () => {
    const yaml = `on: push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - run: npm run build
`;
    const diags = checkSingleRule('CB002', yaml);
    expect(diags).toHaveLength(1);
    expect(diags[0].ruleId).toBe('CB002');
    expect(diags[0].jobId).toBe('build');
    expect(diags[0].line).toBe(3);
    expect(diags[0].column).toBe(3);
    expect(diags[0].fixYaml).toContain('timeout-minutes: 15');
  });

  it('skips jobs with timeout-minutes and reusable workflow calls', () => {
    const yaml = `on: push
jobs:
  safe:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - run: echo ok
  reusable:
    uses: org/repo/.github/workflows/shared.yml@main
`;
    expect(checkSingleRule('CB002', yaml)).toEqual([]);
  });
});

describe('CB003: Duplicate push + pull_request triggers', () => {
  it('triggers when push and pull_request both run unfiltered', () => {
    const yaml = `name: CI
on:
  push:
  pull_request:
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
`;
    const diags = checkSingleRule('CB003', yaml);
    expect(diags).toHaveLength(1);
    expect(diags[0].ruleId).toBe('CB003');
    expect(diags[0].severity).toBe('error');
    expect(diags[0].line).toBe(3);
    expect(diags[0].fixYaml).toContain('branches: [main]');
  });

  it('triggers on array form on: [push, pull_request]', () => {
    const yaml = `on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
`;
    const diags = checkSingleRule('CB003', yaml);
    expect(diags).toHaveLength(1);
    expect(diags[0].line).toBe(1);
  });

  it('does not trigger when push filters branches or tags', () => {
    const branchFiltered = `on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
`;
    const tagFiltered = `on:
  push:
    tags: ['v*']
  pull_request:
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
`;
    expect(checkSingleRule('CB003', branchFiltered)).toEqual([]);
    expect(checkSingleRule('CB003', tagFiltered)).toEqual([]);
  });
});

describe('CB004: Missing paths / paths-ignore filters', () => {
  it('triggers on CI workflow without paths or paths-ignore', () => {
    const yaml = `name: CI
on:
  pull_request:
    branches: [main]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
`;
    const diags = checkSingleRule('CB004', yaml);
    expect(diags).toHaveLength(1);
    expect(diags[0].ruleId).toBe('CB004');
    expect(diags[0].line).toBe(2);
    expect(diags[0].fixYaml).toContain('paths-ignore:');
  });

  it('skips workflows with paths-ignore, dorny/paths-filter, release, or schedule-only', () => {
    const withPathsIgnore = `name: CI
on:
  pull_request:
    paths-ignore:
      - '**.md'
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
`;
    const withPathsFilterAction = `name: CI
on:
  pull_request:
jobs:
  changes:
    runs-on: ubuntu-latest
    steps:
      - uses: dorny/paths-filter@v3
`;
    const scheduleOnly = `name: Nightly
on:
  schedule:
    - cron: '0 3 * * *'
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
`;
    const releaseWf = `name: Release
on:
  push:
    branches: [main]
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - run: npm publish
`;
    expect(checkSingleRule('CB004', withPathsIgnore)).toEqual([]);
    expect(checkSingleRule('CB004', withPathsFilterAction)).toEqual([]);
    expect(checkSingleRule('CB004', scheduleOnly)).toEqual([]);
    expect(checkSingleRule('CB004', releaseWf, '.github/workflows/release.yml')).toEqual([]);
  });
});

describe('CB005: Uncached actions/setup-node', () => {
  it('triggers on actions/setup-node without cache at exact uses line', () => {
    const yaml = `on: push
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm ci
`;
    const diags = checkSingleRule('CB005', yaml);
    expect(diags).toHaveLength(1);
    expect(diags[0].ruleId).toBe('CB005');
    expect(diags[0].line).toBe(8);
    expect(diags[0].jobId).toBe('test');
    expect(diags[0].fixYaml).toContain("cache: 'npm'");
  });

  it('skips when setup-node has cache or job has actions/cache', () => {
    const withBuiltInCache = `on: push
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
`;
    const withActionsCache = `on: push
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - uses: actions/cache@v4
        with:
          path: ~/.npm
          key: npm-\${{ hashFiles('package-lock.json') }}
`;
    expect(checkSingleRule('CB005', withBuiltInCache)).toEqual([]);
    expect(checkSingleRule('CB005', withActionsCache)).toEqual([]);
  });
});

describe('CB006: Uncached Python / uv setup', () => {
  it('triggers on setup-python without cache and setup-uv without enable-cache: true', () => {
    const yaml = `on: push
jobs:
  py:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
      - run: pip install -r requirements.txt
  uv:
    runs-on: ubuntu-latest
    steps:
      - uses: astral-sh/setup-uv@v5
      - run: uv sync
`;
    const diags = checkSingleRule('CB006', yaml);
    expect(diags).toHaveLength(2);
    expect(diags[0].line).toBe(6);
    expect(diags[0].jobId).toBe('py');
    expect(diags[0].fixYaml).toContain("cache: 'pip'");
    expect(diags[1].line).toBe(13);
    expect(diags[1].jobId).toBe('uv');
    expect(diags[1].fixYaml).toContain('enable-cache: true');
  });

  it('skips when cache / enable-cache: true / actions/cache is present', () => {
    const safe = `on: push
jobs:
  py:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
          cache: pip
  uv:
    runs-on: ubuntu-latest
    steps:
      - uses: astral-sh/setup-uv@v5
        with:
          enable-cache: true
  custom:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-python@v5
      - uses: actions/cache@v4
        with:
          path: ~/.cache/pip
          key: pip
`;
    expect(checkSingleRule('CB006', safe)).toEqual([]);
  });
});

describe('CB007: Uncached Go, Rust, or Docker build steps', () => {
  it('triggers on uncached setup-go (v3 or cache: false), cargo runs, and docker/build-push-action', () => {
    const yaml = `on: push
jobs:
  go-job:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-go@v3
        with:
          go-version: '1.23'
      - run: go test ./...
  go-disabled:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-go@v5
        with:
          go-version: '1.23'
          cache: false
      - run: go test ./...
  rust-job:
    runs-on: ubuntu-latest
    steps:
      - run: cargo check
      - run: cargo test
  docker-job:
    runs-on: ubuntu-latest
    steps:
      - uses: docker/build-push-action@v6
        with:
          context: .
`;
    const diags = checkSingleRule('CB007', yaml);
    expect(diags).toHaveLength(4);
    expect(diags[0]).toMatchObject({ jobId: 'go-job', line: 6 });
    expect(diags[0].fixYaml).toContain('cache: true');
    expect(diags[1]).toMatchObject({ jobId: 'go-disabled', line: 13 });
    expect(diags[1].message).toContain('cache: false');
    expect(diags[2]).toMatchObject({ jobId: 'rust-job', line: 21 });
    expect(diags[2].fixYaml).toContain('Swatinem/rust-cache');
    expect(diags[3]).toMatchObject({ jobId: 'docker-job', line: 26 });
    expect(diags[3].fixYaml).toContain('cache-from: type=gha');
    expect(diags[3].fixYaml).toContain('cache-to: type=gha,mode=max');
  });

  it('skips properly cached Go, Rust, and Docker builds', () => {
    const safe = `on: push
jobs:
  go-job:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-go@v5
        with:
          go-version: '1.23'
          cache: true
  rust-job:
    runs-on: ubuntu-latest
    steps:
      - uses: Swatinem/rust-cache@v2
      - run: cargo test
  docker-job:
    runs-on: ubuntu-latest
    steps:
      - uses: docker/build-push-action@v6
        with:
          context: .
          cache-from: type=gha
          cache-to: type=gha,mode=max
`;
    expect(checkSingleRule('CB007', safe)).toEqual([]);
  });
});

describe('CB008: Expensive macOS/Windows runner on OS-agnostic jobs', () => {
  it('triggers on macOS lint and Windows docs jobs with exact runs-on line', () => {
    const yaml = `on: pull_request
jobs:
  lint:
    runs-on: macos-14
    steps:
      - uses: actions/checkout@v4
      - run: npm run lint
  docs:
    name: Spellcheck Docs
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - run: npx cspell "docs/**/*.md"
`;
    const diags = checkSingleRule('CB008', yaml);
    expect(diags).toHaveLength(2);
    expect(diags[0]).toMatchObject({ ruleId: 'CB008', jobId: 'lint', line: 4 });
    expect(diags[0].fixYaml).toContain('runs-on: ubuntu-latest');
    expect(diags[1]).toMatchObject({ ruleId: 'CB008', jobId: 'docs', line: 10 });
    expect(diags[1].fixYaml).toContain('runs-on: ubuntu-latest');
  });

  it('does not false-positive on native macOS/Windows builds, tests, or Linux runners', () => {
    const safe = `on: pull_request
jobs:
  ios-build:
    runs-on: macos-14
    steps:
      - uses: actions/checkout@v4
      - run: xcodebuild -scheme App build
  swift-lint-native:
    runs-on: macos-14
    steps:
      - uses: actions/checkout@v4
      - run: swift test
  windows-dotnet:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - shell: pwsh
        run: dotnet test
  linux-lint:
    runs-on: ubuntu-latest
    steps:
      - run: npm run lint
  self-hosted-lint:
    runs-on: [self-hosted, macOS]
    steps:
      - run: npm run lint
`;
    expect(checkSingleRule('CB008', safe)).toEqual([]);
  });
});

describe('CB009: Unguarded strategy.matrix explosion', () => {
  it('triggers on >=6 combinations missing fail-fast and on full multi-OS PR cross-products', () => {
    const missingFailFast = `on: push
jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node: [18, 20, 22]
        db: [pg15, pg16]
    steps:
      - run: npm test
`;
    const diags1 = checkSingleRule('CB009', missingFailFast);
    expect(diags1).toHaveLength(1);
    expect(diags1[0].ruleId).toBe('CB009');
    expect(diags1[0].line).toBe(6);
    expect(diags1[0].message).toContain('6-combination');
    expect(diags1[0].fixYaml).toContain('fail-fast: true');

    const prCrossProduct = `on: pull_request
jobs:
  compat:
    runs-on: \${{ matrix.os }}
    strategy:
      fail-fast: true
      matrix:
        os: [ubuntu-latest, macos-14, windows-latest]
        node: [18, 20, 22]
    steps:
      - run: npm test
`;
    const diags2 = checkSingleRule('CB009', prCrossProduct);
    expect(diags2).toHaveLength(1);
    expect(diags2[0].line).toBe(7);
    expect(diags2[0].message).toContain('9-combination');
  });

  it('skips small matrices (<6), single-OS matrices with fail-fast: true, and non-PR scheduled matrices', () => {
    const safe = `on:
  pull_request:
  schedule:
    - cron: '0 3 * * *'
jobs:
  small:
    runs-on: \${{ matrix.os }}
    strategy:
      matrix:
        os: [ubuntu-latest, macos-14]
        node: [20, 22]
    steps:
      - run: npm test
  guarded-linux:
    runs-on: ubuntu-latest
    strategy:
      fail-fast: true
      matrix:
        node: [18, 20, 22]
        shard: [1, 2]
    steps:
      - run: npm test
  nightly-full:
    if: github.event_name == 'schedule'
    runs-on: \${{ matrix.os }}
    strategy:
      fail-fast: true
      matrix:
        os: [ubuntu-latest, macos-14, windows-latest]
        node: [18, 20, 22]
    steps:
      - run: npm test
`;
    expect(checkSingleRule('CB009', safe)).toEqual([]);
  });
});

describe('CB010: Micro-job 60-second round-up tax risk', () => {
  it('triggers when >=3 tiny independent lightweight jobs share the same runner', () => {
    const yaml = `on: pull_request
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm run lint
  format:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npx prettier --check .
  typecheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npx tsc --noEmit
`;
    const diags = checkSingleRule('CB010', yaml);
    expect(diags).toHaveLength(1);
    expect(diags[0].ruleId).toBe('CB010');
    expect(diags[0].line).toBe(3);
    expect(diags[0].message).toContain('3 lightweight micro-jobs');
    expect(diags[0].fixYaml).toContain('checks:');
  });

  it('skips fewer than 3 micro-jobs and skips heavy test/build jobs', () => {
    const heavyJobs = `on: pull_request
jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm test
  integration-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm run test:integration
  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npx playwright test
`;
    const twoSmallJobs = `on: pull_request
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm run lint
  typecheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npx tsc --noEmit
`;
    expect(checkSingleRule('CB010', heavyJobs)).toEqual([]);
    expect(checkSingleRule('CB010', twoSmallJobs)).toEqual([]);
  });
});

describe('CB011: Unnecessary fetch-depth: 0 on actions/checkout', () => {
  it('triggers at exact fetch-depth line on regular CI job', () => {
    const yaml = `on: pull_request
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - run: npm test
`;
    const diags = checkSingleRule('CB011', yaml);
    expect(diags).toHaveLength(1);
    expect(diags[0].ruleId).toBe('CB011');
    expect(diags[0].line).toBe(8);
    expect(diags[0].fixYaml).toContain('fetch-depth: 1');
  });

  it('skips shallow clones and release/changelog/Sonar/CodeQL jobs', () => {
    const safe = `on: pull_request
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 1
  sonar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: SonarSource/sonarcloud-github-action@master
  codeql:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: github/codeql-action/init@v3
  changelog:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - run: npx conventional-changelog -p angular
`;
    expect(checkSingleRule('CB011', safe)).toEqual([]);
  });
});

describe('CB012: actions/upload-artifact missing retention-days', () => {
  it('triggers when retention-days is omitted on upload-artifact', () => {
    const yaml = `on: push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/upload-artifact@v4
        with:
          name: coverage
          path: coverage/
`;
    const diags = checkSingleRule('CB012', yaml);
    expect(diags).toHaveLength(1);
    expect(diags[0].ruleId).toBe('CB012');
    expect(diags[0].line).toBe(6);
    expect(diags[0].category).toBe('storage');
    expect(diags[0].fixYaml).toContain('retention-days: 7');
  });

  it('skips when retention-days is explicitly specified', () => {
    const yaml = `on: push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/upload-artifact@v4
        with:
          name: coverage
          path: coverage/
          retention-days: 7
`;
    expect(checkSingleRule('CB012', yaml)).toEqual([]);
  });
});

describe('CB013: npm install / unpinned yarn install', () => {
  it('triggers on npm install, npm i, yarn install, and bare yarn at exact run line', () => {
    const yaml = `on: push
jobs:
  js:
    runs-on: ubuntu-latest
    steps:
      - run: npm install
      - run: NODE_ENV=ci npm i --legacy-peer-deps
      - run: yarn install
      - run: yarn
`;
    const diags = checkSingleRule('CB013', yaml);
    expect(diags).toHaveLength(4);
    expect(diags.map((d) => d.line)).toEqual([6, 7, 8, 9]);
    expect(diags[0].fixYaml).toBe('- run: npm ci');
    expect(diags[2].fixYaml).toBe('- run: yarn install --frozen-lockfile');
  });

  it('ignores npm ci, npm install -g, yarn --frozen-lockfile/--immutable, pnpm install, and echo strings', () => {
    const safe = `on: push
jobs:
  js:
    runs-on: ubuntu-latest
    steps:
      - run: npm ci
      - run: npm install -g turbo
      - run: npm i --global vercel
      - run: yarn install --frozen-lockfile
      - run: yarn install --immutable
      - run: yarn test
      - run: pnpm install
      - run: echo "Run npm install locally"
`;
    expect(checkSingleRule('CB013', safe)).toEqual([]);
  });
});

describe('CB014: High-frequency schedule cron', () => {
  it('triggers on <=30 min crons and unguarded hourly crons at exact cron line', () => {
    const yaml = `on:
  schedule:
    - cron: '*/15 * * * *'
    - cron: '0 * * * *'
jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - run: ./sync.sh
`;
    const diags = checkSingleRule('CB014', yaml);
    expect(diags).toHaveLength(2);
    expect(diags[0]).toMatchObject({ ruleId: 'CB014', severity: 'error', line: 3 });
    expect(diags[0].fixYaml).toContain("cron: '0 3 * * *'");
    expect(diags[1]).toMatchObject({ ruleId: 'CB014', severity: 'error', line: 4 });
  });

  it('skips daily/6-hourly schedules and output-guarded hourly pollers', () => {
    const daily = `on:
  schedule:
    - cron: '0 3 * * *'
    - cron: '0 */6 * * *'
jobs:
  nightly:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
`;
    const guardedHourly = `on:
  schedule:
    - cron: '0 * * * *'
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - id: diff
        run: echo "changed=false" >> $GITHUB_OUTPUT
  run-heavy:
    needs: check
    if: needs.check.outputs.changed == 'true'
    runs-on: ubuntu-latest
    steps:
      - run: ./build.sh
`;
    expect(checkSingleRule('CB014', daily)).toEqual([]);
    expect(checkSingleRule('CB014', guardedHourly)).toEqual([]);
  });
});

describe('CB015: Redundant checkout + dependency install across >=3 serial jobs', () => {
  it('triggers when >=3 serial needs: jobs repeat checkout + install without cache/artifact sharing', () => {
    const yaml = `on: push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm run build
  test:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm test
  package:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm pack
`;
    const diags = checkSingleRule('CB015', yaml);
    expect(diags).toHaveLength(1);
    expect(diags[0].ruleId).toBe('CB015');
    expect(diags[0].line).toBe(3);
    expect(diags[0].message).toContain('build -> test -> package');
    expect(diags[0].fixYaml).toContain('upload-artifact');
  });

  it('skips 2-job chains, parallel jobs, artifact-sharing chains, and fully cached chains', () => {
    const twoSerial = `on: push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
  test:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
`;
    const artifactSharing = `on: push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - uses: actions/upload-artifact@v4
        with:
          name: dist
          path: dist/
          retention-days: 1
  test:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/download-artifact@v4
      - run: npm ci
  package:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
`;
    const allCached = `on: push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
  test:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
  package:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
`;
    expect(checkSingleRule('CB015', twoSerial)).toEqual([]);
    expect(checkSingleRule('CB015', artifactSharing)).toEqual([]);
    expect(checkSingleRule('CB015', allCached)).toEqual([]);
  });
});

describe('Fixtures, engine integration, and config/ignore handling', () => {
  it('returns 0 diagnostics and healthScore 100 on clean-ci.yml', async () => {
    const report = await analyzeTarget(path.join(FIXTURES_DIR, 'clean-ci.yml'));
    expect(report.filesScanned).toBe(1);
    expect(report.summary.parseErrors).toBe(0);
    expect(report.diagnostics).toEqual([]);
    expect(report.summary.total).toBe(0);
    expect(report.healthScore).toBe(100);
  });

  it('detects full suite of CI waste rules in bloated-ci.yml with accurate locations and fixYaml', async () => {
    const report = await analyzeTarget(path.join(FIXTURES_DIR, 'bloated-ci.yml'));
    expect(report.filesScanned).toBe(1);
    expect(report.summary.parseErrors).toBe(0);

    const ruleIds = new Set(report.diagnostics.map((d) => d.ruleId));
    for (const expected of [
      'CB001',
      'CB002',
      'CB003',
      'CB004',
      'CB005',
      'CB008',
      'CB009',
      'CB011',
      'CB012',
      'CB013',
      'CB014',
      'CB015',
    ] as RuleId[]) {
      expect(ruleIds.has(expected), `Expected ${expected} in bloated-ci.yml`).toBe(true);
    }

    expect(report.healthScore).toBeLessThan(50);
    const cb014 = report.diagnostics.find((d) => d.ruleId === 'CB014');
    expect(cb014).toBeDefined();
    expect(cb014?.why).toContain('$904.32/mo');
    expect(cb014?.why).toContain('13 jobs/run');
    expect(cb014?.estimatedSavings).toContain('~99%');
    expect(cb014?.estimatedSavings).toContain('$904.32/mo');
    expect(cb014?.estimatedSavings).not.toMatch(/\([^()]*\(/);

    for (const diag of report.diagnostics) {
      expect(diag.line).toBeGreaterThanOrEqual(1);
      expect(diag.column).toBeGreaterThanOrEqual(1);
      expect(diag.message.length).toBeGreaterThan(5);
      expect(diag.why.length).toBeGreaterThan(10);
      expect(diag.estimatedSavings).toBeTruthy();
      expect(diag.fixYaml).toBeTruthy();
    }
  });

  it('detects CB010 round-up tax risk in micro-jobs.yml', async () => {
    const report = await analyzeTarget(path.join(FIXTURES_DIR, 'micro-jobs.yml'));
    expect(report.diagnostics.map((d) => d.ruleId)).toEqual(['CB010']);
    expect(report.diagnostics[0].message).toContain('4 lightweight micro-jobs');
  });

  it('detects CB006, CB007, and CB008 in expensive-runners.yml without false-positiving on ios-build', async () => {
    const report = await analyzeTarget(path.join(FIXTURES_DIR, 'expensive-runners.yml'));
    const cb008Jobs = report.diagnostics
      .filter((d) => d.ruleId === 'CB008')
      .map((d) => d.jobId);
    expect(cb008Jobs).toEqual(['lint-on-macos', 'docs-on-windows']);
    expect(cb008Jobs).not.toContain('ios-build');

    const cb006Jobs = report.diagnostics
      .filter((d) => d.ruleId === 'CB006')
      .map((d) => d.jobId);
    expect(cb006Jobs).toEqual(['python-checks', 'uv-checks']);

    const cb007Jobs = report.diagnostics
      .filter((d) => d.ruleId === 'CB007')
      .map((d) => d.jobId);
    expect(cb007Jobs).toEqual(['go-build', 'rust-build', 'docker-build']);
  });

  it('respects config disables, severity overrides, and inline # ci-burn-ignore directives', () => {
    const yaml = `name: Custom
on: push
jobs:
  # ci-burn-ignore CB002 -- intentionally unbounded
  lint:
    runs-on: macos-14
    steps:
      - uses: actions/checkout@v4
      - run: npm run lint
`;
    const wf = parseWorkflowString(yaml, '.github/workflows/ci.yml', '.github/workflows/ci.yml');
    const cfg = mergeConfig(DEFAULT_CONFIG, {
      disabledRules: ['CB001', 'CB004'],
      rules: { CB008: 'warning' },
    });

    const report = runStaticRules([wf], cfg);
    expect(report.summary.suppressedCount).toBe(1); // CB002 suppressed via inline ignore
    expect(report.diagnostics).toHaveLength(1);
    expect(report.diagnostics[0].ruleId).toBe('CB008');
    expect(report.diagnostics[0].severity).toBe('warning');
  });

  it('handles additional edge cases: wildcard push branches, partial Docker cache, fail-fast: false, 30m cron, and directory analyzeTarget', async () => {
    const wildcardPush = `on:
  push:
    branches: ['*']
  pull_request:
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
`;
    expect(checkSingleRule('CB003', wildcardPush)).toHaveLength(1);

    const partialDocker = `on: push
jobs:
  img:
    runs-on: ubuntu-latest
    steps:
      - uses: docker/build-push-action@v6
        with:
          context: .
          cache-from: type=gha
`;
    const dockerDiags = checkSingleRule('CB007', partialDocker);
    expect(dockerDiags).toHaveLength(1);
    expect(dockerDiags[0].message).toContain('cache-to');

    const failFastFalse = `on: push
jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        node: [18, 20, 22]
        suite: [unit, api]
    steps:
      - run: npm test
`;
    expect(checkSingleRule('CB009', failFastFalse)).toHaveLength(1);

    const thirtyMinCron = `on:
  schedule:
    - cron: '*/30 * * * *'
jobs:
  poll:
    runs-on: ubuntu-latest
    steps:
      - run: ./poll.sh
`;
    expect(checkSingleRule('CB014', thirtyMinCron)).toHaveLength(1);

    // Multi-file directory scan across tests/fixtures/ preserves relative repo prefix
    const dirReport = await analyzeTarget(FIXTURES_DIR);
    expect(dirReport.filesScanned).toBe(4);
    expect(dirReport.summary.parseErrors).toBe(0);
    expect(dirReport.workflows.map((w) => w.relativePath)).toEqual([
      'tests/fixtures/bloated-ci.yml',
      'tests/fixtures/clean-ci.yml',
      'tests/fixtures/expensive-runners.yml',
      'tests/fixtures/micro-jobs.yml',
    ]);
    expect(dirReport.summary.total).toBe(dirReport.diagnostics.length);
    const totalBySeverity =
      dirReport.summary.bySeverity.error +
      dirReport.summary.bySeverity.warning +
      dirReport.summary.bySeverity.info;
    expect(totalBySeverity).toBe(dirReport.summary.total);
    const totalByCategory =
      dirReport.summary.byCategory.billing +
      dirReport.summary.byCategory.speed +
      dirReport.summary.byCategory.storage +
      dirReport.summary.byCategory.reliability;
    expect(totalByCategory).toBe(dirReport.summary.total);
  });

  it('CB014 prices matrix jobs accurately, skips schedule-excluded jobs, and computes exact daily reduction %', () => {
    const yaml = `on:
  pull_request:
  schedule:
    - cron: '0 8-19 * * *'
jobs:
  pr-only:
    if: github.event_name == 'pull_request'
    runs-on: macos-14
    steps:
      - run: echo pr
  not-schedule:
    if: github.event_name != 'schedule'
    runs-on: macos-14
    steps:
      - run: echo skip
  scheduled-matrix:
    if: github.event_name == 'push' || github.event_name == 'schedule'
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node: [20, 22]
        shard: [1, 2, 3]
    steps:
      - run: npm test
`;
    const diags = checkSingleRule('CB014', yaml);
    expect(diags).toHaveLength(1);
    // 12 runs/day -> 360 runs/mo; 6 Linux jobs/run * $0.006 = $0.036/run; 360 * 0.036 = $12.96/mo
    // Daily reduction: (12 - 1) / 12 = 91.67% -> ~92%
    expect(diags[0].why).toContain('$12.96/mo');
    expect(diags[0].why).toContain('6 jobs/run');
    expect(diags[0].estimatedSavings).toContain('~92%');
    expect(diags[0].estimatedSavings).toContain('$12.96/mo');
    expect(diags[0].estimatedSavings).not.toMatch(/\([^()]*\(/);
  });

  it('analyzeTarget preserves .github/workflows/ prefix for both in-repo and external workflow directory targets', async () => {
    const repoWorkflowsReport = await analyzeTarget('.github/workflows');
    expect(repoWorkflowsReport.filesScanned).toBeGreaterThanOrEqual(1);
    for (const wf of repoWorkflowsReport.workflows) {
      expect(wf.relativePath.startsWith('.github/workflows/')).toBe(true);
    }

    const externalRoot = await mkdtemp(path.join(os.tmpdir(), 'ci-burn-ext-'));
    tempDirs.push(externalRoot);
    const externalWfDir = path.join(externalRoot, '.github', 'workflows');
    await mkdir(externalWfDir, { recursive: true });
    await writeFile(
      path.join(externalWfDir, 'sample.yml'),
      `on: push\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo hi\n`,
    );

    const extDirReport = await analyzeTarget(externalWfDir);
    expect(extDirReport.filesScanned).toBe(1);
    expect(extDirReport.workflows[0].relativePath).toBe('.github/workflows/sample.yml');
    expect(extDirReport.diagnostics.every((d) => d.file === '.github/workflows/sample.yml')).toBe(
      true,
    );
  });
});

describe('Real-world OSS false-positive regressions', () => {
  it('CB001/CB003/CB004 skip lifecycle-only PR triggers, API-only PR metadata workflows, backports, and copilot-setup-steps', () => {
    const closedPrWf = `name: Close linked issues
on:
  pull_request_target:
    types: [closed]
jobs:
  close:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/github-script@v7
        with:
          script: console.log('ok')
`;
    expect(checkSingleRule('CB001', closedPrWf)).toEqual([]);
    expect(checkSingleRule('CB004', closedPrWf)).toEqual([]);

    const semanticPrWf = `name: Semantic Pull Request
on:
  pull_request:
    types: [opened, edited, synchronize]
jobs:
  title:
    runs-on: ubuntu-slim
    timeout-minutes: 5
    steps:
      - uses: amannn/action-semantic-pull-request@v5
`;
    expect(checkSingleRule('CB004', semanticPrWf, '.github/workflows/semantic-pull-request.yml')).toEqual([]);

    const copilotSetupWf = `on:
  workflow_dispatch:
  push:
    paths: [.github/workflows/copilot-setup-steps.yml]
  pull_request:
    paths: [.github/workflows/copilot-setup-steps.yml]
jobs:
  copilot-setup-steps:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
`;
    expect(checkSingleRule('CB001', copilotSetupWf, '.github/workflows/copilot-setup-steps.yml')).toEqual([]);
    expect(checkSingleRule('CB003', copilotSetupWf, '.github/workflows/copilot-setup-steps.yml')).toEqual([]);
    expect(checkSingleRule('CB004', copilotSetupWf, '.github/workflows/copilot-setup-steps.yml')).toEqual([]);

    const backportWf = `name: backport
on:
  push:
    branches: [main]
jobs:
  plan:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
`;
    expect(checkSingleRule('CB001', backportWf, '.github/workflows/backport.yml')).toEqual([]);
    expect(checkSingleRule('CB004', backportWf, '.github/workflows/backport.yml')).toEqual([]);
  });

  it('CB005 skips pnpm/action-setup cache: true and standalone node script jobs without installs', () => {
    const pnpmCached = `on: pull_request
jobs:
  main:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v6
        with:
          node-version: 22
      - uses: pnpm/action-setup@v6
        with:
          cache: true
          run_install: true
      - run: pnpm test
`;
    const standaloneScript = `on: push
jobs:
  version:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v6
        with:
          node-version: 22
      - run: node scripts/version-check.ts
`;
    expect(checkSingleRule('CB005', pnpmCached)).toEqual([]);
    expect(checkSingleRule('CB005', standaloneScript)).toEqual([]);
  });

  it('CB006 recognizes setup-uv cache-dependency-glob and skips stdlib-only setup-python jobs', () => {
    const uvGlob = `on: pull_request
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
      - uses: astral-sh/setup-uv@v5
        with:
          cache-dependency-glob: |
            pyproject.toml
            uv.lock
      - run: uv sync --locked
`;
    const stdlibOnly = `on: push
jobs:
  prep:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: '3.13'
      - run: python scripts/transform_readme.py
`;
    expect(checkSingleRule('CB006', uvGlob)).toEqual([]);
    expect(checkSingleRule('CB006', stdlibOnly)).toEqual([]);
  });

  it('CB007 respects setup-go v4+ default cache, moonrepo/setup-rust, and prebuilt nextest --archive-file runs', () => {
    const modernCached = `on: pull_request
jobs:
  go-default-v5:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-go@d8cbb8045d7f43706b9177cceb36c1f91a6644d5 # v7.1.0
        with:
          go-version-file: go.mod
      - run: go test ./...
  rust-moonrepo:
    runs-on: ubuntu-latest
    steps:
      - uses: moonrepo/setup-rust@v1
        with:
          cache-base: main
      - run: cargo nextest run --workspace
  rust-prebuilt-archive:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/download-artifact@v4
      - run: cargo nextest run --archive-file test.tar.zst
`;
    expect(checkSingleRule('CB007', modernCached)).toEqual([]);
  });

  it('CB009 skips non-PR release binary build matrices', () => {
    const releaseBinaries = `name: Release
on:
  push:
    tags: ['v*']
jobs:
  build-binaries:
    runs-on: \${{ matrix.os }}
    strategy:
      matrix:
        os: [ubuntu-latest, macos-14, windows-latest]
        arch: [x64, arm64]
    steps:
      - run: cargo build --release
`;
    expect(checkSingleRule('CB009', releaseBinaries, '.github/workflows/release.yml')).toEqual([]);
  });

  it('CB010 does not group mutually exclusive conditional jobs or distinct write-permission jobs', () => {
    const mutuallyExclusive = `on:
  issues:
    types: [labeled]
jobs:
  label-a:
    runs-on: ubuntu-slim
    if: github.event.label.name == 'a'
    steps:
      - run: echo a
  label-b:
    runs-on: ubuntu-slim
    if: github.event.label.name == 'b'
    steps:
      - run: echo b
  label-c:
    runs-on: ubuntu-slim
    if: github.event.label.name == 'c'
    steps:
      - run: echo c
`;
    const distinctPerms = `on:
  schedule:
    - cron: '0 3 * * *'
jobs:
  clean-issues:
    runs-on: ubuntu-slim
    permissions:
      issues: write
    steps:
      - run: echo issues
  clean-prs:
    runs-on: ubuntu-slim
    permissions:
      pull-requests: write
    steps:
      - run: echo prs
  clean-discussions:
    runs-on: ubuntu-slim
    permissions:
      discussions: write
    steps:
      - run: echo discussions
`;
    expect(checkSingleRule('CB010', mutuallyExclusive)).toEqual([]);
    expect(checkSingleRule('CB010', distinctPerms)).toEqual([]);
  });

  it('CB011 skips fetch-depth: 0 when job diffs PR base SHA or runs pre-commit/prek --from-ref', () => {
    const diffJobs = `on: pull_request
jobs:
  pre-commit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - run: uv run prek run --from-ref origin/$GITHUB_BASE_REF --to-ref HEAD
  blob-size:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - env:
          BASE_SHA: \${{ github.event.pull_request.base.sha }}
        run: python3 scripts/check_blob_size.py --base "$BASE_SHA"
`;
    expect(checkSingleRule('CB011', diffJobs)).toEqual([]);
  });

  it('CB013 ignores yarn --no-immutable, yarn dedupe --check, earlier yarn --immutable, and npm install --no-save', () => {
    const safeYarnAndScript = `on: pull_request
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - run: yarn --immutable
      - run: |
          yarn
          yarn dedupe --check
      - run: yarn --no-immutable
      - run: npm install --no-save
`;
    expect(checkSingleRule('CB013', safeYarnAndScript)).toEqual([]);
  });
});
