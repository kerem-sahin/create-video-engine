// Stable codes for the failures a new person can hit. A code never changes meaning once released; each one has a
// heading in docs/ERRORS.md (what it means, how to fix it). Usage mistakes (a wrong flag) get no code: the message
// already says what to type. tests/errors.test.mjs keeps this list and the page in step.
export const ERRORS_URL = 'https://github.com/kerem-sahin/create-video-engine/blob/main/docs/ERRORS.md';

export const CODES = {
  'CVE-E-NODE': 'Node.js is older than 22',
  'CVE-E-FFMPEG': 'ffmpeg or ffprobe is missing or does not run',
  'CVE-E-HF-MISSING': 'HyperFrames is not installed in this studio',
  'CVE-E-HF-DOCTOR': "HyperFrames' own check gave no answer",
  'CVE-E-CHROME': 'the browser HyperFrames renders with is missing',
  'CVE-E-NPM-INSTALL': 'npm install failed while creating the studio',
  'CVE-E-NO-STUDIO': 'no studio here',
  'CVE-E-STUDIO-JSON': 'studio.json cannot be read',
  'CVE-E-MP4': 'the video file is missing or cannot be read',
  'CVE-E-YTDLP': 'a reference URL needs yt-dlp',
  'CVE-W-HDR': 'an HDR (iPhone) clip was converted without tone mapping',
};

/** "[CVE-E-…]" for a known code; an unknown one is a bug in this package, so it throws. */
export function tag(code) {
  if (!CODES[code]) throw new Error(`unknown error code ${code}`);
  return `[${code}]`;
}

/** The line that points to the fix: the page anchor plus the copy shipped inside the studio. */
export function more(code) {
  tag(code);
  return `Fix: ${ERRORS_URL}#${code.toLowerCase()} (also in node_modules/create-video-engine/docs/ERRORS.md)`;
}
