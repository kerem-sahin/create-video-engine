import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, extname, join, sep } from 'node:path';

// Files in the video project that the person posts or pastes along with the video.
const PROJECT_FILES = ['share-copy.txt', 'CREDITS.md'];

/**
 * Where a video project's deliverables go: <studio>/ready/<brand>-<slug>/.
 * The project must sit at <studio>/brands/<brand>/videos/<slug> with studio.json at <studio>.
 */
export function readyDir(project) {
  const parts = project.split(sep);
  const n = parts.length;
  if (n < 5 || parts[n - 2] !== 'videos' || parts[n - 4] !== 'brands') return null;
  const studio = parts.slice(0, n - 4).join(sep) || sep;
  if (!existsSync(join(studio, 'studio.json'))) return null;
  return { studio, dir: join(studio, 'ready', `${parts[n - 3]}-${parts[n - 1]}`) };
}

/**
 * Copy a verified MP4 and the files that go with it into the studio's ready/ folder, so the person
 * finds every finished video one folder down from the studio root. Only called after verify passed.
 */
export function deliver({ project, mp4 }) {
  const where = readyDir(project);
  if (!where) return { status: 'skipped', reason: 'the project is not at <studio>/brands/<brand>/videos/<slug>; nothing copied' };
  mkdirSync(where.dir, { recursive: true });
  const copied = [];
  const put = (src) => {
    const dest = join(where.dir, basename(src));
    copyFileSync(src, dest);
    copied.push(dest);
  };
  put(mp4);
  for (const f of PROJECT_FILES) {
    const p = join(project, f);
    if (existsSync(p) && statSync(p).isFile()) put(p);
  }
  // Written next to the MP4 by some lanes: subtitles (<stem>.srt) and YouTube chapters.
  const stem = basename(mp4, extname(mp4));
  const beside = dirname(mp4);
  for (const f of readdirSync(beside)) {
    if (f === basename(mp4) || f.endsWith('.mp4')) continue;
    if (f === 'chapters.txt' || f.startsWith(`${stem}.`)) {
      const p = join(beside, f);
      if (statSync(p).isFile()) put(p);
    }
  }
  return { status: 'done', dir: where.dir, files: copied };
}
