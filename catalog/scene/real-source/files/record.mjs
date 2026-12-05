#!/usr/bin/env node
// record: run a command and keep exactly what it printed, so a video never shows invented output.
//   node parts/real-source/record.mjs <out.json> [--cwd <dir>] [--show "<command as shown>"] [--allow] -- <command> [args...]
// The file holds { cmd, output, exit, date }. A failing command is recorded too (an error can be the lesson).
// Output with a home path, an e-mail address or something that looks like a key is refused; --allow keeps it.
// Own code. Zero dependencies.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";

const argv = process.argv.slice(2);
const cut = argv.indexOf("--");
const usage = () => { console.error('usage: record.mjs <out.json> [--cwd <dir>] [--show "<command>"] [--allow] -- <command> [args...]'); process.exit(64); };
if (cut < 1 || cut === argv.length - 1) usage();
const head = argv.slice(0, cut), command = argv.slice(cut + 1);
let out = null, cwd = process.cwd(), show = null, allow = false;
for (let i = 0; i < head.length; i++) {
  if (head[i] === "--allow") allow = true;
  else if (head[i] === "--cwd" && head[i + 1]) cwd = resolve(head[++i]);
  else if (head[i] === "--show" && head[i + 1]) show = head[++i];
  else if (!head[i].startsWith("--") && !out) out = resolve(head[i]);
  else usage();
}
if (!out) usage();

// stderr goes where stdout goes, in the order the program wrote it
const r = spawnSync("sh", ["-c", 'exec "$@" 2>&1', "sh", ...command], { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
if (r.error || r.status === 127) { console.error("record: could not run " + command[0] + ": " + (r.error?.message ?? r.stdout.trim())); process.exit(2); }

const quote = (s) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `"${s}"`);
const rec = { cmd: show ?? command.map(quote).join(" "), output: r.stdout.replace(/\s+$/, ""), exit: r.status, date: new Date().toISOString().slice(0, 10) };

const PRIVATE = [
  ["a path in the home folder", new RegExp(homedir().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))],
  ["an e-mail address", /[\w.+-]+@[\w-]+\.[a-z]{2,}/i],
  ["something that looks like a key or token", /\b(?:gh[pousr]_\w{20,}|github_pat_\w{20,}|sk-[\w-]{20,}|AKIA[A-Z0-9]{16}|npm_\w{20,}|xox[abpr]-[\w-]{10,}|AIza[\w-]{30,})|-----BEGIN [A-Z ]*PRIVATE KEY/],
];
const found = PRIVATE.filter(([, re]) => re.test(rec.cmd + "\n" + rec.output)).map(([name]) => name);
if (found.length && !allow) {
  console.error(`record: not saved, the recording shows ${found.join(" and ")}. Run it so this is not printed (--cwd with relative paths, sample data), or add --allow after looking.`);
  process.exit(1);
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(rec, null, 1) + "\n");
console.log(`$ ${rec.cmd}\n${rec.output}\n[exit ${rec.exit}] saved ${out}`);
