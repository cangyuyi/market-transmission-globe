// 打包：src/main.js → assets/app.js（单文件 IIFE，双击 index.html 即可离线运行）
import esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const res = await esbuild.build({
  absWorkingDir: root,
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  outfile: 'assets/app.js',
  minify: true,
  target: ['es2020'],
  legalComments: 'none',
  logLevel: 'info'
});
if (res.errors.length) process.exit(1);
