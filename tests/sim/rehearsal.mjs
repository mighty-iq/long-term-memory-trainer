#!/usr/bin/env node
// Word for word's rehearsal (v2.1) against simulated players: does the machine keep the bounds of docs/dev/PLAN-v2.1.md
// section 11.1? A sanity check of the engine, not evidence about people: the players follow the plain assumptions written at
// the top of tests/sim/rehearsal-player.js, and the comparison with v2.0's round says what those assumptions make of both.
// Players: ability 5 to 22 (the size told back right four times in five after a minute), length slope .2 to .4 logits a
// word, gap slope 0 to .5 a doubling, line-to-line scatter .7 to 1.3, first letters or full typing, daily or irregular days.
// v2.0's engine is taken from git (d9d23a1); without git that part is left out.
// Usage: node tests/sim/rehearsal.mjs [--players 12 (per type)] [--days 42] [--minutes 8] [--except size]
// Exit 1 when a bound is missed (--except <bound,…> leaves some out of the exit code; the table still shows them).
// Numbers go to out/rehearsal.json.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const NP = +arg('players', 12), DAYS = +arg('days', 42), BUDGET = +arg('minutes', 8), EXCEPT = String(arg('except', '')).split(',');
const MIN = 60000, DAY = 86400000, T0 = Date.UTC(2027, 0, 4, 9);
function world(files, read) { const ctx = vm.createContext({ console }); ctx.globalThis = ctx; for (const f of files) vm.runInContext(read(f), ctx, { filename: f }); Object.defineProperty(ctx.M, '_ctx', { value: ctx, enumerable: false }); return ctx.M; }
const disk = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const list = () => { const ctx = vm.createContext({}); ctx.globalThis = ctx; vm.runInContext(disk('tests/sim/rehearsal-player.js'), ctx); return Array.from(ctx.M.wfwPlayer.FILES); };
const packs = JSON.parse(disk('src/manifest.d/packs21.json')).content;
const M = world(['tests/sim/rehearsal-player.js'].concat(list(), packs), disk), W = M.wfw, C = M.content, P = (id) => W.passage(C, id);
C.wfwKnocks = C.wfwKnocks || Array.from({ length: 24 }, (_, i) => 'Ken|Question ' + i + '?|yes|no|maybe');

// ---------- players ----------
const TYPES = [
  { name: 'first letters, daily', way: 'letters', A: [9, 16] }, { name: 'typing in full, daily', way: 'type', A: [9, 16] },
  { name: 'short lines (5 to 8)', way: 'letters', A: [5, 8] }, { name: 'long lines (17 to 22)', way: 'type', A: [17, 22] },
  { name: 'slow fingers', way: 'type', A: [8, 15], speed: 1.5 }, { name: 'fast fingers', way: 'letters', A: [8, 18], speed: 0.65 },
  { name: 'first letters, irregular', way: 'letters', A: [9, 16], off: 0.4 }, { name: 'typing, irregular', way: 'type', A: [9, 16], off: 0.4 }];
const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN), q = (l, p) => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '–'), f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : '–'), pc = (x) => (Number.isFinite(x) ? Math.round(100 * x) + ' %' : '–');
const traits = (t, i) => { const r = M.rng.make('traits/' + t.name + '/' + i), u = (a, b) => a + (b - a) * r.next(); return { seed: t.name + i, id: 'u' + t.name.length + i, way: t.way, speed: t.speed || 1, A: u(t.A[0], t.A[1]), b: u(0.2, 0.4), gap: u(0, 0.5), s: u(0.7, 1.3) }; };
const TELL = { minute: 1, held: 1, last: 1, again: 1, over: 1, three: 1, week: 1, cold: 1, far: 1, open: 1, held7: 1, twin7: 1 };
const EVENT = (t) => t.step === 'look' || t.fmt === 'wfw' || t.step === 'knock' || t.step === 'spot' || t.step === 'hear';

// his line as the engine measures it: every first recall that counts, with the size it led to
let fed = null; const feed = M.wfwSize.feed;
M.wfwSize.feed = (st, key, row) => { const r = feed(st, key, row); if (fed && !/heard/.test(key)) fed.push({ size: row[1], ok: row[2], L: r.L, sd: r.sd }); return r; };

