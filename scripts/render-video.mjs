#!/usr/bin/env node
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { parseCliArgs, resolveHtmlEntry, writeFileSafe } from './lib/shared.mjs';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg'
};

/**
 * Locate a Chromium / Google Chrome executable on the host.
 */
export function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
  ].filter(Boolean);

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }

  for (const cmd of ['google-chrome', 'chromium', 'chromium-browser']) {
    const res = spawnSync('which', [cmd], { encoding: 'utf8' });
    if (res.status === 0 && res.stdout.trim()) {
      return res.stdout.trim();
    }
  }
  return null;
}

/**
 * Reserve an unused TCP port on 127.0.0.1.
 */
function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

/**
 * Start a lightweight local static server for rendering compositions with relative assets.
 */
function startStaticServer(rootDir, port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${port}`);
      const relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '') || 'index.html';
      const target = path.resolve(rootDir, relPath);
      if (!target.startsWith(path.resolve(rootDir))) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(target).pipe(res);
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

/**
 * Minimal CDP WebSocket client using Node's global WebSocket.
 */
class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.eventWaiters = [];

    this.ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) {
            entry.reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
          } else {
            entry.resolve(msg.result || {});
          }
        }
      } else if (msg.method) {
        for (let i = this.eventWaiters.length - 1; i >= 0; i -= 1) {
          const waiter = this.eventWaiters[i];
          if (waiter.method === msg.method) {
            this.eventWaiters.splice(i, 1);
            waiter.resolve(msg.params || {});
          }
        }
      }
    });
  }

  async connect() {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', (err) => reject(new Error(`WebSocket error: ${err.message || err}`)), {
        once: true
      });
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  waitForEvent(method, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.eventWaiters.indexOf(waiter);
        if (idx !== -1) this.eventWaiters.splice(idx, 1);
        reject(new Error(`Timed out waiting for CDP event ${method}`));
      }, timeoutMs);
      const waiter = {
        method,
        resolve: (params) => {
          clearTimeout(timer);
          resolve(params);
        }
      };
      this.eventWaiters.push(waiter);
    });
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // Ignore close errors
    }
  }
}

async function waitForPageTarget(cdpPort, timeoutMs = 12000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (pageTarget) return pageTarget.webSocketDebuggerUrl;
      }
    } catch {
      // Chrome still booting
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(`Headless Chrome CDP endpoint did not become ready on port ${cdpPort}`);
}

/**
 * Deterministically render an HTML/GSAP composition to MP4 using headless Chrome + FFmpeg.
 */
export async function renderVideo(options = {}) {
  const chromeBin = findChromeBinary();
  if (!chromeBin) {
    throw new Error('Google Chrome or Chromium not found. Set CHROME_PATH or install Chrome.');
  }
  if (spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }).status !== 0) {
    throw new Error('FFmpeg is required for MP4 rendering.');
  }

  const targetInput = options.target || '.';
  const isUrl = /^https?:\/\//i.test(targetInput);
  let server = null;
  let pageUrl = targetInput;
  let baseDir = process.cwd();

  if (!isUrl) {
    const entryFile = resolveHtmlEntry(targetInput, 'index.html');
    baseDir = path.dirname(entryFile);
    const httpPort = await getFreePort();
    server = await startStaticServer(baseDir, httpPort);
    pageUrl = `http://127.0.0.1:${httpPort}/${encodeURIComponent(path.basename(entryFile))}?render=1`;
  }

  const outputPath = path.resolve(options.output || path.join(baseDir, 'out/video.mp4'));
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const cdpPort = await getFreePort();
  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'cve-chrome-'));
  const chromeProc = spawn(
    chromeBin,
    [
      '--headless=new',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${tmpProfile}`,
      '--disable-gpu',
      '--hide-scrollbars',
      '--mute-audio',
      '--no-first-run',
      '--no-default-browser-check',
      '--allow-file-access-from-files',
      '--window-size=1920,1080',
      'about:blank'
    ],
    { stdio: 'ignore' }
  );

  let cdp = null;
  try {
    const wsUrl = await waitForPageTarget(cdpPort);
    cdp = new CdpClient(wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    const loadWaiter = cdp.waitForEvent('Page.loadEventFired', 20000);
    await cdp.send('Page.navigate', { url: pageUrl });
    await loadWaiter;

    // Wait for fonts and local images + read stage metadata from DOM
    const metaEval = await cdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        if (document.fonts && document.fonts.ready) {
          await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 3000))]);
        }
        await Promise.all(Array.from(document.images).map(img =>
          img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })
        ));
        const stage = document.getElementById('composition-stage') || document.body;
        const cs = getComputedStyle(stage);
        const w = parseInt(cs.getPropertyValue('--stage-w')) || stage.offsetWidth || 1920;
        const h = parseInt(cs.getPropertyValue('--stage-h')) || stage.offsetHeight || 1080;
        const fps = Number(stage.getAttribute('data-fps')) || 30;
        const duration = Number(stage.getAttribute('data-duration')) || 12;
        const hud = document.getElementById('preview-hud');
        if (hud) hud.style.display = 'none';
        return { width: w, height: h, fps, duration };
      })()`
    });

    const stageMeta = metaEval?.result?.value || { width: 1920, height: 1080, fps: 30, duration: 12 };
    const width = options.width ? Number(options.width) : stageMeta.width;
    const height = options.height ? Number(options.height) : stageMeta.height;
    const fps = options.fps ? Number(options.fps) : stageMeta.fps;
    const duration = options.duration ? Number(options.duration) : stageMeta.duration;
    const totalFrames = Math.max(1, Math.round(duration * fps));
    const snapshotFrame = Math.min(totalFrames - 1, Math.round(0.1 * fps));
    const posterFrame = Math.max(0, Math.min(totalFrames - 1, Math.round((duration - 0.5) * fps)));

    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false
    });

    await cdp.send('Runtime.evaluate', {
      expression: `window.dispatchEvent(new Event('resize'));`
    });

    const ffmpegArgs = [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(fps),
      '-i', '-'
    ];

    if (options.audioPath) {
      const absAudio = path.resolve(options.audioPath);
      if (!fs.existsSync(absAudio)) {
        throw new Error(`Audio file not found: ${absAudio}`);
      }
      ffmpegArgs.push(
        '-i', absAudio,
        '-af', 'apad,loudnorm=I=-15:TP=-1.5:LRA=11',
        '-c:a', 'aac',
        '-b:a', '192k'
      );
    }

    ffmpegArgs.push(
      '-t', String(duration),
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-colorspace', 'bt709',
      '-color_primaries', 'bt709',
      '-color_trc', 'bt709',
      '-crf', String(options.crf ?? 18),
      '-preset', 'fast',
      '-movflags', '+faststart',
      outputPath
    );

    const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
    let ffmpegStderr = '';
    ffmpeg.stderr.on('data', (chunk) => {
      ffmpegStderr += String(chunk);
    });

    const ffmpegDone = new Promise((resolve, reject) => {
      ffmpeg.on('error', reject);
      ffmpeg.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg exited with code ${code}: ${ffmpegStderr.slice(-600)}`));
      });
    });

    let snapshotSaved = null;
    let posterSaved = null;
    for (let f = 0; f < totalFrames; f += 1) {
      const t = Number((f / fps).toFixed(4));
      await cdp.send('Runtime.evaluate', {
        awaitPromise: true,
        expression: `new Promise((resolve) => {
          if (typeof window.__seekTo === 'function') window.__seekTo(${t});
          else if (typeof window.renderFrame === 'function') window.renderFrame(${f}, ${fps});
          requestAnimationFrame(() => requestAnimationFrame(resolve));
        })`
      });

      if (options.snapshot && f === snapshotFrame) {
        const pngShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
        snapshotSaved = writeFileSafe(options.snapshot, Buffer.from(pngShot.data, 'base64'));
      }

      if (options.poster && f === posterFrame) {
        const isJpg = /\.(jpe?g)$/i.test(options.poster);
        const posterShot = await cdp.send('Page.captureScreenshot', {
          format: isJpg ? 'jpeg' : 'png',
          ...(isJpg ? { quality: 92 } : {})
        });
        posterSaved = writeFileSafe(options.poster, Buffer.from(posterShot.data, 'base64'));
      }

      const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
      const buf = Buffer.from(shot.data, 'base64');
      if (!ffmpeg.stdin.write(buf)) {
        await once(ffmpeg.stdin, 'drain');
      }
    }

    ffmpeg.stdin.end();
    await ffmpegDone;

    return {
      outputPath,
      snapshotPath: snapshotSaved,
      posterPath: posterSaved,
      width,
      height,
      fps,
      duration,
      totalFrames,
      hasAudio: Boolean(options.audioPath)
    };
  } finally {
    if (cdp) cdp.close();
    try {
      const closed = once(chromeProc, 'close').catch(() => {});
      chromeProc.kill('SIGKILL');
      await Promise.race([closed, new Promise((r) => setTimeout(r, 1200))]);
    } catch {
      // Ignore
    }
    if (server) {
      await new Promise((r) => server.close(r));
    }
    try {
      fs.rmSync(tmpProfile, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
    } catch {
      // Ignore lingering Chrome temp lockfiles on OS cleanup
    }
  }
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('render-video.mjs')
) {
  const { flags, positionals } = parseCliArgs(process.argv.slice(2));
  if (flags.help) {
    console.log(
      'Usage: node ./scripts/render-video.mjs [html-or-dir] [--output ./out/video.mp4] [--audio ./music.wav] [--snapshot ./frame-0.1s.png] [--poster ./poster.jpg] [--fps 30] [--duration 12] [--width 1080] [--height 1920] [--json]'
    );
    process.exit(0);
  }

  try {
    const res = await renderVideo({
      target: flags.file || positionals[0] || '.',
      output: flags.output,
      audioPath: flags.audio,
      snapshot: flags.snapshot,
      poster: flags.poster,
      fps: flags.fps,
      duration: flags.duration,
      width: flags.width,
      height: flags.height,
      crf: flags.crf
    });

    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(
        `Rendered ${res.width}x${res.height} @ ${res.fps}fps (${res.totalFrames} frames, ${res.duration}s) -> ${res.outputPath}`
      );
      if (res.snapshotPath) {
        console.log(`Captured Frame 1 snapshot -> ${res.snapshotPath}`);
      }
    }
  } catch (err) {
    console.error(`render-video error: ${err.message}`);
    process.exit(1);
  }
}
