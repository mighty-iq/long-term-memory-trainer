#!/usr/bin/env node
// Checks the Word for word packs (src/content/packs/*.js; format in docs/dev/PLAN-v2.1.md section 5 and CONTRACTS-6).
// Usage: node tools/content/packs_check.mjs [pack id ...] [--table] ; exit 1 on an error.
// A pack: M.content.wfwPacks.push({ id, lang, name, blurb, lines: [row, ...] }); an English row is
// 'id|cue|gist|say|markup' (say: the spoken form when it differs from the text, else empty; old books: by|title|year in
// pack.src[id]); a Japanese row is 'id|cue|gist|level|parts' with parts '漢字[かんじ] / …' (see jaRow below).
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
globalThis.window = globalThis; globalThis.M = globalThis.M || {};
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/content/wfw-lex.js', 'src/content/wfw-freq.js', 'src/engine/wfw-score.js', 'src/content/wfw-lines.js', 'src/engine/wfw.js']) load(f);
const dir = path.join(root, 'src/content/packs'), M = globalThis.M;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js')).sort()) load('src/content/packs/' + f);
const only = process.argv.slice(2).filter((x) => !x.startsWith('--')), table = process.argv.includes('--table');
const STOP = new Set('a an the of to in on at by for from with without and or but nor so if when while as than that this these those it its is are was were be been being has have had do does did not no any every each all both he she they we you i his her their our your my who which what whose whom there here then into onto over under up down out off can could may might must shall should will would'.split(' '));
const stem = (w) => w.replace(/(ings?|ed|es|s|ly)$/, '');
const cw = (t) => new Set(M.wfwScore.enNorm(t).filter((w) => !STOP.has(w) && w.length > 2).map(stem));
const syl = (t) => M.wfwScore.enNorm(t).reduce((n, w) => { if (/^\d+$/.test(w)) return n + Math.min(8, 1 + w.length); let x = w.replace(/e$/, '').match(/[aeiouy]+/g); let k = x ? x.length : 1; if (/[^aeiouy]le$/.test(w)) k++; return n + Math.max(1, k); }, 0);
const jac = (a, b) => { let k = 0; for (const x of a) if (b.has(x)) k++; return k / Math.max(1, a.size + b.size - k); };
let bad = 0; const err = (id, m) => { bad++; console.log('ERROR ' + id + ': ' + m); }, warn = (id, m) => console.log('warn  ' + id + ': ' + m);
const packs = (M.content.wfwPacks || []).filter((p) => !only.length || only.includes(p.id));
const old = (M.content.wfw.lines || []).map((r) => M.wfw.parseMarkup ? M.wfw.enPassage(r.split('|')[0], r.split('|').slice(5).join('|'), {}) : null).filter(Boolean);
const all = [], allCues = {};
for (const pk of packs) {
  if (!pk.id || !pk.name || !pk.blurb || !Array.isArray(pk.lines)) { err(pk.id || '?', 'pack needs id, name, blurb, lines'); continue; }
  if (pk.lang === 'ja') { jaPack(pk); continue; }
  const rows = [], opens = {};
  pk.lines.forEach((row, i) => {
    const f = row.split('|'), id = f[0], cue = f[1], gist = f[2], say = f[3], mk = f.slice(4).join('|');
    if (id !== pk.id + String(i + 1).padStart(2, '0')) err(id, 'expected id ' + pk.id + String(i + 1).padStart(2, '0'));
    if (!cue || !gist || !mk) return err(id, 'empty field');
    if ((mk.match(/[{\[]/g) || []).length !== (mk.match(/[}\]]/g) || []).length) return err(id, 'unbalanced braces');
    const p = M.wfw.enPassage(id, mk, {}), n = p.nWords, C = cw(p.text), s = syl(p.text), nat = p.swaps.filter((x) => (x.nat || []).slice(1).some(Boolean)).length;
    if (n < 8 || n > 24) err(id, n + ' words (8 to 24)');
    if (p.chunks.length < 3) err(id, 'needs at least 3 phrase groups');
    p.chunkWords.forEach((c) => { const k = c[1] - c[0]; if (k > 6) err(id, 'a phrase group of ' + k + ' words'); });
    if (p.swaps.length < 3) warn(id, 'only ' + p.swaps.length + ' marked paraphrases (3 or more)');
    if (nat < 2) warn(id, 'only ' + nat + ' natural paraphrases marked ^ (2 or more)');
    if (/[^\x20-\x7e\u2019\u2018\u201c\u201d\u2014\u00e9\u00e8\u00f6\u00fc\u00e4\u010d\u00e7]/.test(p.text)) err(id, 'unusual character in ' + p.text);
    if (/[%$€£+=*/<>&@#^_]/.test(p.text)) err(id, 'symbol in the text: write it as words');
    (p.text.match(/\d+/g) || []).forEach((d) => { if (+d <= 12) warn(id, 'write ' + d + ' as a word'); });
    if (/\d/.test(p.text) && !say) warn(id, 'digits without a spoken form');
    if (cue.split(/\s+/).length > 5) warn(id, 'cue over 5 words');
    const cc = cw(cue); let share = 0; for (const x of cc) if (C.has(x)) share++;
    if (share > 1) warn(id, 'cue shares ' + share + ' content words with the line');
    if (gist.split(/\s+/).length > 18) warn(id, 'meaning over 18 words');
    if (jac(cw(gist), C) > 0.34) warn(id, 'the meaning repeats the line');
    const op = M.wfwScore.enNorm(p.text).slice(0, 2).join(' ');
    if (opens[op]) err(id, 'opens like ' + opens[op] + ' ("' + op + '")'); opens[op] = id;
    rows.forEach((q) => { const j = jac(C, q.C); if (j > 0.25) err(id, 'shares content words with ' + q.id + ' (' + j.toFixed(2) + ')'); });
    old.forEach((q) => { if (jac(C, cw(q.text)) > 0.4) warn(id, 'close to the present line ' + q.local); });
    rows.push({ id, C, n, s, cue, p, sets: ((M.wfw.spotSets(p) || {}).length) || 0 }); all.push({ id, C, pk: pk.id });
  });
  rows.forEach((r) => { const c = r.cue.toLowerCase(); if (allCues[c]) err(r.id, 'cue already used by ' + allCues[c] + ': ' + r.cue); allCues[c] = r.id; });
  const mean = (k) => (rows.reduce((t, r) => t + r[k], 0) / Math.max(1, rows.length)).toFixed(1);
  console.log(pk.id + ' (' + pk.name + '): ' + rows.length + ' lines, words ' + mean('n') + ' (' + Math.min(...rows.map((r) => r.n)) + ' to ' + Math.max(...rows.map((r) => r.n)) + '), syllables about ' + mean('s'));
  if (table) rows.forEach((r) => console.log('  ' + r.id + '  ' + String(r.n).padStart(2) + ' words ' + String(r.s).padStart(2) + ' syll  ' + r.p.text));
}
for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (all[i].pk !== all[j].pk && jac(all[i].C, all[j].C) > 0.34) warn(all[i].id, 'shares content words with ' + all[j].id);
// Japanese rows: 'id|cue|gist|level|text' with readings in brackets after each kanji group and ' / ' between phrase
// groups: '駅[えき]の / 三番線[さんばんせん]に / 急行[きゅうこう]が / 参[まい]ります。'
function jaPack(pk) {
  const seen = {};
  pk.lines.forEach((row, i) => {
    const f = row.split('|'), id = f[0], tx = f.slice(4).join('|');
    if (id !== pk.id + String(i + 1).padStart(2, '0')) err(id, 'expected id ' + pk.id + String(i + 1).padStart(2, '0'));
    if (!f[1] || !f[2] || !f[3] || !tx) return err(id, 'empty field');
    const plain = tx.replace(/\[[^\]]*\]/g, '').replace(/ \/ /g, ''), kana = tx.replace(/[\u4e00-\u9fff\u3005\u30f6\u3007]+\[([^\]]*)\]/g, '$1').replace(/ \/ /g, '').replace(/[、。「」・！？\s]/g, '');
    if (/[\u4e00-\u9fff]/.test(kana)) err(id, 'kanji without a reading: ' + kana);
    if (/[0-9A-Za-z]/.test(plain)) err(id, 'digits or Latin letters: write them in Japanese with a reading');
    const m = Array.from(kana).filter((c) => !/[ゃゅょぁぃぅぇぉャュョァィゥェォ]/.test(c)).length;
    if (m < 14 || m > 48) err(id, m + ' morae (14 to 48)');
    if (tx.split(' / ').length < 3) err(id, 'needs at least 3 phrase groups');
    if (seen[kana.slice(0, 4)]) err(id, 'opens like ' + seen[kana.slice(0, 4)]); seen[kana.slice(0, 4)] = id;
    if (table) console.log('  ' + id + '  ' + m + ' morae  ' + plain);
  });
  console.log(pk.id + ' (' + pk.name + '): ' + pk.lines.length + ' lines (Japanese)');
}
console.log(packs.length + ' packs, ' + bad + ' errors');
process.exit(bad ? 1 : 0);