function run(t, i) {
  const o = traits(t, i), p = M.wfwPlayer.make(o), days = M.rng.make('days/' + o.seed), r = { o, fed: [], rounds: [], back: 0, alike: 0, knocks: 0, first: [], last: [], lastFull: [], secs: {}, late: [], owed: 0, firsts: 0, riskLeft: 0, risk: 0, week1: null, cold1: null, wk: {}, ok: {}, sec: {}, secWk: {} };
  fed = r.fed;
  for (let d = 0; d < DAYS; d++) {
    if (t.off && d && days.next() < t.off) continue;
    const now = T0 + d * DAY + (d * 37 % 90) * MIN, st = p.st;
    const due = W.records(st).filter((x) => x.r.st !== undefined && W.dueNow(x.r, now, 0)).map((x) => ({ id: x.id, q: (now - x.r.lastExp) / Math.max(DAY, x.r.due - x.r.lastExp) }));
    const tr = p.round(now, { budget: BUDGET * MIN }), ev = tr.filter(EVENT), looks = tr.filter((x) => x.step === 'look');
    r.rounds.push({ d, ms: tr.ms, end: tr.length ? tr[tr.length - 1]._t0 : 0, news: looks.length, wait: tr.seg._s.waitMs, cut: !!tr.cut });
    ev.forEach((x, k) => { if (k && x.pid && TELL[x.step] && ev[k - 1].pid === x.pid) r.back++; });
    for (let a = 0; a < looks.length; a++) for (let b = a + 1; b < looks.length; b++) if (M.wfwPacks.alike(P(looks[a].pid), P(looks[b].pid))) r.alike++;
    r.knocks = Math.max(r.knocks, tr.filter((x) => x.step === 'knock').length); r.nKnock = (r.nKnock || 0) + tr.filter((x) => x.step === 'knock').length;
    const f = {};
    tr.forEach((x) => {
      const rec = x.pid && st.items[x.key]; (r.secs[x.step] = r.secs[x.step] || []).push(x._d / 1000); if (x.pid) r.sec[x.pid] = (r.sec[x.pid] || 0) + x._d / 1000;
      if (x.step === 'minute' || x.step === 'held') { r.first.push(x.gap); f[x.pid] = x._t0 + x._d; }
      if (x.step === 'last' && rec.cr === 'm' && f[x.pid] && d) { const g = (x._t0 - f[x.pid]) / MIN; r.last.push(g); if (tr.ms >= (BUDGET - 1) * MIN) r.lastFull.push(g); }
      if (x.step === 'week' && x.gap >= 6.7 * 86400) { if (r.week1 == null) r.week1 = d; if (!(x.pid in r.wk)) { r.wk[x.pid] = x.out.first.exact; r.ok[x.pid] = x.out.right ? 1 : 0; r.secWk[x.pid] = r.sec[x.pid]; } }
      if (x._ret && x._ret.event && x._ret.event.kind === 'known' && r.cold1 == null) r.cold1 = d;
    });
    if (d) looks.forEach((x) => { const rec = st.items[x.key]; if (rec.cr === 'l') return; r.firsts++; if (!tr.some((y) => y.pid === x.pid && TELL[y.step])) r.owed++; });
    if (!t.off) due.forEach((x) => { r.late.push([x.q, d]); if (x.q >= 1.9) { r.risk++; if (!tr.some((y) => y.pid === x.id && TELL[y.step])) r.riskLeft++; } });
  }
  r.minutes = r.rounds.reduce((a, x) => a + x.ms, 0) / MIN; r.records = W.records(p.st); r.ids = r.records.map((x) => x.id); fed = null; r.p = p;
  return r;
}

