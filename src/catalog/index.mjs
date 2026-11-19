import { join, resolve, dirname } from 'node:path';
import { PACKAGE_ROOT } from '../lib/constants.mjs';
import { err, out, printJson } from '../lib/log.mjs';
import { checkCatalog, loadCatalog } from './validate.mjs';

const USAGE = 'usage: catalog check|list [--dir <catalog-dir>] [--json]';

export async function runCatalog(argv) {
  const [sub, ...rest] = argv;
  if (sub !== 'check' && sub !== 'list') { err(sub ? `unknown catalog command ${sub}` : 'missing catalog command'); err(USAGE); return 64; }
  let dir = join(PACKAGE_ROOT, 'catalog');
  let json = false;
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === '--json') json = true;
    else if (a === '--dir') {
      const v = rest[++i];
      if (!v || v.startsWith('--')) { err('--dir needs a directory'); err(USAGE); return 64; }
      dir = resolve(v);
    } else { err(`unexpected argument ${a}`); err(USAGE); return 64; }
  }
  const root = dirname(dir);

  if (sub === 'list') {
    const { parts, problems } = loadCatalog(dir);
    if (typeof problems[0] === 'string') { err(problems[0]); return 2; }
    if (json) printJson(parts.map(({ card }) => ({ id: card.id, kind: card.kind, title: card.title })));
    else for (const { card } of parts) out(`${String(card.id).padEnd(28)} ${String(card.kind).padEnd(7)} ${card.title}`);
    return 0;
  }

  const res = checkCatalog(dir, root);
  if (res.results.length === 1 && res.results[0].card === '.') { err(res.results[0].errors[0]); return 2; }
  if (json) printJson(res);
  else {
    for (const r of res.results) {
      if (r.ok) out(`✓ ${r.card}`);
      else { out(`✗ ${r.card}`); for (const e of r.errors) out(`    ${e}`); }
    }
    out(res.ok ? `catalog ok: ${res.results.length} part(s)` : 'catalog has invalid cards');
  }
  return res.ok ? 0 : 1;
}
