/**
 * YAML AST workflow parser and file discovery for GitHub Actions workflows.
 *
 * Built on `yaml`'s `parseDocument(..., { keepSourceTokens: true })` and `LineCounter`
 * so every workflow section, trigger, concurrency block, job, `runs-on`, `timeout-minutes`,
 * `strategy.matrix`, and step exposes exact 1-based line & column numbers.
 *
 * Also parses inline suppression comments (`# ci-burn-ignore CB001,CB002` and
 * `# ci-burn-ignore-file`) and gracefully captures malformed YAML as structured
 * `parseErrors` without throwing.
 */

import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import {
  LineCounter,
  isMap,
  isPair,
  isScalar,
  isSeq,
  parseDocument,
} from 'yaml';
import type { Pair, YAMLMap, YAMLSeq } from 'yaml';
import { ALL_RULE_IDS } from './types.js';
import type {
  IgnoreDirective,
  ParsedConcurrency,
  ParsedCronSchedule,
  ParsedJob,
  ParsedMatrix,
  ParsedStep,
  ParsedStrategy,
  ParsedTrigger,
  ParsedWorkflow,
  RuleId,
  SourceLocation,
  WorkflowParseError,
} from './types.js';

const VALID_RULE_ID_SET = new Set<string>(ALL_RULE_IDS);
const MAX_EXACT_MATRIX_COMBINATIONS = 5000;

function toPosixPath(p: string): string {
  return p.replace(/\\/g, '/');
}

function getNodeRange(node: unknown): [number, number, number] | undefined {
  if (
    node &&
    typeof node === 'object' &&
    'range' in node &&
    Array.isArray((node as { range?: unknown }).range)
  ) {
    const r = (node as { range: unknown[] }).range;
    if (typeof r[0] === 'number' && typeof r[1] === 'number') {
      return [r[0], r[1], typeof r[2] === 'number' ? r[2] : r[1]];
    }
  }
  return undefined;
}

function safeLinePos(
  lineCounter: LineCounter,
  rawText: string,
  offset: number,
): { line: number; col: number } {
  const clamped = Math.max(0, Math.min(offset, rawText.length));
  try {
    return lineCounter.linePos(clamped);
  } catch {
    return { line: 1, col: 1 };
  }
}

function trimTrailingNewlinesOffset(
  rawText: string,
  startOffset: number,
  endOffset: number,
): number {
  let cursor = Math.min(endOffset, rawText.length);
  while (cursor > startOffset) {
    const ch = rawText[cursor - 1];
    if (ch === '\n' || ch === '\r' || ch === ' ' || ch === '\t') {
      cursor -= 1;
    } else {
      break;
    }
  }
  return Math.max(startOffset, cursor - 1);
}

function locFromRange(
  range: [number, number, number] | undefined,
  lineCounter: LineCounter,
  rawText: string,
): SourceLocation {
  if (!range) {
    return { line: 1, column: 1, endLine: 1, endColumn: 1 };
  }
  const [startOffset, valueEndOffset] = range;
  const start = safeLinePos(lineCounter, rawText, startOffset);
  const endTarget =
    valueEndOffset > startOffset
      ? trimTrailingNewlinesOffset(rawText, startOffset, valueEndOffset)
      : startOffset;
  const end = safeLinePos(lineCounter, rawText, endTarget);
  return {
    line: start.line,
    column: start.col,
    endLine: Math.max(start.line, end.line),
    endColumn: end.col,
  };
}

function locFromPair(
  pair: Pair<unknown, unknown>,
  lineCounter: LineCounter,
  rawText: string,
): SourceLocation {
  const keyRange = getNodeRange(pair.key);
  const valRange = getNodeRange(pair.value);
  if (!keyRange) {
    return locFromRange(valRange, lineCounter, rawText);
  }
  const startOffset = keyRange[0];
  const endOffset = valRange ? Math.max(keyRange[1], valRange[1]) : keyRange[1];
  return locFromRange([startOffset, endOffset, endOffset], lineCounter, rawText);
}

