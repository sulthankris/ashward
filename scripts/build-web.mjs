import { copyFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const webDir = join(root, 'web');
const distDir = join(root, 'dist');

mkdirSync(distDir, { recursive: true });

// Remove legacy wasm2js artifacts if present
for (const old of ['ashward.opt.wasm', 'ashward.wasm.js']) {
  const p = join(distDir, old);
  if (existsSync(p)) rmSync(p);
}

for (const file of ['index.html', 'game.js', 'renderer.js', 'audio.js']) {
  copyFileSync(join(webDir, file), join(distDir, file));
}

console.log('Assembled static browser bundle in dist/');
