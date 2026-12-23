/**
 * Zero-dependency GitHub Actions REST API client for ci-burn `--live` mode.
 *
 * Uses Node 20+ built-in `fetch` (with injectable `fetchFn` for deterministic unit tests),
 * automatic repo detection (`GITHUB_REPOSITORY` -> `git remote get-url origin`),
 * token resolution (explicit -> `GITHUB_TOKEN` -> `GH_TOKEN` -> optional `gh auth token`),
 * bounded job-fetch concurrency, and actionable error diagnostics.
 */

import { execFile as execFileCallback } from 'node:child_process';
import { promisify } from 'node:util';
import type { LiveOptions } from '../types.js';

const execFileAsync = promisify(execFileCallback);

const DEFAULT_API_BASE_URL = 'https://api.github.com';
const DEFAULT_DAYS = 30;
const DEFAULT_RUN_LIMIT = 50;
const PER_PAGE = 100;
const MAX_RUN_PAGES = 10;
const MAX_JOB_PAGES_PER_RUN = 5;
const DEFAULT_JOB_CONCURRENCY = 5;
const USER_AGENT = 'ci-burn/1.0.0';
const GITHUB_API_VERSION = '2022-11-28';

/**
 * Subset of a GitHub Actions workflow run object returned by
 * `GET /repos/{owner}/{repo}/actions/runs`.
 */
export interface GitHubWorkflowRun {
  id: number;
  name?: string | null;
  display_title?: string | null;
  workflow_id: number;
  path?: string | null;
  head_branch?: string | null;
  head_sha?: string | null;
  event: string;
  status: string | null;
  conclusion: string | null;
  run_attempt?: number | null;
  created_at: string;
  updated_at?: string | null;
  run_started_at?: string | null;
  html_url?: string | null;
}

/**
 * Subset of a GitHub Actions job object returned by
 * `GET /repos/{owner}/{repo}/actions/runs/{run_id}/jobs`.
 */
export interface GitHubWorkflowJob {
  id: number;
  run_id: number;
  workflow_name?: string | null;
  name: string;
  status: string;
  conclusion: string | null;
  started_at: string | null;
  completed_at: string | null;
  labels?: string[];
  runner_name?: string | null;
  runner_group_name?: string | null;
  run_attempt?: number | null;
  html_url?: string | null;
}

interface GitHubRunsResponse {
  total_count?: number;
  workflow_runs?: GitHubWorkflowRun[];
}

interface GitHubJobsResponse {
  total_count?: number;
  jobs?: GitHubWorkflowJob[];
}

/** Fetch signature compatible with Node 20+ global `fetch`. */
export type FetchFn = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

/** Command executor signature used for `git` / `gh` fallbacks (injectable for tests). */
export type ExecFileFn = (
  file: string,
  args: readonly string[],
  options?: { cwd?: string; timeout?: number; windowsHide?: boolean },
) => Promise<{ stdout: string; stderr: string }>;

/** Optional dependency overrides for deterministic unit tests. */
export interface GitHubClientDeps {
  fetchFn?: FetchFn;
  execFileFn?: ExecFileFn;
  env?: NodeJS.ProcessEnv;
  now?: Date;
}

/** Machine-readable error codes emitted by the GitHub REST client. */
export type GitHubApiErrorCode =
  | 'MISSING_TOKEN'
  | 'INVALID_REPO'
  | 'UNAUTHORIZED'
  | 'RATE_LIMITED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'HTTP_ERROR'
  | 'NETWORK_ERROR';

/**
 * Structured error thrown by the GitHub REST client with actionable guidance.
 */
export class GitHubApiError extends Error {
  readonly code: GitHubApiErrorCode;
  readonly status?: number;
  readonly rateLimitResetAt?: string;

  constructor(
    code: GitHubApiErrorCode,
    message: string,
    options?: { status?: number; rateLimitResetAt?: string; cause?: unknown },
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'GitHubApiError';
    this.code = code;
    this.status = options?.status;
    this.rateLimitResetAt = options?.rateLimitResetAt;
  }
}