function nodeToJs(node: unknown): unknown {
  if (node === null || node === undefined) {
    return node;
  }
  if (isScalar(node)) {
    return node.value;
  }
  if (isSeq(node)) {
    return node.items.map((item) => nodeToJs(item));
  }
  if (isMap(node)) {
    const out: Record<string, unknown> = {};
    for (const item of node.items) {
      if (isPair(item)) {
        const key = scalarToString(item.key);
        if (key !== undefined) {
          out[key] = nodeToJs(item.value);
        }
      }
    }
    return out;
  }
  if (typeof node === 'object' && 'toJSON' in node && typeof (node as { toJSON: unknown }).toJSON === 'function') {
    try {
      return (node as { toJSON(): unknown }).toJSON();
    } catch {
      return undefined;
    }
  }
  return node;
}

function scalarToString(node: unknown): string | undefined {
  if (isScalar(node)) {
    if (node.value === null || node.value === undefined) {
      return undefined;
    }
    return String(node.value);
  }
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean') {
    return String(node);
  }
  return undefined;
}

function findMapPair(map: YAMLMap<unknown, unknown>, keyName: string): Pair<unknown, unknown> | undefined {
  for (const item of map.items) {
    if (isPair(item) && scalarToString(item.key) === keyName) {
      return item;
    }
  }
  return undefined;
}

function extractStringArray(value: unknown): string[] | undefined {
  if (typeof value === 'string') {
    return [value];
  }
  if (Array.isArray(value)) {
    const out = value
      .filter((v) => v !== null && v !== undefined)
      .map((v) => String(v));
    return out;
  }
  return undefined;
}

function extractEnvRecord(node: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isMap(node)) {
    return out;
  }
  for (const item of node.items) {
    if (!isPair(item)) continue;
    const key = scalarToString(item.key);
    if (key === undefined) continue;
    const val = nodeToJs(item.value);
    out[key] = val === null || val === undefined ? '' : String(val);
  }
  return out;
}

function parseConcurrencyNode(
  pair: Pair<unknown, unknown>,
  lineCounter: LineCounter,
  rawText: string,
): ParsedConcurrency {
  const loc = locFromPair(pair, lineCounter, rawText);
  const raw = nodeToJs(pair.value);

  if (typeof raw === 'string') {
    return { group: raw, loc, raw };
  }

  if (isMap(pair.value)) {
    const groupPair = findMapPair(pair.value, 'group');
    const cancelPair = findMapPair(pair.value, 'cancel-in-progress');
    const groupVal = groupPair ? scalarToString(groupPair.value) : undefined;
    const cancelRaw = cancelPair ? nodeToJs(cancelPair.value) : undefined;
    const cancelInProgress =
      typeof cancelRaw === 'boolean' || typeof cancelRaw === 'string'
        ? cancelRaw
        : undefined;
    return {
      group: groupVal,
      cancelInProgress,
      loc,
      raw,
    };
  }

  return { loc, raw };
}

function parseScheduleCrons(
  seqNode: YAMLSeq<unknown>,
  lineCounter: LineCounter,
  rawText: string,
): ParsedCronSchedule[] {
  const crons: ParsedCronSchedule[] = [];
  for (const item of seqNode.items) {
    if (!isMap(item)) continue;
    const cronPair = findMapPair(item, 'cron');
    if (!cronPair) continue;
    const expr = scalarToString(cronPair.value);
    if (expr !== undefined) {
      crons.push({
        expression: expr,
        loc: locFromPair(cronPair, lineCounter, rawText),
      });
    }
  }
  return crons;
}

