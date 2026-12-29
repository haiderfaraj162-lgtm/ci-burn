/**
 * Barrel exports for all ci-burn output reporters (Terminal, JSON, SARIF 2.1.0, Markdown, CSV).
 */

export {
  CI_BURN_VERSION,
  shouldUseColor,
  formatStaticTerminalReport,
  formatLiveTerminalReport,
  formatTerminalReport,
  formatRulesListTerminal,
} from './terminal.js';
export type {
  TerminalReportOptions,
  CombinedReportInput,
} from './terminal.js';

export {
  formatStaticJsonReport,
  formatLiveJsonReport,
  formatJsonReport,
} from './json.js';
export type {
  JsonReportOptions,
  CombinedJsonInput,
} from './json.js';

export {
  SARIF_SCHEMA_URI,
  SARIF_VERSION,
  TOOL_INFORMATION_URI,
  mapSeverityToSarifLevel,
  toRelativePosixUri,
  buildSarifLog,
  formatSarifReport,
} from './sarif.js';
export type {
  SarifLevel,
  SarifMessage,
  SarifReportingDescriptor,
  SarifRegion,
  SarifLocation,
  SarifResult,
  SarifRun,
  SarifLog,
  SarifReportOptions,
} from './sarif.js';

export {
  CI_BURN_MARKDOWN_MARKER,
  formatStaticMarkdownReport,
  formatLiveMarkdownReport,
  formatMarkdownReport,
} from './markdown.js';
export type {
  MarkdownReportOptions,
  CombinedMarkdownInput,
} from './markdown.js';

export {
  escapeCsvCell,
  formatStaticCsvReport,
  formatLiveCsvReport,
  formatCsvReport,
} from './csv.js';
export type { CombinedCsvInput } from './csv.js';