/** Result bundle fetched from GitHub Actions REST endpoints. */
export interface FetchedWorkflowData {
  repo: string;
  runs: GitHubWorkflowRun[];
  jobsByRunId: Map<number, GitHubWorkflowJob[]>;
  fetchedAt: Date;
  requestedDays: number;
  requestedLimit: number;
}

const defaultExecFile: ExecFileFn = async (file, args, options) => {
  const result = await execFileAsync(file, [...args], {
    cwd: options?.cwd,
    timeout: options?.timeout ?? 5000,
    windowsHide: options?.windowsHide ?? true,
    encoding: 'utf8',
  });
  return {
    stdout: String(result.stdout ?? ''),
    stderr: String(result.stderr ?? ''),
  };
};

const VALID_REPO_SEGMENT = /^[A-Za-z0-9_.-]+$/;

function isGitHubHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'github.com' ||
    lower.endsWith('.github.com') ||
    lower.startsWith('github.')
  );
}

/**
 * Validate and normalize an `owner/repo` string.
 * Returns `undefined` if the value is not a valid two-segment GitHub repo slug.
 */
export function normalizeRepoSlug(raw: string | undefined): string | undefined {
  if (!raw) {
    return undefined;
  }
  const trimmed = raw.trim().replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
  const parts = trimmed.split('/');
  if (parts.length !== 2) {
    return undefined;
  }
  const [owner, repo] = parts;
  if (
    !owner ||
    !repo ||
    owner === '.' ||
    owner === '..' ||
    repo === '.' ||
    repo === '..' ||
    !VALID_REPO_SEGMENT.test(owner) ||
    !VALID_REPO_SEGMENT.test(repo)
  ) {
    return undefined;
  }
  return `${owner}/${repo}`;
}

/**
 * Parse a GitHub git remote URL (HTTPS, HTTP, SCP-style SSH, `ssh://`, `git://`)
 * into an `owner/repo` slug. Returns `undefined` for non-GitHub or malformed URLs.
 */