function parseTriggers(
  onPair: Pair<unknown, unknown>,
  lineCounter: LineCounter,
  rawText: string,
): Record<string, ParsedTrigger> {
  const triggers: Record<string, ParsedTrigger> = {};
  const val = onPair.value;

  if (isScalar(val)) {
    const name = scalarToString(val);
    if (name) {
      triggers[name] = {
        name,
        loc: locFromRange(getNodeRange(val), lineCounter, rawText),
        raw: name,
      };
    }
    return triggers;
  }

  if (isSeq(val)) {
    for (const item of val.items) {
      const name = scalarToString(item);
      if (name) {
        triggers[name] = {
          name,
          loc: locFromRange(getNodeRange(item), lineCounter, rawText),
          raw: name,
        };
      }
    }
    return triggers;
  }

  if (isMap(val)) {
    for (const entry of val.items) {
      if (!isPair(entry)) continue;
      const name = scalarToString(entry.key);
      if (!name) continue;
      const loc = locFromPair(entry, lineCounter, rawText);
      const raw = nodeToJs(entry.value);
      const trigger: ParsedTrigger = { name, loc, raw };

      if (name === 'schedule' && isSeq(entry.value)) {
        trigger.crons = parseScheduleCrons(entry.value, lineCounter, rawText);
      } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        const obj = raw as Record<string, unknown>;
        trigger.branches = extractStringArray(obj['branches']);
        trigger.branchesIgnore = extractStringArray(obj['branches-ignore']);
        trigger.paths = extractStringArray(obj['paths']);
        trigger.pathsIgnore = extractStringArray(obj['paths-ignore']);
        trigger.tags = extractStringArray(obj['tags']);
        trigger.tagsIgnore = extractStringArray(obj['tags-ignore']);
        trigger.types = extractStringArray(obj['types']);
      }

      triggers[name] = trigger;
    }
  }

  return triggers;
}

function hasExpression(value: unknown): boolean {
  if (typeof value === 'string') {
    return value.includes('${{');
  }
  if (Array.isArray(value)) {
    return value.some(hasExpression);
  }
  if (value && typeof value === 'object') {
    return Object.values(value).some(hasExpression);
  }
  return false;
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true;
  }
  if (typeof a !== typeof b || a === null || b === null) {
    return false;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, idx) => deepEqual(item, b[idx]));
  }
  if (typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const keysA = Object.keys(a as Record<string, unknown>);
    const keysB = Object.keys(b as Record<string, unknown>);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((k) =>
      deepEqual(
        (a as Record<string, unknown>)[k],
        (b as Record<string, unknown>)[k],
      ),
    );
  }
  return false;
}

function estimateMatrixCombinations(
  dimensions: Record<string, unknown[]>,
  include?: Record<string, unknown>[],
  exclude?: Record<string, unknown>[],
): number {
  const dimKeys = Object.keys(dimensions);
  const incList = Array.isArray(include) ? include : [];
  const excList = Array.isArray(exclude) ? exclude : [];

  if (dimKeys.length === 0) {
    return incList.length;
  }

  let product = 1;
  for (const key of dimKeys) {
    const len = dimensions[key].length;
    if (len === 0) {
      return incList.length;
    }
    product *= len;
    if (product > MAX_EXACT_MATRIX_COMBINATIONS) {
      // Avoid pathological combinatorial explosion; fall back to fast arithmetic estimate.
      const remaining = dimKeys.slice(dimKeys.indexOf(key) + 1);
      for (const rk of remaining) {
        product *= Math.max(1, dimensions[rk].length);
      }
      return Math.max(0, product - excList.length + incList.length);
    }
  }

  // Exact expansion for realistic matrices (<= 5000 combinations)
  let combos: Record<string, unknown>[] = [{}];
  for (const key of dimKeys) {
    const next: Record<string, unknown>[] = [];
    for (const combo of combos) {
      for (const val of dimensions[key]) {
        next.push({ ...combo, [key]: val });
      }
    }
    combos = next;
  }

  // Apply GitHub Actions `exclude`
  if (excList.length > 0) {
    combos = combos.filter(
      (combo) =>
        !excList.some((ex) => {
          const exKeys = Object.keys(ex);
          if (exKeys.length === 0) return false;
          return exKeys.every((k) => k in combo && deepEqual(combo[k], ex[k]));
        }),
    );
  }

  // Apply GitHub Actions `include` (either augments matching combos or adds a new combo)
  for (const inc of incList) {
    const sharedDimKeys = dimKeys.filter((k) => k in inc);
    const matchesExisting =
      sharedDimKeys.length > 0 &&
      combos.some((combo) => sharedDimKeys.every((k) => deepEqual(combo[k], inc[k])));
    if (!matchesExisting) {
      combos.push({ ...inc });
    }
  }

  return combos.length;
}