// ---------- v2.0's round, from git ----------
let OM = null;
try {
  const old = (f) => execFileSync('git', ['show', 'd9d23a1:' + f], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
  OM = world(list().filter((f) => !/wfw-(spell|packs|station|size|plateau|set|pick|round)|track|teach/.test(f)), old);
} catch (e) { OM = null; }
function runOld(t, i) {
  const p = M.wfwPlayer.make(traits(t, i)), st = { items: {}, log: [], sessions: [], profile: { id: p.pl.id, settings: {} }, game: {} }, days = M.rng.make('days/' + p.pl.seed), r = { wk: {}, ok: {}, sec: {}, secWk: {}, minutes: 0, cold1: null, lines: new Set() };
  for (let d = 0; d < DAYS; d++) {
    if (t.off && d && days.next() < t.off) continue;
    const now = T0 + d * DAY + (d * 37 % 90) * MIN, seg = OM.wfwSeg.createSegment({ state: st, content: OM.content, rng: OM.rng.make('o' + now), now, tz: 0, wfwPart: 'passages' }, (BUDGET - 1) * MIN); let ms = 0;
    for (let k = 0; k < 60 && ms < (BUDGET + 1) * MIN; k++) {
      const x = seg.next(now + ms, ms); if (!x) break;
      x.id = 'o' + now + '-' + k; let s = 0; const q0 = x.pid ? P(x.pid) : null;
      if (x.ex === 'wfw' && q0) {
        const last = st.items[x.key] ? st.items[x.key].lastExp : null, gap = last == null ? 0 : now + ms - last;
        if (x.exp > 0) s += p.act({ step: 'look', pid: x.pid, looks: 1, by: 'read' }, now + ms) * (x.exp > 1 ? 1.6 : 1);
        const y = { ex: 'wfw', fmt: 'wfw', step: x.step, pid: x.pid, ask: x.force || 'own', ease: 0.8 * (4 - x.cue) }; s += p.act(y, now + ms + s * 1000);
        const f = y.out.first; x.out = { mode: y.out.mode, cue: x.cue, first: { share: f.share, exact: f.exact, total: f.total, extra: 0 }, hints: 0, sugg: false, exposed: false, ctx: (x.frame && x.frame.listener) || '' };
        r.lines.add(x.pid); if (x.step === 'cold' && gap >= 6.7 * DAY && !(x.pid in r.wk)) { r.wk[x.pid] = f.exact; r.ok[x.pid] = y.out.right ? 1 : 0; r.secWk[x.pid] = (r.sec[x.pid] || 0) + s; }
      } else if (x.ex === 'wfw-spot') { s = p.act({ ex: 'wfw-spot', step: 'spot', pid: x.pid }, now + ms); } else { s = 10; x.out = {}; }
      if (x.pid) r.sec[x.pid] = (r.sec[x.pid] || 0) + s;
      ms += s * 1000 + 700; const e = seg.record({ id: x.id, at: now + ms, correct: true }); if (e && e.event && e.event.kind === 'known' && r.cold1 == null) r.cold1 = d;
    }
    r.minutes += ms / MIN;
  }
  r.p = p; r.ids = Array.from(r.lines);
  return r;
}

// ---------- run ----------
const T = TYPES.map((t) => ({ t, r: Array.from({ length: NP }, (_, i) => run(t, i)), old: OM && !t.off ? Array.from({ length: NP }, (_, i) => runOld(t, i)) : [] })), all = T.flatMap((x) => x.r), daily = T.filter((x) => !x.t.off).flatMap((x) => x.r);
const words = (L) => M.wfwSize.toWords(L, 'en'), after = (r, n) => r.fed[Math.min(r.fed.length, n) - 1], near = (rs, n, k) => { const l = rs.filter((r) => r.fed.length >= n); return { n: l.length, share: mean(l.map((r) => (Math.abs((k ? words(after(r, n).L) - words(r.o.A) : after(r, n).L - r.o.A)) <= 2 ? 1 : 0))), err: mean(l.map((r) => Math.abs(after(r, n).L - r.o.A))) }; };
const right = (rs) => { const l = rs.flatMap((r) => r.fed.slice(10)); return { n: l.length, share: mean(l.map((x) => x.ok)) }; };
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0), perMin = (r) => sum(r.wk) / r.minutes, own = (r) => (sum(r.secWk) ? (60 * sum(r.wk)) / sum(r.secWk) : NaN), okAt = (r) => mean(Object.values(r.ok));
const kept = (r, d) => r.ids.reduce((a, id) => a + r.p.chance(id, T0 + (DAYS + d) * DAY) * ((P(id) || {}).nWords || 0), 0) / r.minutes; // words of lines that would come back right d days after the last day, a minute
console.log('Word for word, simulated players: ' + NP + ' of each of ' + TYPES.length + ' types, ' + DAYS + ' days, rounds of ' + BUDGET + ' minutes. A check of the machine, not evidence about people.\n');
const rows = [['type', 'right at his size', 'size error', 'within 2 words after 10 / 20 / 30', 'round s', 'new a round, first 2 weeks / later', 'new a week', 'first recall s (10–90 %)', 'last call ≥ 4 min, all / full rounds', 'waiting s', 'week check from day', 'known cold from day', 'knocks a round']];
for (const x of T) {
  const rs = x.r, R = rs.flatMap((r) => r.rounds.filter((y) => y.d)), last = rs.flatMap((r) => r.last), full = rs.flatMap((r) => r.lastFull), first = rs.flatMap((r) => r.first), n = right(rs);
  rows.push([x.t.name, pc(n.share), f1(near(rs, 10).err) + ' → ' + f1(near(rs, 30).err), [10, 20, 30].map((k) => pc(near(rs, k, true).share)).join(' / '), String(Math.round(mean(R.map((y) => y.ms)) / 1000)), f1(mean(R.filter((y) => y.d < 14).map((y) => y.news))) + ' / ' + f1(mean(R.filter((y) => y.d >= 14).map((y) => y.news))), f1(mean(rs.map((r) => (7 * r.records.length) / DAYS))), q(first, 0.1) + '–' + q(first, 0.9),
    pc(mean(last.map((g) => (g >= 4 ? 1 : 0)))) + ' / ' + pc(mean(full.map((g) => (g >= 4 ? 1 : 0)))), String(Math.round(mean(R.map((y) => y.wait)) / 1000)), f1(mean(rs.map((r) => r.week1).filter((y) => y != null))), f1(mean(rs.map((r) => r.cold1).filter((y) => y != null))), f2(mean(rs.map((r) => (r.nKnock || 0) / r.rounds.length)))]);
}
const wide = rows[0].map((_, k) => Math.max(...rows.map((r) => r[k].length))); rows[0].forEach((h, k) => console.log('  ' + String.fromCharCode(97 + k) + ' ' + h)); console.log('  ' + rows[0].map((_, k) => String.fromCharCode(97 + k).padEnd(wide[k] > 24 && k ? 24 : k ? Math.max(...rows.slice(1).map((r) => r[k].length)) : wide[k])).join('  '));
rows.slice(1).forEach((r) => console.log('  ' + r.map((c, k) => c.padEnd(k ? Math.max(...rows.slice(1).map((y) => y[k].length)) : wide[0])).join('  ')));
console.log('\nSeconds an event: ' + ['cards', 'look', 'minute', 'last', 'again', 'over', 'three', 'week', 'cold', 'far', 'open', 'spot', 'knock', 'pocket'].map((s) => { const l = all.flatMap((r) => r.secs[s] || []); return l.length ? s + ' ' + Math.round(mean(l)) : null; }).filter(Boolean).join(' · '));