export function parseGitHubRemoteUrl(remoteUrl: string): string | undefined {
  const trimmed = remoteUrl.trim();
  if (!trimmed) {
    return undefined;
  }

  // SCP-like SSH syntax: git@github.com:owner/repo(.git)
  const scpMatch = trimmed.match(/^(?:[^@\s/]+@)?([^:/\s]+):([^/\s][^?\s#]*)$/);
  if (scpMatch && !trimmed.includes('://')) {
    const [, host, pathPart] = scpMatch;
    if (!isGitHubHost(host)) {
      return undefined;
    }
    return normalizeRepoSlug(pathPart);
  }

  // Standard URL syntax: https://..., http://..., ssh://..., git://...
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (
      protocol !== 'https:' &&
      protocol !== 'http:' &&
      protocol !== 'ssh:' &&
      protocol !== 'git:'
    ) {
      return undefined;
    }
    if (!isGitHubHost(parsed.hostname)) {
      return undefined;
    }
    return normalizeRepoSlug(parsed.pathname);
  } catch {
    return undefined;
  }
}

/**
 * Auto-detect the target GitHub repository (`owner/repo`) from:
 * 1. `GITHUB_REPOSITORY` environment variable
 * 2. `git remote get-url origin` in `cwd` (HTTPS or SSH GitHub URLs)
 */
export async function detectGitHubRepo(
  cwd?: string,
  deps?: Pick<GitHubClientDeps, 'execFileFn' | 'env'>,
): Promise<string | undefined> {
  const env = deps?.env ?? process.env;
  const fromEnv = normalizeRepoSlug(env.GITHUB_REPOSITORY);
  if (fromEnv) {
    return fromEnv;
  }

  const execFn = deps?.execFileFn ?? defaultExecFile;
  try {
    const { stdout } = await execFn('git', ['remote', 'get-url', 'origin'], {
      cwd,
      timeout: 5000,
      windowsHide: true,
    });
    return parseGitHubRemoteUrl(stdout);
  } catch {
    return undefined;
  }
}

/**
 * Resolve a GitHub access token from:
 * 1. Explicit token argument (`--token`)
 * 2. `GITHUB_TOKEN` environment variable
 * 3. `GH_TOKEN` environment variable
 * 4. Optional `gh auth token` CLI fallback (gracefully ignored if `gh` is missing or unauthenticated)
 */
export async function resolveGitHubToken(
  explicitToken?: string,
  deps?: Pick<GitHubClientDeps, 'execFileFn' | 'env'>,
): Promise<string | undefined> {
  const trimmedExplicit = explicitToken?.trim();
  if (trimmedExplicit) {
    return trimmedExplicit;
  }

  const env = deps?.env ?? process.env;
  const fromGithubToken = env.GITHUB_TOKEN?.trim();
  if (fromGithubToken) {
    return fromGithubToken;
  }

  const fromGhToken = env.GH_TOKEN?.trim();
  if (fromGhToken) {
    return fromGhToken;
  }

  const execFn = deps?.execFileFn ?? defaultExecFile;
  try {
    const { stdout } = await execFn('gh', ['auth', 'token'], {
      timeout: 5000,
      windowsHide: true,
    });
    const token = stdout.trim();
    return token.length > 0 ? token : undefined;
  } catch {
    // Gracefully ignore ENOENT (gh CLI not installed) or unauthenticated exit codes.
    return undefined;
  }
}

/**
 * Execute an async mapper across items with bounded concurrency while preserving order.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) {
    return [];
  }

  const workerCount = Math.max(1, Math.min(Math.floor(concurrency), items.length));
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  let aborted = false;

  const runWorker = async (): Promise<void> => {
    while (!aborted) {
      const current = nextIndex;
      if (current >= items.length) {
        return;
      }
      nextIndex += 1;
      try {
        results[current] = await mapper(items[current], current);
      } catch (error) {
        aborted = true;
        throw error;
      }
    }
  };

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

function matchesWorkflowFilter(run: GitHubWorkflowRun, filter: string): boolean {
  const needle = filter.trim().toLowerCase();
  if (!needle) {
    return true;
  }

  if (String(run.workflow_id) === needle) {
    return true;
  }

  const name = (run.name ?? '').trim().toLowerCase();
  if (name === needle) {
    return true;
  }

  const rawPath = (run.path ?? '').trim().toLowerCase().replace(/\\/g, '/');
  if (rawPath) {
    if (rawPath === needle) {
      return true;
    }
    const baseName = rawPath.split('/').pop() ?? '';
    if (baseName === needle) {
      return true;
    }
  }

  return false;
}

async function extractApiErrorMessage(response: Response): Promise<string> {
  try {
    const text = await response.text();
    if (!text.trim()) {
      return response.statusText || `HTTP ${response.status}`;
    }
    try {
      const parsed = JSON.parse(text) as { message?: unknown };
      if (typeof parsed.message === 'string' && parsed.message.trim().length > 0) {
        return parsed.message.trim();
      }
    } catch {
      // Non-JSON error body; fall back to compact raw text snippet.
    }
    return text.trim().slice(0, 240);
  } catch {
    return response.statusText || `HTTP ${response.status}`;
  }
}

function formatRateLimitReset(
  resetHeader: string | null,
  retryAfterHeader: string | null,
  now: Date,
): { resetIso?: string; detail: string } {
  if (resetHeader) {
    const resetSeconds = Number.parseInt(resetHeader.trim(), 10);
    if (Number.isFinite(resetSeconds) && resetSeconds > 0) {
      const resetMs = resetSeconds * 1000;
      const resetIso = new Date(resetMs).toISOString();
      const diffMs = resetMs - now.getTime();
      if (diffMs > 0) {
        const mins = Math.max(1, Math.ceil(diffMs / 60_000));
        return {
          resetIso,
          detail: `Rate limit resets at ${resetIso} (in ~${mins} min).`,
        };
      }
      return {
        resetIso,
        detail: `Rate limit resets at ${resetIso}.`,
      };
    }
  }

  if (retryAfterHeader) {
    const retrySeconds = Number.parseInt(retryAfterHeader.trim(), 10);
    if (Number.isFinite(retrySeconds) && retrySeconds > 0) {
      return {
        detail: `Retry after ${retrySeconds} seconds.`,
      };
    }
  }

  return {
    detail: 'Wait for your GitHub API quota window to reset before retrying.',
  };
}

async function fetchGitHubJson<T>(
  url: string,
  context: {
    repo: string;
    token: string;
    fetchFn: FetchFn;
    now: Date;
  },
): Promise<T> {
  let response: Response;
  try {
    response = await context.fetchFn(url, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${context.token}`,
        'X-GitHub-Api-Version': GITHUB_API_VERSION,
        'User-Agent': USER_AGENT,
      },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new GitHubApiError(
      'NETWORK_ERROR',
      `Failed to contact GitHub API (${url}): ${msg}`,
      { cause: error },
    );
  }

  if (response.ok) {
    return (await response.json()) as T;
  }

  const apiMessage = await extractApiErrorMessage(response);
  const status = response.status;

  if (status === 401) {
    throw new GitHubApiError(
      'UNAUTHORIZED',
      `GitHub API authentication failed (401): ${apiMessage}. Verify your GITHUB_TOKEN is valid and not expired, or re-authenticate with gh auth login.`,
      { status },
    );
  }

  const remaining = response.headers.get('x-ratelimit-remaining');
  const resetHeader = response.headers.get('x-ratelimit-reset');
  const retryAfterHeader = response.headers.get('retry-after');
  const isRateLimit =
    status === 429 ||
    (status === 403 &&
      (remaining === '0' ||
        retryAfterHeader !== null ||
        /rate limit/i.test(apiMessage)));

  if (isRateLimit) {
    const { resetIso, detail } = formatRateLimitReset(
      resetHeader,
      retryAfterHeader,
      context.now,
    );
    throw new GitHubApiError(
      'RATE_LIMITED',
      `GitHub API rate limit exceeded (${status}): ${apiMessage}. ${detail}`,
      { status, rateLimitResetAt: resetIso },
    );
  }

  if (status === 403) {
    throw new GitHubApiError(
      'FORBIDDEN',
      `GitHub API access denied (403) for "${context.repo}": ${apiMessage}. Ensure your token grants "actions:read" (or "repo") access to this repository.`,
      { status },
    );
  }

  if (status === 404) {
    throw new GitHubApiError(
      'NOT_FOUND',
      `GitHub repository "${context.repo}" was not found (404). Check the owner/repo name, or if the repository is private, ensure your token has "actions:read" permission.`,
      { status },
    );
  }

  throw new GitHubApiError(
    'HTTP_ERROR',
    `GitHub API request failed (${status} ${response.statusText || 'Error'}): ${apiMessage}`,
    { status },
  );
}

/**
 * Fetch recent GitHub Actions workflow runs and their jobs with bounded concurrency.
 */
export async function fetchWorkflowRunsAndJobs(
  options: LiveOptions,
  deps?: GitHubClientDeps & { concurrency?: number },
): Promise<FetchedWorkflowData> {
  const normalizedRepo = normalizeRepoSlug(options.repo);
  if (!normalizedRepo) {
    throw new GitHubApiError(
      'INVALID_REPO',
      `Invalid GitHub repository "${options.repo}". Expected "owner/repo" format (e.g. "octocat/hello-world").`,
    );
  }

  const token = await resolveGitHubToken(options.token, deps);
  if (!token) {
    throw new GitHubApiError(
      'MISSING_TOKEN',
      'Missing GitHub token for --live profiling. Set GITHUB_TOKEN or authenticate with gh auth login (or pass --token).',
    );
  }

  const fetchFn = deps?.fetchFn ?? globalThis.fetch;
  const now = deps?.now ?? new Date();
  const days =
    options.days !== undefined && Number.isFinite(options.days) && options.days > 0
      ? Math.floor(options.days)
      : DEFAULT_DAYS;
  const limit =
    options.limit !== undefined && Number.isFinite(options.limit) && options.limit > 0
      ? Math.floor(options.limit)
      : DEFAULT_RUN_LIMIT;
  const concurrency = deps?.concurrency ?? DEFAULT_JOB_CONCURRENCY;

  const baseUrl = (options.apiBaseUrl ?? DEFAULT_API_BASE_URL).replace(/\/+$/, '');
  const [owner, repoName] = normalizedRepo.split('/');
  const encodedRepoPath = `${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`;

  const sinceDate = new Date(now.getTime() - days * 86_400_000);
  const sinceIso = sinceDate.toISOString().replace(/\.\d{3}Z$/, 'Z');

  // Cap pages cleanly while allowing extra page scan when filtering by a single workflow.
  const basePagesNeeded = Math.ceil(limit / PER_PAGE);
  const maxRunPages = Math.min(
    MAX_RUN_PAGES,
    Math.max(1, options.workflow ? basePagesNeeded + 3 : basePagesNeeded),
  );

  const matchedRuns: GitHubWorkflowRun[] = [];
  let totalRunsFetched = 0;

  for (let page = 1; page <= maxRunPages && matchedRuns.length < limit; page += 1) {
    const runsUrl =
      `${baseUrl}/repos/${encodedRepoPath}/actions/runs` +
      `?per_page=${PER_PAGE}&created=${encodeURIComponent(`>${sinceIso}`)}&page=${page}`;

    const data = await fetchGitHubJson<GitHubRunsResponse>(runsUrl, {
      repo: normalizedRepo,
      token,
      fetchFn,
      now,
    });

    const pageRuns = Array.isArray(data.workflow_runs) ? data.workflow_runs : [];
    if (pageRuns.length === 0) {
      break;
    }

    totalRunsFetched += pageRuns.length;

    for (const run of pageRuns) {
      if (options.workflow && !matchesWorkflowFilter(run, options.workflow)) {
        continue;
      }
      matchedRuns.push(run);
      if (matchedRuns.length >= limit) {
        break;
      }
    }

    if (
      pageRuns.length < PER_PAGE ||
      (typeof data.total_count === 'number' && totalRunsFetched >= data.total_count)
    ) {
      break;
    }
  }

  const jobsByRunId = new Map<number, GitHubWorkflowJob[]>();

  const runJobPairs = await mapWithConcurrency(
    matchedRuns,
    concurrency,
    async (run): Promise<{ runId: number; jobs: GitHubWorkflowJob[] }> => {
      const jobs: GitHubWorkflowJob[] = [];

      for (let page = 1; page <= MAX_JOB_PAGES_PER_RUN; page += 1) {
        const jobsUrl =
          `${baseUrl}/repos/${encodedRepoPath}/actions/runs/${run.id}/jobs` +
          `?per_page=${PER_PAGE}&page=${page}`;

        const data = await fetchGitHubJson<GitHubJobsResponse>(jobsUrl, {
          repo: normalizedRepo,
          token,
          fetchFn,
          now,
        });

        const pageJobs = Array.isArray(data.jobs) ? data.jobs : [];
        if (pageJobs.length === 0) {
          break;
        }

        jobs.push(...pageJobs);

        if (
          pageJobs.length < PER_PAGE ||
          (typeof data.total_count === 'number' && jobs.length >= data.total_count)
        ) {
          break;
        }
      }

      return { runId: run.id, jobs };
    },
  );

  for (const pair of runJobPairs) {
    jobsByRunId.set(pair.runId, pair.jobs);
  }

  return {
    repo: normalizedRepo,
    runs: matchedRuns,
    jobsByRunId,
    fetchedAt: now,
    requestedDays: days,
    requestedLimit: limit,
  };
}