function parseMatrixNode(
  matrixPair: Pair<unknown, unknown>,
  lineCounter: LineCounter,
  rawText: string,
): ParsedMatrix {
  const loc = locFromPair(matrixPair, lineCounter, rawText);
  const raw = nodeToJs(matrixPair.value);

  if (typeof raw === 'string' && raw.includes('${{')) {
    return {
      dimensions: {},
      isDynamic: true,
      estimatedCombinations: 0,
      loc,
      raw,
    };
  }

  const dimensions: Record<string, unknown[]> = {};
  let include: Record<string, unknown>[] | undefined;
  let exclude: Record<string, unknown>[] | undefined;
  let isDynamic = false;

  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
      if (key === 'include') {
        if (Array.isArray(val)) {
          include = val.filter(
            (item): item is Record<string, unknown> =>
              item !== null && typeof item === 'object' && !Array.isArray(item),
          );
        } else if (hasExpression(val)) {
          isDynamic = true;
        }
        continue;
      }
      if (key === 'exclude') {
        if (Array.isArray(val)) {
          exclude = val.filter(
            (item): item is Record<string, unknown> =>
              item !== null && typeof item === 'object' && !Array.isArray(item),
          );
        } else if (hasExpression(val)) {
          isDynamic = true;
        }
        continue;
      }

      if (Array.isArray(val)) {
        dimensions[key] = val;
        if (val.some(hasExpression)) {
          isDynamic = true;
        }
      } else if (hasExpression(val)) {
        isDynamic = true;
      }
    }
  }

  return {
    dimensions,
    isDynamic,
    include,
    exclude,
    estimatedCombinations: estimateMatrixCombinations(dimensions, include, exclude),
    loc,
    raw,
  };
}

function parseStrategyNode(
  strategyPair: Pair<unknown, unknown>,
  lineCounter: LineCounter,
  rawText: string,
): ParsedStrategy {
  const loc = locFromPair(strategyPair, lineCounter, rawText);
  const strategy: ParsedStrategy = { loc };

  if (!isMap(strategyPair.value)) {
    return strategy;
  }

  const matrixPair = findMapPair(strategyPair.value, 'matrix');
  if (matrixPair) {
    strategy.matrix = parseMatrixNode(matrixPair, lineCounter, rawText);
  }

  const failFastPair = findMapPair(strategyPair.value, 'fail-fast');
  if (failFastPair) {
    const val = nodeToJs(failFastPair.value);
    if (typeof val === 'boolean' || typeof val === 'string') {
      strategy.failFast = val;
    }
  }

  const maxParallelPair = findMapPair(strategyPair.value, 'max-parallel');
  if (maxParallelPair) {
    const val = nodeToJs(maxParallelPair.value);
    if (typeof val === 'number' || typeof val === 'string') {
      strategy.maxParallel = val;
    }
  }

  return strategy;
}

