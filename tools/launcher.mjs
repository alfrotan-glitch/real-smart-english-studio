#!/usr/bin/env node
import { spawn } from 'child_process';
import net from 'net';
import os from 'os';

function spawnProcess(cmd, args, name) {
  console.log(`[launcher] starting ${name}: ${cmd} ${args.join(' ')}`);
  // Use shell:true for better cross-platform resolution (Windows may not find npx without shell)
  const p = spawn(cmd, args, { stdio: 'inherit', shell: true });
  p.on('exit', (code, sig) => console.log(`[launcher] ${name} exited ${code ?? sig}`));
  return p;
}

function waitForPort(host, port, timeout = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const s = new net.Socket();
      s.setTimeout(1000);
      s.once('error', () => {
        s.destroy();
        if (Date.now() - start > timeout) reject(new Error('timeout'));
        else setTimeout(check, 250);
      });
      s.once('timeout', () => {
        s.destroy();
        if (Date.now() - start > timeout) reject(new Error('timeout'));
        else setTimeout(check, 250);
      });
      s.connect(port, host, () => {
        s.end();
        resolve();
      });
    };
    check();
  });
}

function openBrowser(url) {
  const platform = os.platform();
  console.log(`[launcher] opening browser to ${url}`);
  if (platform === 'win32') {
    // Use cmd start; the empty title prevents treating the URL as a title
    spawn('cmd', ['/c', 'start', '""', url], { detached: true, stdio: 'ignore' }).unref();
    return;
  }
  if (platform === 'darwin') {
    spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    return;
  }
  // linux
  spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
}

async function main() {
  // Start server and vite
  // Start via npm run so environment and PATH resolution are consistent
  const server = spawnProcess('npm', ['run', 'start:server'], 'server');
  const vite = spawnProcess('npm', ['run', 'dev'], 'vite');

  // Cleanup on signals
  const cleanup = () => {
    try {
      server.kill();
    } catch {}
    try {
      vite.kill();
    } catch {}
    process.exit(0);
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);

  // Wait for vite dev server (default 5173) then open browser
  try {
    await waitForPort('127.0.0.1', 5173, 45000);
    openBrowser('http://localhost:5173');
  } catch (err) {
    console.warn('[launcher] timeout waiting for dev server; opening browser anyway');
    openBrowser('http://localhost:5173');
  }

  // keep process alive while children run
  process.stdin.resume();
}

main().catch((err) => {
  console.error('[launcher] failed', err);
  process.exit(1);
});
