#!/usr/bin/env node
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const run = (cmd, args, opts = {}) => {
  const p = spawn(cmd, args, { stdio: 'inherit', shell: true, ...opts });
  return new Promise((resolve, reject) => {
    p.on('close', (code) => (code === 0 ? resolve(code) : reject(code)));
  });
};

const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));

const help = () => {
  console.log('Project bot - available commands:');
  console.log('  status       - show project summary (node, npm, scripts, deps)');
  console.log('  dev          - run the dev server (vite)');
  console.log('  build        - run build (vite build)');
  console.log('  typecheck    - run TypeScript check (tsc --noEmit)');
  console.log('  help         - show this message');
};

const status = async () => {
  console.log('Project:', pkg.name, pkg.version);
  try {
    const node = process.version;
    console.log('Node:', node);
  } catch (e) {}
  console.log('Scripts:');
  for (const s of Object.keys(pkg.scripts || {})) console.log('  ', s);
  console.log('\nTop dependencies:');
  const deps = pkg.dependencies || {};
  Object.keys(deps)
    .slice(0, 20)
    .forEach((d) => console.log('  ', d, deps[d]));
  console.log('\nDevDependencies:');
  const dev = pkg.devDependencies || {};
  Object.keys(dev)
    .slice(0, 20)
    .forEach((d) => console.log('  ', d, dev[d]));
};

(async () => {
  const cmd = process.argv[2] || 'status';
  try {
    if (cmd === 'status') {
      await status();
      process.exit(0);
    }
    if (cmd === 'dev') {
      await run('npx', ['vite']);
      return;
    }
    if (cmd === 'build') {
      await run('npx', ['vite', 'build']);
      return;
    }
    if (cmd === 'typecheck') {
      // use npx tsc to respect local tsc
      await run('npx', ['tsc', '--noEmit']);
      return;
    }
    if (cmd === 'help') {
      help();
      return;
    }
    console.log('Unknown command:', cmd);
    help();
    process.exit(2);
  } catch (err) {
    console.error('Command failed:', err);
    process.exit(typeof err === 'number' ? err : 1);
  }
})();