function parseStepNode(
  stepNode: unknown,
  index: number,
  lineCounter: LineCounter,
  rawText: string,
): ParsedStep {
  const loc = locFromRange(getNodeRange(stepNode), lineCounter, rawText);
  const rawObj = nodeToJs(stepNode);
  const raw: Record<string, unknown> =
    rawObj && typeof rawObj === 'object' && !Array.isArray(rawObj)
      ? (rawObj as Record<string, unknown>)
      : {};

  const step: ParsedStep = {
    index,
    with: {},
    withLocs: {},
    env: {},
    loc,
    raw,
  };

  if (!isMap(stepNode)) {
    return step;
  }

  for (const item of stepNode.items) {
    if (!isPair(item)) continue;
    const key = scalarToString(item.key);
    if (!key) continue;

    switch (key) {
      case 'id':
        step.id = scalarToString(item.value);
        break;
      case 'name':
        step.name = scalarToString(item.value);
        break;
      case 'uses':
        step.uses = scalarToString(item.value);
        step.usesLoc = locFromPair(item, lineCounter, rawText);
        break;
      case 'run':
        step.run = scalarToString(item.value);
        step.runLoc = locFromPair(item, lineCounter, rawText);
        break;
      case 'shell':
        step.shell = scalarToString(item.value);
        break;
      case 'working-directory':
        step.workingDirectory = scalarToString(item.value);
        break;
      case 'if':
        step.if = scalarToString(item.value);
        break;
      case 'continue-on-error': {
        const val = nodeToJs(item.value);
        if (typeof val === 'boolean' || typeof val === 'string') {
          step.continueOnError = val;
        }
        break;
      }
      case 'timeout-minutes': {
        const val = nodeToJs(item.value);
        if (typeof val === 'number' || typeof val === 'string') {
          step.timeoutMinutes = val;
        }
        break;
      }
      case 'env':
        step.env = extractEnvRecord(item.value);
        break;
      case 'with':
        if (isMap(item.value)) {
          for (const wItem of item.value.items) {
            if (!isPair(wItem)) continue;
            const wKey = scalarToString(wItem.key);
            if (!wKey) continue;
            step.with[wKey] = nodeToJs(wItem.value);
            step.withLocs[wKey] = locFromPair(wItem, lineCounter, rawText);
          }
        }
        break;
      default:
        break;
    }
  }

  return step;
}

function normalizeRunsOn(raw: unknown): string[] {
  if (typeof raw === 'string') {
    return raw.trim().length > 0 ? [raw.trim()] : [];
  }
  if (Array.isArray(raw)) {
    return raw
      .filter((v) => v !== null && v !== undefined)
      .map((v) => String(v).trim())
      .filter((v) => v.length > 0);
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const labels = extractStringArray(obj['labels']) ?? [];
    if (labels.length > 0) {
      return labels.map((l) => l.trim()).filter((l) => l.length > 0);
    }
    if (typeof obj['group'] === 'string' && obj['group'].trim().length > 0) {
      return [obj['group'].trim()];
    }
  }
  return [];
}

function parseJobPair(
  jobPair: Pair<unknown, unknown>,
  lineCounter: LineCounter,
  rawText: string,
): ParsedJob | undefined {
  const id = scalarToString(jobPair.key);
  if (!id) {
    return undefined;
  }

  const loc = locFromPair(jobPair, lineCounter, rawText);
  const rawObj = nodeToJs(jobPair.value);
  const raw: Record<string, unknown> =
    rawObj && typeof rawObj === 'object' && !Array.isArray(rawObj)
      ? (rawObj as Record<string, unknown>)
      : {};

  const job: ParsedJob = {
    id,
    runsOn: [],
    needs: [],
    env: {},
    steps: [],
    loc,
    raw,
  };

  if (!isMap(jobPair.value)) {
    return job;
  }

  for (const item of jobPair.value.items) {
    if (!isPair(item)) continue;
    const key = scalarToString(item.key);
    if (!key) continue;

    switch (key) {
      case 'name':
        job.name = scalarToString(item.value);
        break;
      case 'runs-on': {
        const val = nodeToJs(item.value);
        job.runsOnRaw = val;
        job.runsOn = normalizeRunsOn(val);
        job.runsOnLoc = locFromPair(item, lineCounter, rawText);
        break;
      }
      case 'uses':
        job.uses = scalarToString(item.value);
        break;
      case 'needs':
        job.needs = extractStringArray(nodeToJs(item.value)) ?? [];
        break;
      case 'if':
        job.if = scalarToString(item.value);
        break;
      case 'timeout-minutes': {
        const val = nodeToJs(item.value);
        if (typeof val === 'number' || typeof val === 'string') {
          job.timeoutMinutes = val;
        }
        job.timeoutMinutesLoc = locFromPair(item, lineCounter, rawText);
        break;
      }
      case 'concurrency':
        job.concurrency = parseConcurrencyNode(item, lineCounter, rawText);
        break;
      case 'strategy':
        job.strategy = parseStrategyNode(item, lineCounter, rawText);
        break;
      case 'container':
        job.container = nodeToJs(item.value);
        break;
      case 'services': {
        const val = nodeToJs(item.value);
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          job.services = val as Record<string, unknown>;
        }
        break;
      }
      case 'environment':
        job.environment = nodeToJs(item.value);
        break;
      case 'permissions':
        job.permissions = nodeToJs(item.value);
        break;
      case 'env':
        job.env = extractEnvRecord(item.value);
        break;
      case 'steps':
        job.stepsLoc = locFromPair(item, lineCounter, rawText);
        if (isSeq(item.value)) {
          job.steps = item.value.items.map((stepNode, idx) =>
            parseStepNode(stepNode, idx, lineCounter, rawText),
          );
        }
        break;
      default:
        break;
    }
  }

  return job;
}

