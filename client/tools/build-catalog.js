// client/tools/build-catalog.js: Tự động quét thư mục assets/maps và sinh file assets/maps/catalog.json cho bản web/build.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mapsDir = path.resolve(__dirname, '../assets/maps');
const outFile = path.join(mapsDir, 'catalog.json');

const entries = [];
const scanFolder = (dirPath, prefix = '') => {
  if (!fs.existsSync(dirPath)) return;
  for (const name of fs.readdirSync(dirPath).sort()) {
    const full = path.join(dirPath, name);
    if (!fs.statSync(full).isDirectory()) continue;
    if (!prefix && name === 'packs') {
      scanFolder(full, 'packs/');
      continue;
    }
    const manifestPath = path.join(full, 'map.json');
    if (fs.existsSync(manifestPath)) {
      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        entries.push({ folderName: prefix + name, manifest });
      } catch (err) {
        console.warn('[build-catalog] Bỏ qua map lỗi:', prefix + name, err.message);
      }
    }
  }
};
scanFolder(mapsDir);

fs.writeFileSync(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), maps: entries }, null, 2));
console.log(`[build-catalog] Đã sinh catalog.json với ${entries.length} map pack.`);
