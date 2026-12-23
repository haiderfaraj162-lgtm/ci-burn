/**
 * Public entry point for ci-burn `--live` GitHub Actions billing & 60-second round-up tax profiler.
 */

import type { LiveOptions, LiveReport } from '../types.js';
import { analyzeLiveRuns } from './analyzer.js';
import {
  GitHubApiError,
  detectGitHubRepo,
  fetchWorkflowRunsAndJobs,
  parseGitHubRemoteUrl,
  resolveGitHubToken,
} from './github-api.js';
import type {
  ExecFileFn,
  FetchFn,
  GitHubClientDeps,
  GitHubWorkflowJob,
  GitHubWorkflowRun,
} from './github-api.js';

/** Optional runtime dependency overrides (for deterministic tests or custom hosts). */
export interface LiveProfileDeps extends GitHubClientDeps {
  /** Working directory for auto-detecting git remote if `options.repo` is omitted */
  cwd?: string;
  /** Maximum concurrent job fetches (default: 5) */
  concurrency?: number;
  /** Whether to attach individual `LiveJobSample[]` entries on `LiveReport.samples` (default: true) */
  includeSamples?: boolean;
}

/** `LiveOptions` extended with optional injectable runtime overrides for tests. */
export type LiveProfileRuntimeOptions = LiveOptions & LiveProfileDeps;

/**
 * Run live GitHub Actions billing and 60-second round-up tax profiling for a repository.
 */
export async function runLiveProfile(
  options: LiveProfileRuntimeOptions,
  deps?: LiveProfileDeps,
): Promise<LiveReport> {
  const mergedDeps: LiveProfileDeps = {
    fetchFn: deps?.fetchFn ?? options.fetchFn,
    execFileFn: deps?.execFileFn ?? options.execFileFn,
    env: deps?.env ?? options.env,
    now: deps?.now ?? options.now,
    cwd: deps?.cwd ?? options.cwd,
    concurrency: deps?.concurrency ?? options.concurrency,
    includeSamples: deps?.includeSamples ?? options.includeSamples,
  };

  const repo =
    options.repo?.trim() || (await detectGitHubRepo(mergedDeps.cwd, mergedDeps));
  if (!repo) {
    throw new GitHubApiError(
      'INVALID_REPO',
      'Could not detect GitHub repository. Pass --repo owner/repo or run inside a git clone with a GitHub origin remote.',
    );
  }

  const fetched = await fetchWorkflowRunsAndJobs(
    {
      ...options,
      repo,
    },
    mergedDeps,
  );

  return analyzeLiveRuns(fetched.runs, fetched.jobsByRunId, {
    repo: fetched.repo,
    requestedDays: fetched.requestedDays,
    customRunnerRates: options.customRunnerRates,
    generatedAt: fetched.fetchedAt,
    includeSamples: mergedDeps.includeSamples,
  });
}

export {
  GitHubApiError,
  analyzeLiveRuns,
  detectGitHubRepo,
  parseGitHubRemoteUrl,
  resolveGitHubToken,
};
export type { ExecFileFn, FetchFn, GitHubClientDeps, GitHubWorkflowJob, GitHubWorkflowRun };
