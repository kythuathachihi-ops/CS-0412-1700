'use strict';
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const minify = process.argv.includes('--min');
const root = __dirname;
const outFile = path.join(root, 'dist', 'bundle.js');

function readValidJson(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw || !raw.trim()) return null;
    JSON.parse(raw);
    return raw;
  } catch {
    return null;
  }
}

function syncMapJsonFiles() {
  const clientMapsDir = path.join(root, 'assets', 'maps');
  const serverMapsDir = path.join(root, '..', 'server', 'src', 'maps');
  if (!fs.existsSync(clientMapsDir) || !fs.existsSync(serverMapsDir)) return;

  const names = new Set();
  for (const dir of [serverMapsDir, clientMapsDir]) {
    for (const f of fs.readdirSync(dir)) {
      if (f.endsWith('.json') && f !== 'catalog.json') names.add(f);
    }
  }

  for (const fname of [...names].sort()) {
    const clientPath = path.join(clientMapsDir, fname);
    const serverPath = path.join(serverMapsDir, fname);
    const clientRaw = readValidJson(clientPath);
    const serverRaw = readValidJson(serverPath);
    if (!clientRaw && serverRaw) {
      fs.writeFileSync(clientPath, serverRaw, 'utf8');
      console.log(`[build] Restored client/assets/maps/${fname} from server/src/maps/${fname}`);
    } else if (!serverRaw && clientRaw) {
      fs.writeFileSync(serverPath, clientRaw, 'utf8');
      console.log(`[build] Restored server/src/maps/${fname} from client/assets/maps/${fname}`);
    } else if (!clientRaw && !serverRaw) {
      throw new Error(`[build] Map JSON "${fname}" is missing, empty, or invalid in both client/assets/maps and server/src/maps.`);
    }
  }
}

syncMapJsonFiles();
fs.mkdirSync(path.dirname(outFile), { recursive: true });

esbuild.buildSync({
  entryPoints: [path.join(root, 'src', 'main.js')],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  sourcemap: !minify,
  minify,
  outfile: outFile,
  loader: {
    '.json': 'json',
  },
});
if (minify && fs.existsSync(outFile + '.map')) fs.unlinkSync(outFile + '.map');

const decDir = path.join(root, 'dist', 'decoders');
const libs = path.join(root, '..', 'node_modules', 'three', 'examples', 'jsm', 'libs');
for (const [sub, files] of [
  ['draco', ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']],
  ['basis', ['basis_transcoder.js', 'basis_transcoder.wasm']],
]) {
  const dstDir = path.join(decDir, sub);
  fs.mkdirSync(dstDir, { recursive: true });
  for (const f of files) {
    const src = path.join(libs, sub, f);
    const dst = path.join(dstDir, f);
    if (fs.existsSync(src) && !fs.existsSync(dst)) fs.copyFileSync(src, dst);
  }
}

console.log('[build] Built', path.relative(process.cwd(), outFile));