// ---------- the bounds of PLAN-v2.1 §11.1 ----------
const bounds = [], B = (id, text, ok, value) => bounds.push({ id, text, ok: !!ok, value });
const byType = T.map((x) => right(x.r)), rOk = right(all);
B('right', 'after ten lines 72 to 88 % of the lines at his size are right', rOk.share >= 0.72 && rOk.share <= 0.88, pc(rOk.share) + ' of ' + rOk.n + '; types ' + byType.map((x) => pc(x.share)).join(', '));
B('size', 'after ten lines his line is within 2 words of the truth for 80 % of players', near(all, 10, true).share >= 0.8, [10, 15, 20, 30].map((k) => pc(near(all, k, true).share) + ' after ' + k).join(', ') + ' (words as shown; in size units ' + [10, 20, 30].map((k) => pc(near(all, k).share)).join(' / ') + ')');
B('other', 'no line is asked back without another event in between', all.every((r) => !r.back), all.reduce((a, r) => a + r.back, 0) + ' in ' + all.reduce((a, r) => a + r.rounds.length, 0) + ' rounds');
const R8 = daily.flatMap((r) => r.rounds.filter((y) => y.d)), early = R8.filter((y) => y.d < 14);
B('new', 'two new lines in a round (mean of daily players over all days, 1.75 at least)', mean(R8.map((y) => y.news)) >= 1.75, f2(mean(early.map((y) => y.news))) + ' in the first two weeks, ' + f2(mean(R8.filter((y) => y.d >= 14).map((y) => y.news))) + ' later; two or more in ' + pc(mean(R8.map((y) => (y.news >= 2 ? 1 : 0)))) + ' of rounds');
B('first', 'every new line that owes a first recall gets it in its round', all.reduce((a, r) => a + r.owed, 0) <= 0.01 * all.reduce((a, r) => a + r.firsts, 0), all.reduce((a, r) => a + r.owed, 0) + ' missing of ' + all.reduce((a, r) => a + r.firsts, 0));
const full = daily.flatMap((r) => r.lastFull), lastAll = daily.flatMap((r) => r.last);
B('last', 'lines of the first course: the last call 4 min or more after the first recall in 80 % (rounds that fill their time)', mean(full.map((g) => (g >= 4 ? 1 : 0))) >= 0.8, pc(mean(full.map((g) => (g >= 4 ? 1 : 0)))) + ' of ' + full.length + '; over all rounds ' + pc(mean(lastAll.map((g) => (g >= 4 ? 1 : 0)))));
B('knocks', 'at most two knocks a round', all.every((r) => r.knocks <= 2), 'most ' + Math.max(...all.map((r) => r.knocks)));
const risk = daily.reduce((a, r) => a + r.risk, 0), left = daily.reduce((a, r) => a + r.riskLeft, 0), late = daily.flatMap((r) => r.late);
B('risk', 'a line that has waited twice its station is asked in the next round (98 %)', !risk || left / risk <= 0.02, left + ' of ' + risk + ' left for another day');
B('wait', 'older lines never wait more than twice their station for a player who comes daily', late.every((x) => x[0] <= 2.1), 'longest ' + f2(Math.max(...late.map((x) => x[0]))) + ' times its gap; over 2.1: ' + late.filter((x) => x[0] > 2.1).length + ' of ' + late.length);
B('alike', 'no two lines out are alike', all.every((r) => !r.alike), String(all.reduce((a, r) => a + r.alike, 0)));
B('length', 'no step starts more than a minute after the round’s time is over', all.every((r) => r.rounds.every((y) => !y.d || y.end <= (BUDGET + 1) * MIN + 1000)), 'latest start ' + Math.round(Math.max(...all.flatMap((r) => r.rounds.filter((y) => y.d).map((y) => y.end))) / 1000) + ' s, longest round ' + Math.round(Math.max(...all.flatMap((r) => r.rounds.filter((y) => y.d).map((y) => y.ms))) / 1000) + ' s, half of them ' + Math.round(q(all.flatMap((r) => r.rounds.filter((y) => y.d).map((y) => y.ms)), 0.5) / 1000) + ' s or longer');
// two tabs that play at the same moment, and two devices that went their own way for twelve days (src/core/store-schema.js,
// store-join.js; the import as a whole is tests/sim/import.mjs)
{
  const copy = (x) => JSON.parse(JSON.stringify(x)), miss = []; let n = 0;
  for (const f of ['src/core/store-schema.js', 'src/core/store-join.js']) vm.runInContext(disk(f), M._ctx, { filename: f });
  const SC = M.storeSchema, full = (st) => Object.assign({ schema: SC.SCHEMA || 2, created: T0, updated: Math.max(T0, ...Object.values(st.items).map((r) => r.upd)), flags: {}, runs: {}, probes: {} }, copy(st));
  const check = (m, x, y, how) => {
    n++; for (const k in Object.assign({}, x.items, y.items)) { const r = m.items[k], u = x.items[k], v = y.items[k]; if (!r) miss.push(how + ': ' + k + ' is gone'); else { if (((u && u.known) || (v && v.known)) && !r.known) miss.push(how + ': ' + k + ' is no longer known'); if (how === 'devices' && Math.max((u && u.best) || 0, (v && v.best) || 0) > (r.best || 0)) miss.push(how + ': ' + k + ' lost its best'); } }
    const ids = new Set(m.log.map((e) => e.id)); for (const e of x.log.concat(y.log)) if (!ids.has(e.id)) miss.push(how + ': an answer is gone');
    const w = m.profile.wfw, wx = x.profile.wfw, wy = y.profile.wfw; if (w.reh < Math.max(wx.reh, wy.reh)) miss.push(how + ': rehearsals');
    if (how === 'devices') for (const k in Object.assign({}, wx.size, wy.size)) { const at = new Set((w.size[k] ? w.size[k].h : []).map((h) => h[0])), un = Array.from(new Set(((wx.size[k] || { h: [] }).h).concat((wy.size[k] || { h: [] }).h).map((h) => h[0]))).sort((g, h) => h - g).slice(0, 40); if (un.some((h) => !at.has(h))) miss.push(how + ': first recalls of ' + k); }
  };
  for (let i = 0; i < 6; i++) {
    const t = TYPES[i % 4], p = M.wfwPlayer.make(traits(t, 90 + i)); for (let d = 0; d < 12; d++) p.round(T0 + d * DAY);
    const two = (k) => M.wfwPlayer.make(Object.assign(traits(t, 190 + 10 * i + k), { id: p.pl.id, state: copy(p.st) })), a = two(0), b = two(1), c = two(2), e = two(3);
    a.round(T0 + 12 * DAY); b.round(T0 + 12 * DAY + 60000); for (const [x, y] of [[full(a.st), full(b.st)], [full(b.st), full(a.st)]]) check(SC.merge(x, y), x, y, 'tabs');
    for (let d = 12; d < 24; d++) { if (d % 3) c.round(T0 + d * DAY); if (d % 2) e.round(T0 + d * DAY + 5 * 3600000); } for (const [x, y] of [[full(c.st), full(e.st)], [full(e.st), full(c.st)]]) check(SC.mergeOrigins(x, y), x, y, 'devices');
  }
  B('merge', 'two tabs and two devices merge without loss', !miss.length, miss.length ? miss.slice(0, 4).join('; ') + ' (' + miss.length + ')' : n + ' merges, every line, answer, known line, best distance and first recall kept');
}
console.log('\nBounds (PLAN-v2.1 §11.1)'); bounds.forEach((b) => console.log('  ' + (b.ok ? 'met   ' : 'MISSED') + ' ' + b.text + ': ' + b.value));