/**
 * Find the character index where a YAML `#` comment starts on a single line,
 * ignoring `#` inside single- or double-quoted strings or mid-token URLs/fragments.
 */
function findCommentStart(line: string): number {
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];

    if (inSingle) {
      if (ch === "'") {
        if (line[i + 1] === "'") {
          i += 1; // Escaped single quote in YAML
        } else {
          inSingle = false;
        }
      }
      continue;
    }

    if (inDouble) {
      if (ch === '\\') {
        i += 1; // Escaped character
      } else if (ch === '"') {
        inDouble = false;
      }
      continue;
    }

    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === '#' && (i === 0 || line[i - 1] === ' ' || line[i - 1] === '\t')) {
      return i;
    }
  }

  return -1;
}

function findNextCodeLine(lines: string[], fromIndex: number): number | undefined {
  for (let i = fromIndex + 1; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (trimmed.length === 0 || trimmed.startsWith('#')) {
      continue;
    }
    return i + 1; // 1-based
  }
  return undefined;
}

/**
 * Parse `# ci-burn-ignore` and `# ci-burn-ignore-file` comment directives from YAML text.
 */
export function parseIgnoreDirectives(rawText: string): IgnoreDirective[] {
  const lines = rawText.split(/\r?\n/);
  const directives: IgnoreDirective[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const hashIndex = findCommentStart(line);
    if (hashIndex === -1) {
      continue;
    }

    const commentBody = line.slice(hashIndex + 1);
    const match = commentBody.match(
      /^\s*ci-burn-ignore(?:-(file|next-line))?(?=$|[\s:=])(?:\s*[:=]?\s*(.*))?$/i,
    );
    if (!match) {
      continue;
    }

    const suffix = match[1]?.toLowerCase();
    const rawRest = (match[2] ?? '').trim();
    const reasonSplit = rawRest.split(/\s+--\s+/);
    const rulePart = (reasonSplit[0] ?? '').trim();
    const reason = reasonSplit.length > 1 ? reasonSplit.slice(1).join(' -- ').trim() : undefined;

    let rules: RuleId[] | 'all';
    if (rulePart.length === 0 || /^(all|\*)$/i.test(rulePart)) {
      rules = 'all';
    } else {
      const tokens = rulePart.split(/[\s,]+/).filter((t) => t.length > 0);
      const parsed: RuleId[] = [];
      for (const token of tokens) {
        const upper = token.toUpperCase();
        if (VALID_RULE_ID_SET.has(upper) && !parsed.includes(upper as RuleId)) {
          parsed.push(upper as RuleId);
        }
      }
      rules = parsed;
    }

    const lineNumber = i + 1;
    const codeBeforeComment = line.slice(0, hashIndex).trim();

    if (suffix === 'file') {
      directives.push({
        scope: 'file',
        line: lineNumber,
        rules,
        ...(reason ? { reason } : {}),
      });
    } else if (suffix === 'next-line' || codeBeforeComment.length === 0) {
      const targetLine = findNextCodeLine(lines, i);
      directives.push({
        scope: 'next-line',
        line: lineNumber,
        targetLine: targetLine ?? lineNumber + 1,
        rules,
        ...(reason ? { reason } : {}),
      });
    } else {
      directives.push({
        scope: 'line',
        line: lineNumber,
        targetLine: lineNumber,
        rules,
        ...(reason ? { reason } : {}),
      });
    }
  }

  return directives;
}

