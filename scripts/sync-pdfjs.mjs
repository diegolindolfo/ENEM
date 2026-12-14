import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pkgDir = path.join(root, 'node_modules', 'pdfjs-dist');
const outDir = path.join(root, 'public', 'pdfjs');

if (!fs.existsSync(pkgDir)) {
  console.warn('[sync:pdfjs] pdfjs-dist not installed yet; skipping.');
  process.exit(0);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const workerSrc = path.join(pkgDir, 'build', 'pdf.worker.min.mjs');
if (fs.existsSync(workerSrc)) {
  fs.copyFileSync(workerSrc, path.join(outDir, 'pdf.worker.min.mjs'));
}

for (const dirName of ['wasm', 'cmaps', 'standard_fonts', 'iccs']) {
  const src = path.join(pkgDir, dirName);
  if (fs.existsSync(src)) {
    fs.cpSync(src, path.join(outDir, dirName), { recursive: true });
  }
}

console.log('[sync:pdfjs] Synced pdf.worker.min.mjs and decoder assets to public/pdfjs/');
