// source-scenes: real code and real command output as HTML + GSAP lines for a composition.
// Code is read from the source file when the video is built and found by its text, never by a typed line number;
// output comes from record.mjs files. A text that is not there (any more) stops the build.
// The look is the brand's: this file sets only what reading needs. See README.md.
// Own code. Zero dependencies.
import { readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const num = (x) => Math.round(x * 100) / 100;
const ANSI = { 31: "err", 32: "ok", 33: "warn", 34: "info", 35: "info", 36: "info", 91: "err", 92: "ok", 93: "warn", 94: "info", 95: "info", 96: "info" };

/** One printed line -> [{ t, cls }]. A carriage return keeps what stayed on screen. */
function segments(raw) {
  const clean = raw.replace(/\x1b\[[0-9;?]*[A-LN-Za-ln-z]/g, "");
  const last = clean.split("\r").filter((s) => s.replace(/\x1b\[[0-9;]*m/g, "").trim()).pop() ?? "";
  const out = [];
  let colour = "", bold = false;
  for (const part of last.split(/(\x1b\[[0-9;]*m)/)) {
    const m = part.match(/^\x1b\[([0-9;]*)m$/);
    if (m) {
      for (const c of (m[1] || "0").split(";").map(Number)) {
        if (c === 0) { colour = ""; bold = false; } else if (c === 1) bold = true; else if (c === 39) colour = ""; else if (ANSI[c]) colour = `src-${ANSI[c]}`;
      }
    } else if (part) out.push({ t: part, cls: [colour, bold && "src-bold"].filter(Boolean).join(" ") });
  }
  return out;
}

const span = ({ t, cls }) => (cls ? `<span class="${cls}">${esc(t)}</span>` : esc(t));
function slice(segs, from, to) {
  const out = [];
  let at = 0;
  for (const s of segs) {
    const a = Math.max(from - at, 0), b = Math.min(to - at, s.t.length);
    if (b > a) out.push({ ...s, t: s.t.slice(a, b) });
    at += s.t.length;
  }
  return out;
}

/** Wraps each mark's exact text; the text must be on these lines exactly once. */
function markLines(id, lines, marks) {
  const text = lines.map((l) => l.map((s) => s.t).join(""));
  const at = marks.map((m, k) => {
    const hits = text.flatMap((t, i) => { const r = []; for (let p = t.indexOf(m.text); p >= 0; p = t.indexOf(m.text, p + 1)) r.push([i, p]); return r; });
    if (hits.length !== 1) throw new Error(`${id}: the marked text "${m.text}" is on the shown lines ${hits.length} times, it must be there once`);
    return { k, line: hits[0][0], from: hits[0][1], to: hits[0][1] + m.text.length };
  });
  return lines.map((segs, i) => {
    let html = "", p = 0;
    const rest = (a, b) => { const s = slice(segs, a, b).map(span).join(""); return s ? `<span class="src-rest">${s}</span>` : ""; };
    for (const m of at.filter((x) => x.line === i).sort((a, b) => a.from - b.from)) {
      if (m.from < p) throw new Error(`${id}: two marks overlap`);
      html += rest(p, m.from) + `<span class="src-mark" id="${id}-m${m.k}"><i class="src-box"></i>${slice(segs, m.from, m.to).map(span).join("")}</span>`;
      p = m.to;
    }
    return (html + rest(p, text[i].length)) || "&nbsp;";
  });
}

/** One mark at a time stands out; everything else steps back until `until` (or the next mark). */
function markTimeline(id, marks, dim, fade) {
  return marks.map((m, k) => {
    const others = `#${id} .src-rest, #${id} .src-mark:not(#${id}-m${k})`;
    let tl = `tl.to("#${id}-m${k} .src-box",{opacity:1,duration:${fade}},${num(m.at)});\n`;
    tl += `tl.to("#${id}-m${k}",{opacity:1,duration:${fade}},${num(m.at)});\ntl.to("${others}",{opacity:${dim},duration:${fade}},${num(m.at)});\n`;
    const next = marks[k + 1];
    const end = m.until ?? next?.at;
    if (end !== undefined) tl += `tl.to("#${id}-m${k} .src-box",{opacity:0,duration:${fade}},${num(end)});\n`;
    if (m.until !== undefined && !(next && next.at - m.until < fade)) tl += `tl.to("${others}",{opacity:1,duration:${fade}},${num(m.until)});\n`;
    return tl;
  }).join("");
}

/** @param {string} dir the video's folder; write() puts sources.json there for verify. */
export function sources(dir) {
  const shown = [], ids = new Set();
  const take = (id) => {
    if (!/^[a-z][\w-]*$/i.test(id ?? "")) throw new Error(`bad id "${id}"`);
    if (ids.has(id)) throw new Error(`id "${id}" is used twice`);
    ids.add(id);
  };
  return {
    /** { id, file, find, lines = 1, marks = [{ text, at, until }], dim = 0.4, fade = 0.25, numbers = true } */
    code({ id, file, find, lines = 1, marks = [], dim = 0.4, fade = 0.25, numbers = true }) {
      take(id);
      const src = readFileSync(file, "utf8").split(/\r?\n/);
      const hits = src.flatMap((l, i) => (l.includes(find) ? [i] : []));
      if (hits.length !== 1) throw new Error(`${id}: "${find}" is on ${hits.length} lines of ${basename(file)}${hits.length ? ` (${hits.map((i) => i + 1).join(", ")})` : ""}, it must be on one`);
      const rows = src.slice(hits[0], hits[0] + lines).map((l) => l.replace(/\t/g, "    "));
      const indent = Math.min(...rows.filter((r) => r.trim()).map((r) => r.match(/^ */)[0].length));
      const cut = rows.map((r) => r.slice(indent));
      shown.push({ from: `${basename(file)}:${hits[0] + 1}`, text: cut.map((r, i) => `${hits[0] + i + 1} ${r}`).join("\n") });
      const html = markLines(id, cut.map((t) => (t ? [{ t, cls: "" }] : [])), marks)
        .map((h, i) => `<div class="src-row">${numbers ? `<span class="src-no">${hits[0] + i + 1}</span>` : ""}<span class="src-text">${h}</span></div>`).join("");
      return { html: `<div class="src${numbers ? " src-numbered" : ""}" id="${id}">${html}</div>`, tl: markTimeline(id, marks, dim, fade) };
    },
    /** { id, recording, at, marks, dim = 0.4, fade = 0.25, perChar = 0.035 (0: the command is already typed), prompt = "$" }; returns `done`, when all output is up */
    terminal({ id, recording, at, marks = [], dim = 0.4, fade = 0.25, perChar = 0.035, prompt = "$" }) {
      take(id);
      const r = JSON.parse(readFileSync(recording, "utf8"));
      shown.push({ from: basename(recording), text: `${r.cmd}\n${r.output.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "")}` });
      const out = r.output ? r.output.split("\n").map(segments) : [];
      const typing = perChar ? num(Math.max(0.4, r.cmd.length * perChar)) : 0;
      let tl = !typing ? "" : `tl.fromTo("#${id}-cmd",{clipPath:"inset(0 100% 0 0)"},{clipPath:"inset(0 0% 0 0)",duration:${typing},ease:"steps(${Math.max(4, r.cmd.length)})"},${num(at)});\n`;
      const first = at + typing + 0.25;
      const rows = markLines(id, out, marks).map((h, i) => {
        tl += `tl.fromTo("#${id}-o${i}",{opacity:0},{opacity:1,duration:0.12},${num(first + i * 0.04)});\n`;
        return `<div class="src-row" id="${id}-o${i}"><span class="src-text">${h}</span></div>`;
      }).join("");
      const cmd = `<div class="src-row"><span class="src-text"><span class="src-rest"><span class="src-prompt">${esc(prompt)}</span> <span class="src-cmd" id="${id}-cmd">${esc(r.cmd)}</span></span></span></div>`;
      const done = num(first + Math.max(0, out.length - 1) * 0.04 + 0.12);
      for (const m of marks) if (m.at < done) throw new Error(`${id}: the mark "${m.text}" at ${m.at} s comes before its output is up (${done} s)`);
      return { html: `<div class="src" id="${id}">${cmd}${rows}</div>`, tl: tl + markTimeline(id, marks, dim, fade), done, typed: num(at + typing) };
    },
    /** What was shown, for verify: numbers in real code and output need not be in BRIEF.md. */
    write() { writeFileSync(join(dir, "sources.json"), JSON.stringify({ shown }, null, 1) + "\n"); },
  };
}

/** Reading rules only. Panel, size, colours, placement and how a mark looks belong to the brand: `:where` lets any rule of yours win. */
export const css = `
:where(.src){font-family:var(--f-mono,"JetBrains Mono",monospace);font-variant-ligatures:none;font-feature-settings:"liga" 0,"calt" 0;line-height:1.5;color:var(--c-ink,#eee)}
:where(.src-row){display:block}
:where(.src-numbered .src-row){display:grid;grid-template-columns:1.8em 1fr;column-gap:.8em}
:where(.src-no){color:var(--c-muted,#888);text-align:right}
:where(.src-text){white-space:pre-wrap;overflow-wrap:anywhere;min-width:0}
:where(.src-mark){position:relative;display:inline-block}
:where(.src-box){position:absolute;inset:-.06em -.14em;border:.07em solid var(--c-accent,currentColor);border-radius:.2em;opacity:0;pointer-events:none}
:where(.src-cmd){display:inline-block}
:where(.src-prompt){color:var(--c-muted,#888)}
:where(.src-bold){font-weight:700}
:where(.src-err){color:var(--c-error,#f85149)}:where(.src-ok){color:var(--c-ok,#3fb950)}:where(.src-warn){color:var(--c-warn,#d29922)}:where(.src-info){color:var(--c-info,#58a6ff)}
`;