/**
 * Parse a GitHub Actions workflow YAML string into a `ParsedWorkflow` AST.
 *
 * Never throws on malformed YAML: syntax and structural problems are captured
 * in `workflow.parseErrors` while still extracting any valid sections.
 */
export function parseWorkflowString(
  rawText: string,
  filePath = 'workflow.yml',
  relativePath?: string,
): ParsedWorkflow {
  const lineCounter = new LineCounter();
  const lines = rawText.split(/\r?\n/);
  const normalizedDisplay = toPosixPath(relativePath ?? filePath);
  const parseErrors: WorkflowParseError[] = [];

  const doc = parseDocument(rawText, {
    lineCounter,
    keepSourceTokens: true,
    prettyErrors: false,
  });

  for (const err of doc.errors) {
    let line = 1;
    let column = 1;
    if (err.linePos && err.linePos[0]) {
      line = err.linePos[0].line;
      column = err.linePos[0].col;
    } else if (Array.isArray(err.pos) && typeof err.pos[0] === 'number') {
      const pos = safeLinePos(lineCounter, rawText, err.pos[0]);
      line = pos.line;
      column = pos.col;
    }
    parseErrors.push({
      message: err.message,
      line,
      column,
      code: err.code,
    });
  }

  const workflow: ParsedWorkflow = {
    file: normalizedDisplay,
    filePath,
    relativePath: normalizedDisplay,
    loc: {
      line: 1,
      column: 1,
      endLine: Math.max(1, lines.length),
    },
    on: {},
    env: {},
    jobs: [],
    jobsById: {},
    rawText,
    lineCount: lines.length,
    ignores: parseIgnoreDirectives(rawText),
    parseErrors,
  };

  const contents = doc.contents;
  if (!contents) {
    return workflow;
  }

  if (!isMap(contents)) {
    if (parseErrors.length === 0) {
      const loc = locFromRange(getNodeRange(contents), lineCounter, rawText);
      parseErrors.push({
        message: 'Workflow root document must be a YAML mapping',
        line: loc.line,
        column: loc.column,
        code: 'NON_MAPPING_ROOT',
      });
    }
    return workflow;
  }

  for (const item of contents.items) {
    if (!isPair(item)) continue;
    const key = scalarToString(item.key);
    if (!key) continue;

    switch (key) {
      case 'name':
        workflow.name = scalarToString(item.value);
        break;
      case 'on':
        workflow.onLoc = locFromPair(item, lineCounter, rawText);
        workflow.onRaw = nodeToJs(item.value);
        workflow.on = parseTriggers(item, lineCounter, rawText);
        break;
      case 'concurrency':
        workflow.concurrency = parseConcurrencyNode(item, lineCounter, rawText);
        break;
      case 'permissions':
        workflow.permissions = nodeToJs(item.value);
        break;
      case 'env':
        workflow.env = extractEnvRecord(item.value);
        break;
      case 'defaults': {
        const val = nodeToJs(item.value);
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          workflow.defaults = val as Record<string, unknown>;
        }
        break;
      }
      case 'jobs':
        workflow.jobsLoc = locFromPair(item, lineCounter, rawText);
        if (isMap(item.value)) {
          for (const jobPair of item.value.items) {
            if (!isPair(jobPair)) continue;
            const parsedJob = parseJobPair(jobPair, lineCounter, rawText);
            if (parsedJob) {
              workflow.jobs.push(parsedJob);
              workflow.jobsById[parsedJob.id] = parsedJob;
            }
          }
        }
        break;
      default:
        break;
    }
  }

  return workflow;
}

/**
 * Read and parse a GitHub Actions workflow file from disk.
 */
