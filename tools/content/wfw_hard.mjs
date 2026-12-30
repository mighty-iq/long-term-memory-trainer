#!/usr/bin/env node
// Hard words of Word for word: what blind readers cannot restore (docs/dev/PLAN-v2.1.md section 5, CONTRACTS-6 section 2).
// Every word of a line that carries something (all but plain function words) is hidden once, alone, with the line's meaning and the
// rest of the line in view. No reader sees a line twice, because the second time would show him the word he missed. A word is hard when the
// reader gives another one. Lines that a reader restores without the meaning although half their words are hidden are known by heart.
//   node tools/content/wfw_hard.mjs make <dir>        writes in-01.txt … (one file per reader), heart-1.txt and key.json
//   node tools/content/wfw_hard.mjs score <dir>       reads out-01.txt … and heart-out-1.txt ('<item><tab><answer>'), prints a table per field,
//                                                     writes src/content/packs/hard.js
// Pure text in, text out: the readers are language models that have not seen the lines (their answers are kept outside the repository).
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
globalThis.window = globalThis; globalThis.M = globalThis.M || {};
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/content/wfw-lex.js', 'src/content/wfw-freq.js', 'src/engine/wfw-score.js', 'src/content/wfw-lines.js', 'src/engine/wfw.js']) load(f);
const M = globalThis.M, S = M.wfwScore, dir = path.join(root, 'src/content/packs');
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js') && x !== 'hard.js' && x !== 'ja.js').sort()) load('src/content/packs/' + f);
const [cmd, out] = process.argv.slice(2);
if (!cmd || !out) { console.log('usage: wfw_hard.mjs make|score <dir>'); process.exit(2); }
const READERS = 14, PLAIN = new Set('a an the of to in on at and or is are was were be been it its that which who whom whose with for by from as has have had do does did he she they we you i his her their our your my me him them us this these those there'.split(' '));
const lines = [];
for (const r of M.content.wfw.lines) { const f = r.split('|'); lines.push({ id: f[0], pack: 'town', gist: '', topic: f[4], p: M.wfw.enPassage(f[0], f.slice(5).join('|'), {}) }); }
for (const pk of M.content.wfwPacks || []) if (pk.lang === 'en') for (const r of pk.lines) { const f = r.split('|'); lines.push({ id: f[0], pack: pk.id, topic: f[1], gist: f[2], p: M.wfw.enPassage(f[0], f.slice(4).join('|'), {}) }); }
const bare = (w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const norm = (w) => S.enNorm(bare(w)).join(' ');
const testable = (l) => l.p.words.map((w, i) => i).filter((i) => { const n = norm(l.p.words[i]); return n && !PLAIN.has(n); });
const blank = (l, set) => l.p.words.map((w, i) => (set.has(i) ? w.replace(bare(w), '____') : w)).join(' ');
if (cmd === 'make') {
  fs.mkdirSync(out, { recursive: true });
  const key = {}, files = Array.from({ length: READERS }, () => []), rng = M.rng.make('hard21');
  for (const l of lines) {
    const t = rng.fork(l.id).shuffle(testable(l)), order = rng.fork('r' + l.id).shuffle(files.map((_, k) => k));
    t.forEach((w, k) => {
      if (k >= READERS) return;                    // a line with more words than readers: the rest falls back to the rule of the engine
      const id = l.id + '-' + w;
      key[id] = { line: l.id, w, a: norm(l.p.words[w]) };
      files[order[k]].push(id + '\t' + (l.gist ? 'Meaning: ' + l.gist : 'About: ' + l.topic) + '\t' + blank(l, new Set([w])));
    });
  }
  files.forEach((f, k) => fs.writeFileSync(path.join(out, 'in-' + String(k + 1).padStart(2, '0') + '.txt'), rng.fork('o' + k).shuffle(f).join('\n') + '\n'));
  const heart = lines.filter((l) => l.pack !== 'town').map((l) => {
    const t = rng.fork('h' + l.id).shuffle(testable(l)), h = t.slice(0, Math.max(3, Math.round(t.length * 0.5))).sort((a, b) => a - b);
    key['H-' + l.id] = { line: l.id, ws: h, a: h.map((i) => norm(l.p.words[i])) };
    return 'H-' + l.id + '\t' + blank(l, new Set(h));
  });
  fs.writeFileSync(path.join(out, 'heart-1.txt'), rng.fork('heart').shuffle(heart).join('\n') + '\n');
  fs.writeFileSync(path.join(out, 'key.json'), JSON.stringify(key));
  console.log(lines.length + ' lines, ' + (Object.keys(key).length - heart.length) + ' hidden words in ' + READERS + ' files (' + files.map((f) => f.length).join(' ') + '), ' + heart.length + ' lines without their meaning');
} else {
  const key = JSON.parse(fs.readFileSync(path.join(out, 'key.json'), 'utf8')), hard = {}, field = {}, byHeart = {}, packOf = {};
  lines.forEach((l) => { packOf[l.id] = l.pack; });
  let n = 0, missing = 0;
  const got = {};
  for (const f of fs.readdirSync(out).filter((x) => /^out-\d+\.txt$/.test(x))) for (const row of fs.readFileSync(path.join(out, f), 'utf8').split('\n')) { const m = /^\s*([a-z]+\d+-\d+)\s*[\t|:]\s*(.*)$/.exec(row); if (m) got[m[1]] = m[2]; }
  for (const id in key) {
    if (id.startsWith('H-')) continue;
    const k = key[id], pk = packOf[k.line], F = field[pk] = field[pk] || { hidden: 0, restored: 0 };
    if (got[id] == null) { missing++; continue; }
    n++; F.hidden++;
    if (norm(got[id]) === k.a || S.enNorm(got[id])[0] === k.a) F.restored++; else (hard[k.line] = hard[k.line] || []).push(k.w);
  }
  for (const f of fs.readdirSync(out).filter((x) => /^heart-out-\d+\.txt$/.test(x))) for (const row of fs.readFileSync(path.join(out, f), 'utf8').split('\n')) {
    const m = /^\s*(H-[a-z]+\d+)\s*[\t|:]\s*(.*)$/.exec(row); if (!m || !key[m[1]]) continue;
    const a = m[2].split(/\s*[;,|]\s*/).map((x) => norm(x)), k = key[m[1]], ok = k.a.filter((w, i) => a[i] === w).length;
    if (k.a.length >= 3 && ok / k.a.length >= 0.75) byHeart[k.line] = 1;
  }
  for (const id in hard) hard[id].sort((a, b) => a - b);
  for (const pk in field) console.log(pk.padEnd(6) + ' restored ' + field[pk].restored + ' of ' + field[pk].hidden + ' (' + Math.round((100 * field[pk].restored) / field[pk].hidden) + ' %), hard words a line ' + (lines.filter((l) => l.pack === pk).reduce((s, l) => s + (hard[l.id] || []).length, 0) / lines.filter((l) => l.pack === pk).length).toFixed(1));
  console.log(n + ' answers, ' + missing + ' missing, by heart: ' + (Object.keys(byHeart).join(' ') || 'none'));
  const js = '// Generated by tools/content/wfw_hard.mjs from the answers of blind readers; do not edit by hand.\n(function (M) { \'use strict\';\n  M.content = M.content || {};\n  M.content.wfwHard = ' + JSON.stringify({ v: 1, hard, byHeart, field }) + ';\n})(typeof window !== \'undefined\' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));\n';
  fs.writeFileSync(path.join(root, 'src/content/packs/hard.js'), js);
  console.log('wrote src/content/packs/hard.js');
}
