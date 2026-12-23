#!/usr/bin/env node

/**
 * Bundles self-contained ESM artifacts into `action-dist/` using esbuild:
 * - `action-dist/index.mjs` — programmatic library + GitHub Action entry point
 * - `action-dist/cli.mjs`   — standalone executable CLI (`#!/usr/bin/env node`)
 *
 * Both outputs inline `yaml` and all internal modules so GitHub Actions
 * (`uses: haiderfaraj162-lgtm/ci-burn@v1`) and `npx github:haiderfaraj162-lgtm/ci-burn`
 * run immediately on Node 20+ with zero `node_modules` or npmjs.org dependency.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { isBuiltin } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const SHEBANG = '#!/usr/bin/env node';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'action-dist');

/**
 * Normalize line endings to LF for byte-identical bundles across Windows and Linux CI.
 */
function normalizeLf(text) {
  const lf = text.replace(/\r\n/g, '\n');
  return lf.endsWith('\n') ? lf : `${lf}\n`;
}

/**
 * Resolve `yaml` to its pure-ESM entry (`yaml/browser/index.js`) so esbuild
 * bundles & tree-shakes it natively without emitting CJS `require('process')` shims,
 * and normalize any bare Node.js built-in specifiers to canonical `node:` specifiers.
 */
const esmBundlePlugin = {
  name: 'esm-bundle-resolver',
  setup(pluginBuild) {
    pluginBuild.onResolve({ filter: /^yaml$/ }, () => ({
      path: path.join(rootDir, 'node_modules', 'yaml', 'browser', 'index.js'),
    }));

    pluginBuild.onResolve({ filter: /.*/ }, (args) => {
      if (!args.path.startsWith('node:') && isBuiltin(args.path)) {
        return { path: `node:${args.path}`, external: true };
      }
      return undefined;
    });
  },
};

/**
 * Verify esbuild left zero third-party external imports (only `node:` built-ins allowed).
 */
function assertOnlyBuiltinImports(metafile, targetLabel) {
  for (const output of Object.values(metafile.outputs)) {
    for (const imp of output.imports) {
      if (imp.external && (!imp.path.startsWith('node:') || !isBuiltin(imp.path))) {
        throw new Error(
          `Bundle "${targetLabel}" has non-builtin external import: "${imp.path}"`,
        );
      }
    }
  }
}

async function bundleTarget({ entryPoint, outFile, executable }) {
  const result = await build({
    absWorkingDir: rootDir,
    entryPoints: [entryPoint],
    outfile: outFile,
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'esm',
    treeShaking: true,
    charset: 'utf8',
    metafile: true,
    write: false,
    logLevel: 'warning',
    plugins: [esmBundlePlugin],
  });

  if (!result.outputFiles || result.outputFiles.length !== 1) {
    throw new Error(`Expected 1 output file for ${entryPoint}, got ${result.outputFiles?.length ?? 0}`);
  }

  assertOnlyBuiltinImports(result.metafile, outFile);

  let code = normalizeLf(result.outputFiles[0].text);

  if (code.includes('Dynamic require of ')) {
    throw new Error(`Bundle "${outFile}" contains an esbuild CJS dynamic-require shim`);
  }

  // Strip any existing leading shebang lines first, then add back exactly one for CLI targets.
  while (code.startsWith('#!')) {
    const firstNewline = code.indexOf('\n');
    code = firstNewline === -1 ? '' : code.slice(firstNewline + 1);
  }

  if (executable) {
    code = `${SHEBANG}\n${code}`;
  }

  // Guard against any duplicate shebang accidentally slipping through.
  if (executable) {
    const lines = code.split('\n');
    if (lines[0] !== SHEBANG || lines[1]?.startsWith('#!')) {
      throw new Error(`Malformed shebang in ${outFile}`);
    }
  } else if (code.startsWith('#!')) {
    throw new Error(`Unexpected shebang in library bundle ${outFile}`);
  }

  const absOut = path.join(rootDir, outFile);
  // Preserve existing file mode so `npm run bundle && git diff --exit-code action-dist/`
  // never fails with a 100644 <-> 100755 mode diff between Windows and Linux CI runners.
  await writeFile(absOut, code, 'utf8');

  const sizeBytes = Buffer.byteLength(code, 'utf8');
  return { outFile, sizeBytes };
}

async function main() {
  await mkdir(outDir, { recursive: true });

  const outputs = await Promise.all([
    bundleTarget({
      entryPoint: 'src/index.ts',
      outFile: 'action-dist/index.mjs',
      executable: false,
    }),
    bundleTarget({
      entryPoint: 'src/cli.ts',
      outFile: 'action-dist/cli.mjs',
      executable: true,
    }),
  ]);

  for (const { outFile, sizeBytes } of outputs) {
    const kb = (sizeBytes / 1024).toFixed(1);
    console.log(`Bundled ${outFile} (${kb} kB)`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