export async function parseWorkflowFile(
  filePath: string,
  rootDir?: string,
): Promise<ParsedWorkflow> {
  const absPath = path.resolve(filePath);
  const relPath = rootDir
    ? toPosixPath(path.relative(path.resolve(rootDir), absPath))
    : toPosixPath(filePath);

  try {
    const rawText = await readFile(absPath, 'utf8');
    return parseWorkflowString(rawText, absPath, relPath || path.basename(absPath));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const displayPath = relPath || path.basename(absPath);
    return {
      file: displayPath,
      filePath: absPath,
      relativePath: displayPath,
      loc: { line: 1, column: 1, endLine: 1 },
      on: {},
      env: {},
      jobs: [],
      jobsById: {},
      rawText: '',
      lineCount: 0,
      ignores: [],
      parseErrors: [
        {
          message: `Failed to read workflow file: ${message}`,
          line: 1,
          column: 1,
          code: 'READ_ERROR',
        },
      ],
    };
  }
}

function globToRegExp(pattern: string): RegExp {
  const normalized = toPosixPath(pattern.trim());
  let regexStr = '^';
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];
    if (ch === '*') {
      if (normalized[i + 1] === '*') {
        if (normalized[i + 2] === '/') {
          regexStr += '(?:.*/)?';
          i += 3;
        } else {
          regexStr += '.*';
          i += 2;
        }
      } else {
        regexStr += '[^/]*';
        i += 1;
      }
    } else if (ch === '?') {
      regexStr += '[^/]';
      i += 1;
    } else if ('\\^$+?.()|[]{}'.includes(ch)) {
      regexStr += `\\${ch}`;
      i += 1;
    } else {
      regexStr += ch;
      i += 1;
    }
  }

  regexStr += '$';
  return new RegExp(regexStr, 'i');
}

function matchesAnyIgnorePattern(
  absPath: string,
  rootDir: string,
  ignorePaths?: string[],
): boolean {
  if (!ignorePaths || ignorePaths.length === 0) {
    return false;
  }
  const rel = toPosixPath(path.relative(rootDir, absPath));
  const base = path.basename(absPath);

  for (const pattern of ignorePaths) {
    const trimmed = pattern.trim();
    if (!trimmed) continue;
    const regex = globToRegExp(trimmed);
    if (regex.test(rel) || regex.test(base)) {
      return true;
    }
  }
  return false;
}

function isWorkflowYamlFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return lower.endsWith('.yml') || lower.endsWith('.yaml');
}

async function listYamlFilesInDir(dirPath: string): Promise<string[]> {
  const entries = await readdir(dirPath, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && isWorkflowYamlFile(entry.name))
    .map((entry) => path.join(dirPath, entry.name))
    .sort((a, b) => a.localeCompare(b));
}

/**
 * Discover GitHub Actions workflow files (`*.yml`, `*.yaml`) from either:
 * - A single workflow file path
 * - A repository root containing `.github/workflows/`
 * - A directory directly containing workflow YAML files (e.g. `.github/workflows`)
 *
 * Returns sorted absolute file paths filtered against optional `ignorePaths` patterns.
 */
export async function discoverWorkflowFiles(
  targetPath: string,
  ignorePaths?: string[],
): Promise<string[]> {
  const resolvedTarget = path.resolve(targetPath);
  const info = await stat(resolvedTarget);

  if (info.isFile()) {
    const baseDir = path.dirname(resolvedTarget);
    if (matchesAnyIgnorePattern(resolvedTarget, baseDir, ignorePaths)) {
      return [];
    }
    return [resolvedTarget];
  }

  if (!info.isDirectory()) {
    return [];
  }

  // Prefer `.github/workflows` when scanning a repo root
  const githubWorkflowsDir = path.join(resolvedTarget, '.github', 'workflows');
  let scanDir: string | undefined;

  try {
    const wfStat = await stat(githubWorkflowsDir);
    if (wfStat.isDirectory()) {
      scanDir = githubWorkflowsDir;
    }
  } catch {
    // `.github/workflows` does not exist; fall back to scanning target directory directly
  }

  const candidateFiles = scanDir
    ? await listYamlFilesInDir(scanDir)
    : await listYamlFilesInDir(resolvedTarget);

  return candidateFiles.filter(
    (file) => !matchesAnyIgnorePattern(file, resolvedTarget, ignorePaths),
  );
}
