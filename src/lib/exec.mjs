import { spawn } from 'node:child_process';
import { accessSync, constants, statSync } from 'node:fs';
import { delimiter, join } from 'node:path';

// Runs a command without a shell. Never rejects: failures to start give code -1.
export function run(cmd, args = [], { cwd, env, timeout = 0 } = {}) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let settled = false;
    const done = (r) => { if (!settled) { settled = true; resolve(r); } };
    let child;
    try {
      child = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      return done({ code: -1, stdout, stderr: String(e.message) });
    }
    let timer;
    if (timeout > 0) {
      timer = setTimeout(() => { child.kill('SIGKILL'); done({ code: -1, stdout, stderr: stderr + `\ntimed out after ${timeout}ms` }); }, timeout);
    }
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (e) => { clearTimeout(timer); done({ code: -1, stdout, stderr: stderr + String(e.message) }); });
    child.on('close', (code) => { clearTimeout(timer); done({ code: code ?? -1, stdout, stderr }); });
  });
}

export function which(cmd) {
  for (const dir of (process.env.PATH || '').split(delimiter)) {
    if (!dir) continue;
    const p = join(dir, cmd);
    try {
      if (!statSync(p).isFile()) continue;
      accessSync(p, constants.X_OK);
      return p;
    } catch { /* keep looking */ }
  }
  return null;
}
