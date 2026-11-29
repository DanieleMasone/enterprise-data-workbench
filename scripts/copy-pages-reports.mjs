import { cp, readFile, rm, stat } from 'node:fs/promises';

const base = (process.env.VITE_BASE_PATH ?? '/enterprise-data-workbench/').replace(/\/?$/, '/');
const assetPrefix = `${base}assets/`;

async function requireFile(path) {
  const entry = await stat(path).catch(() => undefined);
  if (!entry?.isFile() || entry.size === 0) {
    throw new Error(`Pages artifact requires a non-empty file: ${path}`);
  }
}

// Inspect the script and stylesheet references emitted by Vite in both entry pages.
for (const path of ['dist/index.html', 'dist/guide/index.html']) {
  await requireFile(path);
  const html = await readFile(path, 'utf8');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map((match) => match[1]);
  const styles = [...html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"/g)].map(
    (match) => match[1],
  );
  if (scripts.length === 0 || styles.length === 0) {
    throw new Error(`Pages entry ${path} must reference built JavaScript and CSS`);
  }
  for (const asset of [...scripts, ...styles]) {
    if (
      !asset.startsWith(assetPrefix) ||
      !/^[\w.-]+\.(?:js|css)$/.test(asset.slice(assetPrefix.length))
    ) {
      throw new Error(`Invalid asset "${asset}" in ${path}; expected a file under ${assetPrefix}`);
    }
    await requireFile(`dist/${asset.slice(base.length)}`);
  }
}

await requireFile('coverage/index.html');
await requireFile('docs/index.html');
const summaryPath = 'coverage/coverage-summary.json';
await requireFile(summaryPath);
const summaryText = await readFile(summaryPath, 'utf8');
let summary;
try {
  summary = JSON.parse(summaryText);
} catch (error) {
  throw new Error(`Invalid coverage JSON in ${summaryPath}`, { cause: error });
}
const lines = summary?.total?.lines?.pct;
if (!Number.isFinite(lines) || lines < 0 || lines > 100) {
  throw new Error(`Expected total.lines.pct between 0 and 100 in ${summaryPath}`);
}

for (const source of ['coverage', 'docs']) {
  const destination = `dist/${source}`;
  await rm(destination, { recursive: true, force: true });
  await cp(source, destination, { recursive: true });
}
console.log('Verified Pages entries, production assets, and coverage badge data.');
