import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, join, normalize } from 'node:path';

export const KINDS = ['scene', 'motion', 'check', 'sound', 'tool'];
export const HOW = ['own code', 'copied', 'link-only'];
export const OPEN_LICENCES = ['MIT', 'Apache-2.0', 'CC0', 'CC-BY-4.0', 'own'];
// Licences that forbid commercial use: the card may point to the source but nothing is copied.
export const NONCOMMERCIAL_LICENCES = ['PolyForm-Noncommercial', 'CC-BY-NC-4.0', 'CC-BY-NC-SA-4.0', 'CC-BY-NC-ND-4.0'];
const isNonCommercial = (l) => NONCOMMERCIAL_LICENCES.includes(l) || /^CC-BY-NC/.test(l) || /noncommercial/i.test(l);

const isStr = (v) => typeof v === 'string' && v.trim() !== '';
const insideRepo = (p) => isStr(p) && !isAbsolute(p) && !normalize(p).split(/[\\/]/).includes('..');

/** Returns a list of error messages (empty = valid). `repoRoot` is where card file paths resolve. */
export function validateCard(card, repoRoot) {
  const errs = [];
  if (!card || typeof card !== 'object' || Array.isArray(card)) return ['card must be a JSON object'];

  for (const f of ['id', 'title', 'what_it_does', 'when_to_use']) {
    if (!isStr(card[f])) errs.push(`${f}: required, non-empty string`);
  }
  if (isStr(card.id) && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(card.id)) errs.push('id: lowercase letters, digits and hyphens only');
  if (!KINDS.includes(card.kind)) errs.push(`kind: must be one of ${KINDS.join(', ')}`);

  const s = card.source;
  let how = null;
  let licence = null;
  if (!s || typeof s !== 'object' || Array.isArray(s)) errs.push('source: required object {repo, url, licence, how}');
  else {
    for (const f of ['repo', 'url', 'licence', 'how']) if (!isStr(s[f])) errs.push(`source.${f}: required, non-empty string`);
    if (isStr(s.url) && !/^https?:\/\//.test(s.url)) errs.push('source.url: must start with http:// or https://');
    how = s.how;
    licence = s.licence;
    if (isStr(how) && !HOW.includes(how)) errs.push(`source.how: must be one of ${HOW.join(', ')}`);
    if (isStr(licence) && !OPEN_LICENCES.includes(licence) && !isNonCommercial(licence)) {
      errs.push(`source.licence: must be one of ${OPEN_LICENCES.join(', ')} (or a non-commercial licence with how "link-only")`);
    }
  }

  const v = card.verified_with;
  if (!v || typeof v !== 'object' || Array.isArray(v)) errs.push('verified_with: required object {hyperframes, date}');
  else {
    if (!isStr(v.hyperframes)) errs.push('verified_with.hyperframes: required version string');
    if (!isStr(v.date) || !/^\d{4}-\d{2}-\d{2}$/.test(v.date) || Number.isNaN(Date.parse(v.date))) errs.push('verified_with.date: required, YYYY-MM-DD');
  }

  const files = card.files;
  if (!Array.isArray(files)) errs.push('files: required array (empty for link-only)');
  else {
    for (const p of files) {
      if (!insideRepo(p)) errs.push(`files: "${p}" must be a relative path inside the repo`);
      else if (repoRoot && !existsSync(join(repoRoot, p))) errs.push(`files: "${p}" does not exist`);
    }
    if (how === 'link-only' && files.length > 0) errs.push('files: a link-only part must have no files');
    if ((how === 'own code' || how === 'copied') && files.length === 0) errs.push(`files: a part with how "${how}" must list its files`);
    if (isStr(licence) && isNonCommercial(licence)) {
      if (how !== 'link-only') errs.push(`source.licence: ${licence} is non-commercial, so how must be "link-only"`);
      if (files.length > 0) errs.push(`files: ${licence} is non-commercial, so nothing may be copied (files must be empty)`);
    }
  }

  if (card.example !== null) {
    if (!insideRepo(card.example)) errs.push('example: must be null or a relative path inside the repo');
    else if (repoRoot && !existsSync(join(repoRoot, card.example))) errs.push(`example: "${card.example}" does not exist`);
  }
  if (!Array.isArray(card.requirements) || card.requirements.some((r) => !isStr(r) || !/^[A-Z]\d+$/.test(r))) {
    errs.push('requirements: required array of requirement IDs like "G1"');
  }
  if (card.notes !== undefined && !isStr(card.notes)) errs.push('notes: if present, a non-empty string');
  return errs;
}

/** Reads every catalog/<kind>/<id>/part.json under `catalogDir`. */
export function loadCatalog(catalogDir) {
  const parts = [];
  const problems = [];
  if (!existsSync(catalogDir) || !statSync(catalogDir).isDirectory()) return { parts, problems: [`catalog directory not found: ${catalogDir}`] };
  const dirs = (p) => readdirSync(p, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  for (const kind of dirs(catalogDir)) {
    for (const id of dirs(join(catalogDir, kind))) {
      const rel = `${kind}/${id}/part.json`;
      const file = join(catalogDir, kind, id, 'part.json');
      if (!existsSync(file)) { problems.push({ card: rel, errors: ['part.json is missing'] }); continue; }
      let card;
      try { card = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { problems.push({ card: rel, errors: [`not valid JSON: ${e.message}`] }); continue; }
      parts.push({ rel, kind, id, card });
    }
  }
  return { parts, problems };
}

/** Validates the whole catalog. Returns { cards: [{card, ok, errors}], ok }. */
export function checkCatalog(catalogDir, repoRoot) {
  const { parts, problems } = loadCatalog(catalogDir);
  const results = [];
  if (typeof problems[0] === 'string') return { ok: false, results: [{ card: '.', ok: false, errors: problems }] };
  for (const p of problems) results.push({ card: p.card, ok: false, errors: p.errors });
  const seen = new Set();
  for (const { rel, kind, id, card } of parts) {
    const errors = validateCard(card, repoRoot);
    if (card && card.kind !== kind) errors.push(`kind: "${card.kind}" does not match its folder "${kind}"`);
    if (card && card.id !== id) errors.push(`id: "${card.id}" does not match its folder "${id}"`);
    if (card && isStr(card.id)) {
      if (seen.has(card.id)) errors.push(`id: "${card.id}" is used by more than one card`);
      seen.add(card.id);
    }
    results.push({ card: rel, ok: errors.length === 0, errors });
  }
  return { ok: results.every((r) => r.ok), results };
}