// ---------- the new round and v2.0's ----------
if (OM) {
  const cols = [['type', (t) => t.t.name], ['exact words at the first check after a week, a minute of all practice', (t, l) => f2(mean(l.map(perMin)))], ['the same, a minute on those lines alone', (t, l) => f2(mean(l.map(own).filter(Number.isFinite)))], ['those lines right at that check', (t, l) => pc(mean(l.map(okAt).filter(Number.isFinite)))], ['words that would come back in right lines four weeks after the last day, a minute', (t, l) => f2(mean(l.map((r) => kept(r, 28))))], ['minutes in all', (t, l) => String(Math.round(mean(l.map((r) => r.minutes))))], ['lines met', (t, l) => f1(mean(l.map((r) => r.ids.length)))], ['first known cold on day', (t, l) => f1(mean(l.map((r) => r.cold1).filter((y) => y != null)))]];
  console.log('\nThe new round beside v2.0’s (each cell: v2.1 | v2.0; what the assumptions make of both, no finding about people)'); cols.slice(1).forEach((c, k) => console.log('  ' + String.fromCharCode(97 + k) + ' ' + c[0]));
  for (const x of T.filter((y) => y.old.length)) console.log('  ' + x.t.name.padEnd(26) + cols.slice(1).map((c, k) => String.fromCharCode(97 + k) + ' ' + (c[1](x, x.r) + ' | ' + c[1](x, x.old)).padEnd(15)).join(''));
} else console.log('\nv2.0 is not in this copy’s git history: no comparison.');
fs.mkdirSync(path.join(root, 'out'), { recursive: true });
fs.writeFileSync(path.join(root, 'out/rehearsal.json'), JSON.stringify({ players: NP, days: DAYS, minutes: BUDGET, table: rows, bounds }, null, 1));
const bad = bounds.filter((b) => !b.ok && EXCEPT.indexOf(b.id) < 0);
if (bad.length) { console.log('\n' + bad.length + ' bound' + (bad.length > 1 ? 's' : '') + ' missed: ' + bad.map((b) => b.id).join(', ')); process.exit(1); }
console.log('\nAll bounds met' + (EXCEPT[0] ? ' (left out: ' + EXCEPT.join(', ') + ')' : '') + '.');
