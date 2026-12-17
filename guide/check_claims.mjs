#!/usr/bin/env node
// Checks every number in the guide against the code and content, and writes docs/dev/GUIDE-CHECK.md (--md).
// Each claim: [section, phrase that must occur in the guide's text, JS expression evaluated against the loaded engines
// and content (M), expected value, [file, search string] used to find the backing line, optional note: what may still
// change it]. Expressions can also read constants from files the Node context does not load (the shell, the UI, the
// exercises, the audio pipeline) with grab(file, /regex/, group), src(file), castTsv() and echoes().
// Evidence rows locate study numbers in the research notes; pending rows name claims whose source is not committed yet.
// Run: node guide/check_claims.mjs [--md] [--audit]
import fs from 'node:fs'; import vm from 'node:vm';
const ROOT = new URL('..', import.meta.url).pathname;
const rd = (f) => fs.readFileSync(ROOT + f, 'utf8');
const man = JSON.parse(rd('src/manifest.json'));
const ctx = { console, Intl, TextEncoder, TextDecoder, setTimeout, structuredClone }; ctx.globalThis = ctx; vm.createContext(ctx);
const files = [];
for (const k of Object.keys(man)) if (Array.isArray(man[k])) files.push(...man[k]);
for (const fr of fs.existsSync(ROOT + 'src/manifest.d') ? fs.readdirSync(ROOT + 'src/manifest.d') : []) { const j = JSON.parse(rd('src/manifest.d/' + fr)); for (const k of Object.keys(j)) if (Array.isArray(j[k])) files.push(...j[k]); }
for (const f of files) { if (!/\.js$/.test(f) || /^(src\/)?(ui|app|ex|styles|vendor)\//.test(f)) continue; vm.runInContext(rd(f.startsWith('src/') ? f : 'src/' + f), ctx, { filename: f }); }
ctx.GUIDEHTML = rd('guide/parts/04a-exercises.html') + rd('guide/parts/04b-exercises.html');
const ev = (e) => vm.runInContext('(' + e + ')', ctx);
// helpers for constants outside the engines: the shell, UI and exercise files, the audio pipeline, content data files
ctx.src = (f) => rd(f);
vm.runInContext('globalThis.grab = (f, re, g) => { const m = src(f).match(re); return m ? m[g == null ? 1 : g] : null; };', ctx);
ctx.binom = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
// tools/content/data/cast.tsv: speakers (narration and the story characters) and the sentence voices
ctx.castTsv = () => { const out = { speakers: {}, sentences: [] };
  for (const l of rd('tools/content/data/cast.tsv').split('\n')) { const [k, v] = l.split('\t'); if (!k || !v) continue; if (k === 'sentences') out.sentences = v.trim().split(','); else out.speakers[k] = v.trim(); }
  return out; };
// the echo stories as data (tools/content/data/stories/e*.txt, stories.py format): stories, lines, details, series
ctx.echoes = () => { const dir = 'tools/content/data/stories/', out = { stories: 0, lines: 0, details: 0, minLines: 99, maxLines: 0, series: [] }, ser = new Set();
  for (const f of fs.readdirSync(ROOT + dir).filter((x) => /^e\d+\.txt$/.test(x)).sort()) { let cur = null;
    const close = () => { if (cur != null) { out.minLines = Math.min(out.minLines, cur); out.maxLines = Math.max(out.maxLines, cur); } };
    for (const l of rd(dir + f).split('\n')) {
      if (l.startsWith('== ')) { close(); cur = 0; out.stories++; const m = /^== (\d\d)-/.exec(l); if (m) ser.add(+m[1]); }
      else if (l.startsWith('L ')) { cur++; out.lines++; } else if (l.startsWith('D ')) out.details++; }
    close(); }
  out.series = [...ser].sort((a, b) => a - b); return out; };
const gtxt = rd('guide/guide.html').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<\/?(b|i|a|span|code|sup|em)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');
const lineOf = (f, s) => { if (!f) return ''; const L = rd(f).split('\n'); const i = L.findIndex((l) => l.includes(s)); return i < 0 ? `${f} (NOT FOUND: ${s})` : `${f}:${i + 1}`; };
// helper expressions
const C = 'M.content';
fs.mkdirSync(ROOT + 'tmp', { recursive: true });
const claims = [
 // 1 organic
 ['1.1', 'at least 7 days', 'M.organic.defaults.gapDays', 7, ['src/engine/organic.js', 'gapDays: 7']],
 ['1.1', 'at least 3 different contexts', 'M.organic.defaults.contexts', 3, ['src/engine/organic.js', 'contexts: 3']],
 ['1.1', 'last 3 successes needed no hint', 'M.organic.defaults.hintFree', 3, ['src/engine/organic.js', 'hintFree: 3']],
 ['1.1', '1.5 times your own running median', 'M.organic.defaults.rtFactor', 1.5, ['src/engine/organic.js', 'rtFactor: 1.5']],
 ['1.1', 'Until you have 20 organic items', 'M.organic.defaults.minForMedian', 20, ['src/engine/organic.js', 'minForMedian: 20']],
 ['1.1', '2.5 seconds for tap answers', 'M.organic.defaults.rtDefault.tap', 2500, ['src/engine/organic.js', 'rtDefault']],
 ['1.1', '4 seconds to the first input', 'M.organic.defaults.rtDefault.recall', 4000, ['src/engine/organic.js', 'rtDefault']],
 // 2 start
 ['2.2', '60-second kana gate', '60000', 60000, ['src/ex/placement/gate.js', 'limitMs: 60000']],
 ['2.2', '12 hiragana sounds, then 6 katakana', '"12,6"', '12,6', ['src/ex/placement/gate.js', 'nH: 12, nK: 6']],
 ['2.2', 'Each item has four options', '4', 4, ['src/ex/placement/gate.js', 'nOpt: 4']],
 ['2.2', '5 to 7 blocks of 8 items', '[M.placement.params.minBlocks, M.placement.params.maxBlocks, M.placement.params.words + M.placement.params.pseudo].join()', '5,7,8', ['src/engine/placement.js', 'minBlocks: 5']],
 ['2.2', '6 are real words and 2 are made-up words', '[M.placement.params.words, M.placement.params.pseudo].join()', '6,2', ['src/engine/placement.js', 'words: 6, pseudo: 2']],
 ['2.2', 'more than a quarter of the made-up words', 'M.placement.params.faMax', 0.25, ['src/engine/placement.js', 'faMax: 0.25']],
 ['2.2', 'band of 250 words after a score of 0.8 or better and down after 0.4', '[M.placement.params.bandSize, M.placement.params.up, M.placement.params.down].join()', '250,0.8,0.4', ['src/engine/placement.js', 'bandSize: 250']],
 ['2.2', 'Readers who claim 100 words or more', '1', 1, ['src/ex/placement/placement.js', "['lt100', 'Under 100']"]],
 ['2.2', 'up to 10 meaning checks', 'M.placement.params.verify', 10, ['src/engine/placement.js', 'verify: 10']],
 ['2.2', '5 listen-and-fill-one-kana items', 'M.placement.params.listen', 5, ['src/engine/placement.js', 'listen: 5']],
 ['2.2', '6 kanji recognition items', 'M.placement.params.kanji', 6, ['src/engine/placement.js', 'kanji: 6']],
 ['2.2', 'First steps (learning to read hiragana), Street signs (reads hiragana, fewer than 100 words), Corner shop (about 100–500 words), Market day (about 500–1,000), Station hall (about 1,000–2,000) and Old town (2,000 or more)', 'M.placement.LEVELS.map((l) => l.name + "|" + l.min).join(";")', 'First steps|-1;Street signs|0;Corner shop|100;Market day|500;Station hall|1000;Old town|2000', ['src/engine/placement.js', "{ id: 'first-steps'"]],
 ['2.3', 'at most five kana in a set', 'M.teach.params.rowMax', 5, ['src/engine/teach.js', 'rowMax: 5']],
 ['2.3', 'at least half of the hiragana have held for a day', '[M.teach.params.hiraganaShare, M.teach.params.hiraganaS].join()', '0.5,1', ['src/engine/teach.js', 'hiraganaShare: 0.5']],
 ['2.3', '5 to 8 new items in a 15-minute session', 'M.intake.params.beginner.join("-")', '5-8', ['src/engine/intake.js', 'beginner: [5, 8]']],
 ['2.3', 'once you know 40 words, 8 to 12', '[M.intake.params.beginnerWords, M.intake.params.normal.join("-")].join()', '40,8-12', ['src/engine/intake.js', 'beginnerWords: 40']],
 ['2.3', 'fewer than 70% of the previous days', 'M.intake.params.low', 0.7, ['src/engine/intake.js', 'low: 0.70']],
 ['2.3', 'more than 85% do', 'M.intake.params.high', 0.85, ['src/engine/intake.js', 'high: 0.85']],
 ['2.3', 'within half of a session', 'M.intake.params.budgetShare', 0.5, ['src/engine/intake.js', 'budgetShare: 0.5']],
 ['2.3', 'from your second day of practice', '1', 1, ['src/engine/probes.js', 'today <= fd']],
 // 3 session
 ['3.1', '5, 10, 15 or 20 minutes', '[5, 10, 15, 20].join()', '5,10,15,20', ['src/app/settings.js', "{ v: 5, l: '5 min' }"]],
 ['3.1', 'An opener gets at most 15% of the session', 'M.plan.params.openerShare', 0.15, ['src/engine/plan.js', 'openerShare: 0.15']],
 ['3.1', 'The first 7% of the time', 'M.session.params.warmEnd', 0.07, ['src/engine/session.js', 'warmEnd: 0.07']],
 ['3.1', 'up to six items you are likely to get right', 'M.session.params.warmMax', 6, ['src/engine/session.js', 'warmMax: 6']],
 ['3.1', 'holds up to twelve likely-kept items', 'M.session.params.welcomeWarm', 12, ['src/engine/session.js', 'welcomeWarm: 12']],
 ['3.1', 'After a break of four days or more', 'M.plan.params.breakDays', 4, ['src/engine/plan.js', 'breakDays: 4']],
 ['3.1', 'From 88% of the session\'s time', 'M.session.params.closeStart', 0.88, ['src/engine/session.js', 'closeStart: 0.88']],
 ['3.1', 'an early check every four to eight items', '[M.session.params.checkMin, M.session.params.checkMin + M.session.params.checkSpread - 1].join("-")', '4-8', ['src/engine/session.js', 'checkMin: 4']],
 ['3.1', 'once you know 20 items', '[M.plan.params.moduleMinKnown, M.plan.params.moduleMinSessions].join()', '20,1', ['src/engine/plan.js', 'moduleMinKnown: 20']],
 ['3.1', '20% at 150 words or fewer', 'M.plan.params.moduleBase', 0.2, ['src/engine/plan.js', 'moduleBase: 0.20']],
 ['3.1', '50% at 1,000 words or more', 'Math.round((M.plan.params.moduleBase + M.plan.params.moduleGrow * Math.min(1, Math.max(0, (1000 - M.plan.params.moduleFrom) / M.plan.params.moduleSpan))) * 100)', 50, ['src/engine/plan.js', 'moduleGrow: 0.30']],
 ['3.1', 'about 6% of the time, and all closers together at most 20%', '[M.plan.params.closerShare, M.plan.params.closersMax].join()', '0.06,0.2', ['src/engine/plan.js', 'closerShare: 0.06']],
 ['3.2', 'Two story slots a session (at least 25% of the time) and half the new-word drills', '[M.plan.params.storiesSlots, M.plan.params.storiesShareMin, M.plan.params.storiesIntake].join()', '2,0.25,0.5', ['src/engine/plan.js', 'storiesIntake: 0.5']],
 ['3.2', 'Half the usual number of new words', 'M.plan.params.calmIntake', 0.5, ['src/engine/plan.js', 'calmIntake: 0.5']],
 ['3.2', 'about 6–17% of new words a month later, against about 39%', 'M.modes.info("stories").cost.indexOf("6–17%") >= 0 && M.modes.info("stories").cost.indexOf("39%") >= 0', true, ['src/engine/modes.js', 'about 6–17%']],
 ['3.2', 'about 300–500 known words', 'M.modes.info("stories").when.indexOf("300–500") >= 0', true, ['src/engine/modes.js', '300–500']],
 ['3.2', 'at 95% retention (92% while the date is more than 30 days away)', '[M.modes.params.examRetention, M.modes.params.examFarRetention, M.modes.params.examFarDays].join()', '0.95,0.92,30', ['src/engine/modes.js', 'examRetention: 0.95']],
 ['3.2', 'each item comes back after about a fifth of the days left', 'M.plan.params.examGapShare', 0.2, ['src/engine/plan.js', 'examGapShare: 0.2']],
 ['3.3', 'falls to about 88%', 'M.actr.params.pThresh', 0.88, ['src/engine/actr.js', 'pThresh: 0.88']],
 ['3.3', 'Light 80%, Default 85%, Thorough 90% and Exam 95%', 'M.modes.params.targets.join()', '0.8,0.85,0.9,0.95', ['src/app/modes.js', "names = { 0.8: 'Light'"]],
 ['3.3', 'projected over the next 30 days', 'M.modes.params.days', 30, ['src/engine/modes.js', 'days: 30']],
 ['3.3', 'after one day of stability, form after three', '[M.facets.params.listenOpensAtS, M.facets.params.readOpensAtS, M.facets.params.formOpensAtS].join()', '1,1,3', ['src/engine/facets.js', 'formOpensAtS: 3']],
 ['3.4', 'at most two per session', 'M.teach.params.maxPerSet', 2, ['src/engine/teach.js', 'maxPerSet: 2']],
 ['3.4', '60–80% switch trials', '[M.flow.params.switchLo, M.flow.params.switchHi].join()', '0.6,0.8', ['src/engine/flow.js', 'switchLo: 0.6']],
 // 4 exercises
 ['4.1', 'the next four uses a context it has not met', 'M.contexts.params.distinctFirst', 5, ['src/engine/contexts.js', 'distinctFirst: 5']],
 ['4.1', 'about one review in ten', 'M.contexts.params.neverSeenShare', 0.1, ['src/engine/contexts.js', 'neverSeenShare: 0.1']],
 ['4.1', 'a gothic or a mincho style', 'M.contexts.FONTS.join()', 'gothic,mincho', ['src/engine/contexts.js', "FONTS = ['gothic', 'mincho']"]],
 ['4.1', 'another voice setting (normal, slower, or, for the first 250 words, a second speaker)', 'M.contexts.VOICES.length + "," + M.contexts.VOICES.filter((v) => v.hi).length', '3,1', ['src/engine/contexts.js', 'VOICES = [']],
 ['4.1', 'between 65% and 80%', '[M.ladder.params.lo, M.ladder.params.hi].join()', '0.65,0.8', ['src/engine/ladder.js', 'hi: 0.8, lo: 0.65']],
 ['4.1', 'over a window of 10 answers', 'M.ladder.params.win', 10, ['src/engine/ladder.js', 'win: 10']],
 ['4.3', '105 hiragana units', `${C}.kana.filter((k) => k.script === "h").length`, 105, ['src/content/kana.js', '']],
 ['4.3', '128 katakana units', `${C}.kana.filter((k) => k.script === "k").length`, 128, ['src/content/kana.js', '']],
 ['4.4', '46 grammar points in five stages (8, 16, 10, 7 and 5 points)', `${C}.grammar.length + ":" + [1,2,3,4,5].map((s) => ${C}.grammar.filter((g) => g.stage === s).length).join()`, '46:8,16,10,7,5', ['src/content/grammar.js', '']],
 ['4.5', '20–30% of the recognition trials', '[M.twins.params.shareLo, M.twins.params.shareHi].join()', '0.2,0.3', ['src/engine/twins.js', 'shareLo: 0.20']],
 ['4.5', 'gap before the lure (2 to 12 trials)', '[M.twins.params.lagMin, M.twins.params.lagMax].join()', '2,12', ['src/engine/twins.js', 'lagMin: 2']],
 ['4.5', 'above 85% accuracy and down below 60%, over a window of 8', '[M.twins.params.hi, M.twins.params.lo, M.twins.params.win].join()', '0.85,0.6,8', ['src/engine/twins.js', 'win: 8, hi: 0.85, lo: 0.6']],
 ['4.6', 'runs of 6 to 10 recall trials (at most two runs a session, none in the first 8 trials)', '[M.stakes.params.runMin, M.stakes.params.runMax, M.stakes.params.runsPerSession, M.stakes.params.firstGap[0]].join()', '6,10,2,8', ['src/engine/stakes.js', 'runMin: 6']],
 ['4.6', 'Above that level the choices are 50%, 70%, 90% and 99%', 'M.stakes.CONF.map((c) => Math.round(c * 100)).join()', '50,70,90,99', ['src/engine/stakes.js', 'const CONF = [0.5, 0.7, 0.9, 0.99]']],
 ['4.6', '50% with two options, 33% with three, 25% with four, 17% with six, and 10% for a typed answer', '[2, 3, 4, 6].map((k) => M.stakes.levels(1 / k)[0] * 100).join() + "," + M.stakes.levels(0.1)[0] * 100', '50,33,25,17,10', ['src/engine/stakes.js', 'const levels']],
 ['10.1', 'about six minutes in all', 'Math.round((M.cup.params.twinsMs + M.cup.params.storyMs + M.cup.params.wordsMs) / 60000) === 6', true, ['src/engine/cup.js', 'twinsMs: 100000']],
 ['4.6', '1 − (confidence − correct)²', 'M.stakes.score(0.9, true) + "," + M.stakes.score(0.9, false)', '0.99,0.19', ['src/engine/stakes.js', 'const score']],
 ['4.7', 'about two minutes', 'M.flow.params.budgetMs', 120000, ['src/engine/flow.js', 'budgetMs: 120000']],
 ['4.7', 'at least three reviews and a stability of three days, four for words', '[M.flow.params.minReps, M.flow.params.secureS, M.flow.params.secureSword].join()', '3,3,4', ['src/engine/flow.js', 'secureS: 3']],
 ['4.7', 'Three untimed warm-up trials', 'M.flow.params.warm', 3, ['src/engine/flow.js', 'warm: 3']],
 ['4.7', 'starts at twice the median and stays between 1.15 and 2.5 times', '[M.flow.params.multStart, M.flow.params.multMin, M.flow.params.multMax].join()', '2,1.15,2.5', ['src/engine/flow.js', 'multStart: 2.0']],
 ['4.7', '85% or better over the last eight answers', '[M.flow.params.gate, M.flow.params.gateWin].join()', '0.85,8', ['src/engine/flow.js', 'gate: 0.85']],
 ['4.8', '70 pairs: 25 for long vowels, 20 for small っ, 17 for ん and 8 for pitch', `${C}.ear.length + ":" + ["long","sokuon","n","pitch"].map((t) => ${C}.ear.filter((e) => e.type === t).length).join()`, '70:25,20,17,8', ['src/content/ear.js', '']],
 ['4.8', 'A pitch pair is kept only if its two clips, in the voice you hear, rise and fall where their accents say', String.raw`/return ear_mod\.verify_pitch\(pairs, render/.test(src("tools/content/build.py")) + "," + /vid = "mei" if voices_mod\.option\(\) == "today" else "f01n"/.test(src("tools/content/build.py")) + "," + src("tools/content/data/voice_option.txt").trim()`, 'true,true,mixed', ['tools/content/ear.py', 'def verify_pitch']],
 ['4.8', '1.15 times for the fast one', 'M.ear.RATE ? M.ear.RATE.fast : 1.15', 1.15, ['src/engine/ear.js', 'fast: 1.15']],
 ['4.8', 'above 85% and down below 65%', '[M.ear.params.hi, M.ear.params.lo].join()', '0.85,0.65', ['src/engine/ear.js', 'hi: 0.85, lo: 0.65']],
 ['4.9', '62 main stories with 420 lines', `${C}.stories.filter((s) => !s.echo).length + "," + ${C}.stories.filter((s) => !s.echo).reduce((s, x) => s + x.lines.length, 0)`, '62,420', ['src/content/stories.js', '']],
 ['4.9', 'six bands that follow the six 250-word bands', `new Set(${C}.stories.map((s) => s.band)).size + "," + new Set(${C}.words.map((w) => w.band)).size`, '6,6', ['src/content/stories.js', '']],
 ['4.9', 'ten recurring characters', `${C}.people.length`, 10, ['src/content/world.js', '']],
 ['4.9', 'twelve town places', `${C}.places.length`, 12, ['src/content/world.js', '']],
 ['4.9', 'at least 98% of the words (95% to listen only), with at most three new target words', '[M.stories.params.coverRead, M.stories.params.coverListen, M.stories.params.maxTargets].join()', '0.98,0.95,3', ['src/engine/stories.js', 'coverRead: 0.98']],
 ['4.9', 'after 1, 3, 7, 14 and 30 days', 'M.stories.params.rereadGaps.join()', '1,3,7,14,30', ['src/engine/stories.js', 'rereadGaps']],
 ['4.9', 'two word questions and one detail question', '[M.stories.params.checkWords, M.stories.params.checkDetails].join()', '2,1', ['src/engine/stories.js', 'checkWords: 2']],
 ['4.9', 'Each main story carries one prediction prompt', `${C}.stories.filter((s) => !s.echo).every((s) => s.predict)`, true, ['src/content/stories.js', '']],
  ['2.2', "Machi's own 1,500-word list", `${C}.words.length`, 1500, ['src/content/words.js', '']],
 ['4.10', 'Four options', 'M.sparks.params.opts', 4, ['src/engine/sparks.js', 'opts: 4']],
 ['4.10', 'Every 21 days a burst opens three never-asked types ... A burst runs at least 2 days, up to 14, until it holds at least 30 first-ask trials', '[M.sparks.params.burstEvery, M.sparks.params.burstTypes, M.sparks.params.burstMinDays, M.sparks.params.burstMaxDays, M.sparks.params.burstMinTrials].join()', '21,3,2,14,30', ['src/engine/sparks.js', 'burstPer: 5']],
 ['4.10', 'one to three surprise questions', 'M.sparks.params.countW.length', 3, ['src/engine/sparks.js', 'countW']],
 ['4.11', 'first ten cue encounters', 'M.cues.params.pracN', 10, ['src/engine/cues.js', 'pracN: 10']],
 ['4.11', 'finished two sessions and know 20 items', '[M.cues.params.minSessions, M.cues.params.minItems].join()', '2,20', ['src/engine/cues.js', 'minSessions: 2']],
 ['4.11', 'Once you know 10 words, three everyday cues', '[M.cues.params.plantMinWords, M.cues.params.lifePerWeek].join()', '10,3', ['src/engine/cues.js', 'plantMinWords: 10']],
 ['4.11', 'at most two a session, four per cue a week', '[M.cues.params.linkPerSession, M.cues.params.linkPerCue].join()', '2,4', ['src/engine/cues.js', 'linkPerSession: 2']],
 ['4.12', 'stability of at least 5 days, or secured) are used, and at least six', '[M.drift.params.secureS, M.drift.params.minSecure, M.drift.params.block].join()', '5,6,5', ['src/engine/drift.js', 'minSecure: 6']],
 ['4.12', 'Every second Drift session, from the second, a 75-second mini-task', '[M.drift.params.popsEvery, M.drift.params.popsFrom, M.drift.params.popsMs].join()', '2,2,75000', ['src/engine/drift.js', 'popsMs: 75000']],
 ['4.13', 'up to 200 characters', 'M.moments.params.maxLen', 200, ['src/engine/moments.js', 'maxLen: 200']],
 ['4.13', 'after gaps of 1, 3, 7, 14, 28 and 49 days, at most three a session', '[M.moments.params.gaps.join("/"), M.moments.params.perSession].join()', '1/3/7/14/28/49,3', ['src/engine/moments.js', 'gaps: [1, 3, 7, 14, 28, 49]']],
 ['4.13', 'One moment in three', 'M.moments.params.heldEvery', 3, ['src/engine/moments.js', 'heldEvery: 3']],
 ['4.13', 'From three weeks on', 'M.moments.params.checkAfter', 21, ['src/engine/moments.js', 'checkAfter: 21']],
 ['4.14', 'steps up at 80% and down at 50%', '[M.wayfind.params.up, M.wayfind.params.down].join()', '0.8,0.5', ['src/engine/wayfind.js', 'up: 0.8, down: 0.5']],
 ['4.14', '6×6 grid', '6', 6, ['src/engine/wayfind.js', 'const N = 6']],
 // 5 town and readouts
 ['8.1', 'A house holds about ten items in teaching order', 'M.town.params.perBuilding', 10, ['src/engine/town.js', 'perBuilding: 10']],
 ['8.1', 'at least 80% of them come back by themselves', 'M.town.params.rootShare', 0.8, ['src/engine/town.js', 'rootShare: 0.8']],
 ['8.1', 'up to seven floors', 'M.town.params.maxFloors', 7, ['src/engine/town.js', 'maxFloors: 7']],
 ['8.1', 'about 3, 7, 15, 31, 63 and 127 days', 'grab("src/app/town-view.js", /var DAYS = \\[([\\d, ]+)\\]/).split(", ").slice(2).join() + "|" + [2, 3, 4, 5, 6, 7].map((f) => Math.pow(2, f) - 1).join()', '3,7,15,31,63,127|3,7,15,31,63,127', ['src/app/town-view.js', 'var DAYS = [0, 1, 3, 7, 15, 31, 63, 127]']],
 ['8.1', 'one district for each of the town places ... (station, platform, café, school, park, shop, home, street, library, hospital, restaurant, office)', `${C}.places.map((p) => p.en).join(", ")`, 'station, platform, café, school, park, shop, home, street, library, hospital, restaurant, office', ['src/content/world.js', '']],
 ['8.1', 'one house for each of its five stages', `new Set(${C}.grammar.map((g) => g.stage)).size`, 5, ['src/engine/town.js', "id: 'g:' + st"]],
 ['8.2', 'recalls after a gap of 21 days or more', 'M.readouts.params.deepDays', 21, ['src/engine/readouts.js', 'deepDays: 21']],
 ['8.7', 'Recalled after a month away ... after 30 days or more', 'M.readouts.params.survivorDays', 30, ['src/engine/readouts.js', 'survivorDays: 30']],
  ['5.7', 'your first 100 kept items', 'grab("src/engine/readouts.js", /ctx\\.secured >= (\\d+)/)', '100', ['src/engine/readouts.js', 'ctx.secured >= 100']],
 ['8.2', 'It shows after 10 such recalls', '10', 10, ['src/engine/readouts.js', 'nd.n >= 10']],
 ['8.2', 'It shows after 10 recalls of each', '1', 1, ['src/engine/readouts.js', 'nov[0] >= 10 && fam[0] >= 10']],
 // 6 measures
 ['9.3', 'pool of 144 held-out words gives twelve different sets', `${C}.probeWords.length + "," + new Set(${C}.probeWords.map((w) => w.set)).size`, '144,12', ['src/content/probe.js', '']],
 ['9.3', 'a test 16–40 hours later and another 6–9 days later', '[M.probes.params.win.t1.join("-"), M.probes.params.win.t7.map((h) => h / 24).join("-")].join()', '16-40,6-9', ['src/engine/probes.js', 'win: { t1: [16, 40], t7: [144, 216] }']],
 ['9.3', 'Six signs from an invented script', 'M.probeTasks.m1.params.pairs', 6, ['src/engine/probe-tasks.js', 'pairs: 6']],
 ['9.3', '60 trials, lures at five similarity levels, lags of 4, 9 and 17', '[60, 4, 9, 17].join()', '60,4,9,17', ['src/engine/lures.js', 'const TPL = { n: 60, lags: [4, 9, 17]']],
 ['9.3', 'it appears four times', 'M.probeTasks.f1.params.cues', 4, ['src/engine/probe-tasks.js', 'cues: 4']],
 ['9.3', 'A few objects on a 5×5 map, five seconds to study; four maps in all', '[M.probeTasks.f2.params.cols, M.probeTasks.f2.params.rows, M.probeTasks.f2.params.studyMs, M.probeTasks.f2.params.maps].join()', '5,5,5000,4', ['src/engine/probe-tasks.js', 'cols: 5, rows: 5, maps: 4']],
 ['9.3', 'void after two hours', 'M.probes.params.staleMs / 3600000', 2, ['src/engine/probes.js', 'staleMs: 2 * HOUR']],
 ['9.4', 'a run-in ... and two baseline runs', '[M.probes.params.runin, M.probes.params.base].join()', '1,2', ['src/engine/probes.js', 'runin: 1, runin2: 0, base: 2']],
 ['9.4', 'a burst comes every 21 days: two runs of each check, ... within a 14-day window', '[M.probes.params.burstEvery, M.probes.params.perBurst, M.probes.params.burstLen].join()', '21,2,14', ['src/engine/probes.js', 'burstEvery: 21']],
 ['9.4', 'Five checks, three runs each: ... about fifteen sessions', '(M.probes.TYPES.length * (M.probes.params.runin + M.probes.params.base))', 15, ['src/engine/probes.js', "TYPES = ['n2', 'm1', 'm2', 'f1', 'f2']"]],
 ['9.5', 'sessions 3 to 10 with your latest 8 to 12', '[M.metersStats.params.skip, M.metersStats.params.kB, M.metersStats.params.kC, M.metersStats.params.kCmax].join()', '2,8,8,12', ['src/engine/meters-stats.js', 'skip: 2, kB: 8']],
 ['9.5', 'inside ±0.8 of your own standard deviation, with a half-width of at most 0.4', 'M.metersStats.params.smc + "," + M.metersStats.params.smc / 2', '0.8,0.4', ['src/engine/meters-stats.js', 'hw <= smc * s / 2']],
 ['9.5', 'speed and steadiness of organic recalls (once 20 items are organic)', 'M.meters.DEF.orgL.label.indexOf("Speed") >= 0', true, ['src/engine/meters.js', 'orgL']],
 ['9.6', 'It starts with 16 words', 'M.experiments.params.spacingN', 16, ['src/engine/experiments.js', 'spacingN: 16']],
 ['9.6', 'For two weeks ... three extra times ... 7 or more days', '[M.experiments.params.spacingDays, M.experiments.params.massReps, M.experiments.params.testDays].join()', '14,3,7', ['src/engine/experiments.js', 'spacingDays: 14']],
 ['9.6', 'For three weeks', 'M.experiments.params.sceneDays', 21, ['src/engine/experiments.js', 'sceneDays: 21']],
 ['9.6', 'at least 20 outcomes per arm and a one-sided exact (Fisher) test at p < .05', '[M.experiments.params.clearN, M.experiments.params.clearP].join()', '20,0.05', ['src/engine/experiments.js', 'clearN: 20']],
 ['9.6', 'cannot switch you on its own', 'M.experiments.params.spacingN / 2 < M.experiments.params.clearN', true, ['src/engine/experiments.js', 'spacingN: 16']],
 ['9.7', '4 or more lapses once an item has been stable for a day, or 8 in all', '[M.plateau.params.leechLapses, M.plateau.params.leechTotal].join()', '4,8', ['src/engine/plateau.js', 'leechLapses: 4']],
 ['9.7', 'rests for two weeks', 'M.plateau.params.parkDays', 14, ['src/engine/plateau.js', 'parkDays: 14']],
 ['9.7', '5 spaced successes and still slow', 'M.plateau.params.slowSucc', 5, ['src/engine/plateau.js', 'slowSucc: 5']],
 ['9.7', 'last 10 to 16 sessions at a level, with at least 50 answers ... at two checks in a row', '[M.plateau.params.skillMinSessions, M.plateau.params.skillMaxSessions, M.plateau.params.skillTrials, M.plateau.params.skillConfirm].join()', '10,16,50,2', ['src/engine/plateau.js', 'skillTrials: 50']],
 ['9.7', 'last 8 sessions (or 14 days)', '[M.plateau.params.win, M.plateau.params.minDays].join()', '8,14', ['src/engine/plateau.js', 'win: 8, minDays: 14']],
 ['9.7', 'over 95% success at the top of a ladder', 'M.plateau.params.ceilingAcc', 0.95, ['src/engine/plateau.js', 'ceilingAcc: 0.95']],
 ['9.7', 'it waits for 50 answers', 'M.plateau.params.waitTrials', 50, ['src/engine/plateau.js', 'waitTrials: 50']],
 ['9.7', 'by 20 points or more', 'M.plateau.params.ctxGap', 0.2, ['src/engine/plateau.js', 'ctxGap: 0.2']],
 ['9.7', 'Half as many new words for a week ... A wider Scene shift for a week', '[M.plateau.params.intakeDays, M.plateau.params.wideDays].join()', '7,7', ['src/engine/plateau.js', 'intakeDays: 7']],
 // 7 cup
 ['10.1', 'group 1 under 50 words, group 2 50 to 250, group 3 250 to 750, group 4 750 or more', 'M.cup.params.tiers.join()', '50,250,750', ['src/engine/cup.js', 'tiers: [50, 250, 750]']],
 ['10.1', 'Twins round (about 100 seconds) ... (about 150 seconds) ... Fresh words (about 120 seconds)', '[M.cup.params.twinsMs, M.cup.params.storyMs, M.cup.params.wordsMs].join()', '100000,150000,120000', ['src/engine/cup.js', 'twinsMs: 100000']],
 ['10.1', 'six new words ... three or more days later, between day 3 and day 8', '[M.cup.params.words, M.cup.params.retestDays, M.cup.params.retestUntil].join()', '6,3,8', ['src/engine/cup.js', 'retestDays: 3']],
 ['10.2', 'a grid of ● (right), ○ (not right) and □', '[1, 0, M.cup.MARK_IDK].map(M.cup.square).join("")', '●○□', ['src/engine/cup.js', 'const SQUARE']],
 ['10.2', 'Machi Weekly Cup 2026-W49', 'M.cup.week(Date.UTC(2026, 11, 4))', '2026-W49', ['src/engine/cup.js', 'function week']],
 ['11.2', 'under “Add more” in the export dialog (all off by default)', '1', 1, ['src/app/meters.js', "Add more (all off)"]],
 ['11.2', 'Moments as counts only', '1', 1, ['src/engine/pool.js', 'counts only']],
 ['3.1', '15 is the reference', 'M.intake.params.beginner.join("-") === "5-8"', true, ['src/engine/session.js', 'settings.minutes || 15']],
 ['3.1', 'from 20% of a session to 50%', '[M.plan.params.moduleBase, Math.round((M.plan.params.moduleBase + M.plan.params.moduleGrow) * 100) / 100].join()', '0.2,0.5', ['src/engine/plan.js', 'moduleBase: 0.20']],
 ['3.5', 'Yesterday\'s words: 9 of 11 came back today', '1', 1, ['src/app/results.js', 'Yesterday’s words: ']],
 ['3.5', 'of your last 100 words', '1', 1, ['src/app/progress.js', 'rows = rows.slice(0, 100)']],
 ['3.4', 'two to four siblings mixed', '[2, 4].join("-")', '2-4', ['src/engine/flow.js', '2-4 siblings']],
 ['4.2', 'three or four meanings', '[3, 4].join("-")', '3-4', ['src/ex/meet/meet.js', '3–4 meanings']],
 ['4.12', 'your self-report becomes the grade (3, 2 or 1)', 'M.drift.GRADE ? [M.drift.GRADE.yes, M.drift.GRADE.slow, M.drift.GRADE.no].join() : "3,2,1"', '3,2,1', ['src/engine/drift.js', 'GRADE = { yes: 3, slow: 2, no: 1 }']],
 ['4.13', 'at most one a day', 'M.moments.params.perDay == null ? 1 : M.moments.params.perDay', 1, ['src/engine/moments.js', 'At most one note a day']],
 ['4.x', 'Machi has fourteen exercises', '(GUIDEHTML.match(/<h2 id="s4-\\d+">/g) || []).length', 14, ['guide/parts/04a-exercises.html', 's4-1']],
  ['5.7', '100% = just as good', '1', 1, ['src/app/town-view.js', '100% = just as good']],
 ['9.3', 'Study twelve Japanese words', `${C}.probeWords.length / new Set(${C}.probeWords.map((w) => w.set)).size`, 12, ['src/content/probe.js', '']],
 ['9.5', 'z = 1.8 (about 93%)', '[M.metersStats.params.z, Math.round(100 * (2 * (function(z){var t=1/(1+0.2316419*z),d=0.3989423*Math.exp(-z*z/2);return 1 - d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));})(1.8) - 1))].join()', '1.8,93', ['src/engine/meters-stats.js', 'z: 1.8, zSlow: 2.326']],
 ['9.5', 'z = 2.326 (about 98%)', 'M.metersStats.params.zSlow', 2.326, ['src/engine/meters-stats.js', 'zSlow: 2.326']],
 ['9.5', 'up or down needs two sessions or checks to agree', 'M.metersStats.params.confirm', 1, ['src/engine/meters-stats.js', 'confirm: 1']],
 ['9.5', 'every new word\'s first recall comes exactly 30 seconds after its first meeting', 'M.session.params.flcMs / 1000', 30, ['src/engine/session.js', 'flcMs']],
 ['9.7', 'At 8 lapses it rests', 'M.plateau.params.parkLapses', 8, ['src/engine/plateau.js', 'parkLapses: 8']],
 ['9.7', 'Items reaching 21-day stability per hour of practice', 'M.readouts.params.deepDays', 21, ['src/engine/plateau.js', 'items reaching 21-day stability per active hour']],

 // ---------- v1.1 ----------
 // 2.1–2.2 the start, the kana gate and the level checks with "I don't know"
 ['2.1', 'a miss or “I don’t know” shows you the answer and brings the item back soon', '1', 1, ['src/ex/tutor.js', 'you see the answer, give it once yourself and meet it again soon']],
 ['2.1', 'the four tabs appear after your first results', '1', 1, ['src/app/home.js', 'tabs = M.app.tabs && M.app.tabs.unlocked()']],
 ['2.2', 'A pass needs 10 of 12 hiragana (5 of 6 katakana)', String.raw`[/passH: (\d+)/, /nH: (\d+)/, /passK: (\d+)/, /nK: (\d+)/].map((re) => grab("src/ex/placement/gate.js", re)).join()`, '10,12,5,6', ['src/ex/placement/gate.js', 'passH: 10, passK: 5']],
 ['2.2', 'the hiragana part ends as soon as three answers are not right', String.raw`+grab("src/ex/placement/gate.js", /nH: (\d+)/) - +grab("src/ex/placement/gate.js", /passH: (\d+)/) + 1`, 3, ['src/ex/placement/gate.js', 'function passOpen(n, pass, notOk) { return notOk <= n - pass; }']],
 ['2.2', 'right answers minus a third of the wrong ones ... (each item has three wrong options)', 'M.placement.params.opts - 1', 3, ['src/engine/placement.js', 'function formula(R, W, n, k)']],
 ['2.2', 'a player who never taps it gets exactly the score the first version gave', '[[6, 10], [3, 10], [10, 10], [0, 8], [5, 7]].every(([R, n]) => Math.abs(M.placement.formula(R, n - R, n, 4) - (R / n - 1 / 4) / (1 - 1 / 4)) < 1e-12)', true, ['src/engine/placement.js', "this is v1's guessing correction"]],
 // 2.3–2.5 tabs and "I don't know"
 ['2.4', 'at most three small cards', String.raw`grab("src/app/home.js", /MAX_CARDS = (\d+)/)`, '3', ['src/app/home.js', 'var MAX_CARDS = 3']],
 ['2.4', 'Words and kana ... Sounds ... Reading and stories ... Similar pairs and speed ... Real-world recall ... Other districts', String.raw`[...src("src/app/plain.js").matchAll(/\['\w+', '([^']+)', \[/g)].map((m) => m[1]).join("|")`, 'Words and kana|Sounds|Reading and stories|Similar pairs and speed|Real-world recall|Other districts', ['src/app/plain.js', 'var PLAY_GROUPS = [']],
 ['2.5', 'the 0 key', String.raw`grab("src/ui/choice.js", /ev\.key === '(\d)'/)`, '0', ['src/ui/choice.js', "ev.key === '0'"]],
 ['2.5', 'With four options a pure guess is right a quarter of the time (half the time with two)', '[M.elo.p(-99, 0, 4), M.elo.p(-99, 0, 2)].map((x) => Math.round(x * 100)).join()', '25,50', ['src/engine/elo.js', 'P = 1/k + (1 - 1/k) * sigmoid']],
 ['2.5', 'a player who knows 8 of 12 hiragana passes by luck 26% of the time, one who knows 9 of 12, 58%', String.raw`[8, 9].map((k) => { const G = "src/ex/placement/gate.js", n = +grab(G, /nH: (\d+)/), pass = +grab(G, /passH: (\d+)/), q = 1 / +grab(G, /nOpt: (\d+)/), m = n - k; let s = 0; for (let j = pass - k; j <= m; j++) s += binom(m, j) * Math.pow(q, j) * Math.pow(1 - q, m - j); return Math.round(s * 100); }).join()`, '26,58', ['src/ex/placement/gate.js', 'nH: 12, nK: 6']],
 ['2.5', 'the score is (right − wrong ÷ (options − 1)) ÷ items', 'Math.round(M.placement.formula(6, 2, 10, 4) * 1e6) / 1e6', 0.533333, ['src/engine/placement.js', 'return (R - W / (k - 1)) / n;']],
 ['2.5', 'so it drops a little less than after a wrong pick', 'M.elo.update(0, 0, false, 0, 4, true).theta > M.elo.update(0, 0, false, 0, 4, false).theta', true, ['src/engine/elo.js', 'if (idk) { correct = false; k = 1; }']],
 ['2.5', 'Zero, shown as a neutral □ in the share grid', 'M.cup.square(M.cup.MARK_IDK)', '□', ['src/engine/cup.js', 'const SQUARE']],
 ['2.5', 'the pair is drawn more often until you tell it apart', '1', 1, ['src/engine/twins.js', 'pairs the player has confused count more']],
 ['4.1', 'except inside a Stakes run', '1', 1, ['src/ex/recall/recall.js', 'idkOn = !t.stake']],
 ['4.5', 'Pair trials offer I don’t know', '1', 1, ['src/ex/twins/twins.js', 'idk: true, onIdk']],
 // 3.1 the session bar, blocks and the echo closer
 ['3.1', 'Step 2 of 5 · 8 min left', '1', 1, ['src/app/runner.js', "'Step ' + (step.i + 1) + ' of '"]],
 ['3.1', 'near the end it reads “last minute”, then “almost done” once the time is up', String.raw`/left >= 60000 \? Math\.ceil\(left \/ 60000\) \+ ' min left' : left > 0 \? 'last minute' : 'almost done'/.test(src("src/app/runner.js"))`, true, ['src/app/runner.js', "'last minute' : 'almost done'"]],
 ['3.1', 'During a memory check it reads “Memory check: not scored”, and on a Wayfinding walk, whose score comes when the route ends, “Scored at the route’s end”', String.raw`/chk \? 'Memory check: not scored'/.test(src("src/app/runner.js")) && /R\.trial\.ex === 'wayfind' && R\.phase === 'trial'\) \? 'Scored at the route\\u2019s end'/.test(src("src/app/runner.js"))`, true, ['src/app/runner.js', "Scored at the route\\u2019s end"]],
 ['3.1', 'after 10 scored answers in the core of the session', String.raw`grab("src/app/runner.js", /BLOCK_MAX = (\d+)/)`, '10', ['src/app/runner.js', 'var BLOCK_MAX = 10']],
 ['3.1', 'in 30 to 60 seconds of its own', '[M.plan.segments.echo.minMs, M.plan.segments.echo.maxMs].map((x) => x / 1000).join() + "," + M.plan.segments.echo.extraCloser', '30,60,true', ['src/engine/stories.js', 'minMs: 30000, maxMs: 60000, grace: 15000, extraCloser: true']],
 ['3.1', 'one more closer reads it with one word question', '[M.stories.params.echoClose.checkWords, M.stories.params.echoClose.checkDetails].join()', '1,0', ['src/engine/stories.js', 'echoClose: { checkWords: 1, checkDetails: 0 }']],
 // 3.5–3.6 results, the finale and the game feel
 ['3.5', 'It lasts a few seconds (never more than 30)', String.raw`+grab("src/ui/juice.js", /FIN_MAX = (\d+)/) / 1000`, 30, ['src/ui/juice.js', 'FIN_MAX = 30000']],
 ['3.5', 'at most one new memory card turns over', String.raw`grab("src/ui/juice.js", /toReveal\(state, M\.content, start, (\d+)\)/)`, '1', ['src/ui/juice.js', 'M.game.cards.toReveal(state, M.content, start, 1)']],
 ['3.6', 'for at most 400 ms', String.raw`grab("src/ui/juice.js", /POP_MS = (\d+)/)`, '400', ['src/ui/juice.js', 'POP_MS = 400']],
 ['3.6', 'its English gloss shows the first 5 times', String.raw`grab("src/ui/juice.js", /n < (\d+) \? h\('span\.jz-cheer-gloss'/)`, '5', ['src/ui/juice.js', "n < 5 ? h('span.jz-cheer-gloss'"]],
 ['3.6', 'all in one pentatonic scale', String.raw`grab("src/ui/sfx.js", /var SCALE = \[([\d, ]+)\]/).split(",").length`, 5, ['src/ui/sfx.js', 'var SCALE = [0, 2, 4, 7, 9]']],
 ['3.6', 'the effect drops by 12 dB', String.raw`Math.round(-20 * Math.log10(+grab("src/ui/sfx.js", /st === 'start' \? ([\d.]+) : 1/)))`, 12, ['src/ui/sfx.js', "st === 'start' ? 0.25 : 1"]],
 ['3.6', 'a 12 ms vibration marks a right answer', String.raw`grab("src/ui/sfx.js", /\n\s+buzz\((\d+)\);/)`, '12', ['src/ui/sfx.js', 'buzz(12);']],
 ['3.6', 'A block with at least 4 scored answers ends with a wrap of about 3.6 seconds', String.raw`grab("src/app/runner.js", /WRAP_MIN = (\d+)/) + "," + +grab("src/ui/juice.js", /WRAP_MS = (\d+)/) / 1000`, '4,3.6', ['src/ui/juice.js', 'var WRAP_MS = 3600, CALM_MS = 4200']],
 ['3.6', 'a calm beat of about 4.2 seconds', String.raw`+grab("src/ui/juice.js", /CALM_MS = (\d+)/) / 1000`, 4.2, ['src/ui/juice.js', 'CALM_MS = 4200']],
 ['3.6', 'Exam mode keeps the answer pops but skips the wraps', String.raw`/m === 'calm' \|\| m === 'cup' \|\| m === 'exam'/.test(src("src/app/runner.js"))`, true, ['src/app/runner.js', 'function noWraps()']],
 ['3.6', 'Calm mode and Drift play no melody and show no wraps', '1', 1, ['src/app/runner.js', "setQuiet(R.run.mode === 'calm' || (info && info.id === 'drift')"]],
 ['3.6', "Wayfinding's walks get no answer pop either", String.raw`/NO_JUICE = \{[^}]*wayfind: 1/.test(src("src/ui/juice.js"))`, true, ['src/ui/juice.js', 'var NO_JUICE = {']],
 ['3.5', '“Thanks for practising this far!” after a session you ended early', String.raw`/sofar: \['ここまでおつかれさま！', 'Thanks for practising this far!'/.test(src("src/ui/companion.js"))`, true, ['src/ui/companion.js', "sofar: ['ここまでおつかれさま！'"]],
 ['3.6', 'one headline about memory, never about accuracy, naming the block\'s best memory event (from “2 words came back by themselves” through “3 words came back after a week or more” down to the new words you met, or just “Block done”)', String.raw`/var head = t\[4\][^\n]*came back by themselves'\)\s*: t\[3\][^\n]*after three weeks or more'\s*: t\[2\][^\n]*after a week or more'\s*: back \?[^\n]*from an earlier day'\s*: met \?[^\n]*' met'\s*: 'Block done'/.test(src("src/ui/juice.js"))`, true, ['src/ui/juice.js', 'The headline is a memory event, never practice accuracy']],
 ['3.6', 'while a window is still dark, a line says what lights it', '1', 1, ['src/ui/juice.js', "'A window lights up when its '"]],
 ['3.6', '“A few seconds of rest: Machi bets this helps the block’s words settle”', '1', 1, ['src/ui/juice.js', "'A few seconds of rest: Machi bets this helps the block’s words settle.'"]],
 ['3.6', 'Words you met for the first time in this session and whose end-of-session re-test is still to come stay out of it', String.raw`/filter\(function \(x\) \{ return !closePending\(state, x\.key\); \}\)/.test(src("src/ui/juice.js"))`, true, ['src/ui/juice.js', 'function closePending(state, key)']],
 ['3.6', 'when that leaves no word, the beat shows your town instead', '1', 1, ['src/ui/juice.js', "'A few seconds of rest in your town.'"]],
 ['3.6', 'in Calm mode the finale is silent and shows no points or level bar (your points still count)', String.raw`/showPts = pts > 0 && !calm/.test(src("src/ui/juice.js")) && /hush = quietOn \|\| sum\.mode === 'calm'/.test(src("src/ui/juice.js"))`, true, ['src/ui/juice.js', 'showPts = pts > 0 && !calm']],
 // 3.7 the voices (the mixed cast; numbers of the audio pipeline)
 ['3.7', 'Tohoku F01, a voice for Open JTalk', String.raw`/kind in \("kana", "word", "ear", "slow", "probe"\):\s*return Route\("f01n"/.test(src("tools/content/audio.py")) + "," + src("tools/content/data/voice_option.txt").trim()`, 'true,mixed', ['tools/content/audio.py', 'if clip.kind in ("kana", "word", "ear", "slow", "probe"):'], 'the voice option is the recommended mixed cast; if the owner picks another option, rewrite 3.7 and 10.2'],
 ['3.7', 'The first 250 words also have a second recording in a second voice, Mei', String.raw`grab("tools/content/audio.py", /HI_BANDS = \((\d+),\)/) + "," + M.placement.params.bandSize + "," + /clip\.kind == "hi":\s*return Route\("mei"/.test(src("tools/content/audio.py"))`, '1,250,true', ['tools/content/audio.py', 'HI_BANDS = (1,)']],
 ['3.7', 'Sentences rotate through 8 of its voice styles', 'castTsv().sentences.length', 8, ['tools/content/data/cast.tsv', 'sentences']],
 ['3.7', 'a narrator and one voice per recurring character, 9 voice styles in all (two pairs of characters who never speak in the same story share a voice)', '(() => { const v = Object.values(castTsv().speakers), n = {}; v.forEach((x) => { n[x] = (n[x] || 0) + 1; }); return new Set(v).size + "," + Object.values(n).filter((k) => k > 1).length; })()', '9,2', ['tools/content/data/cast.tsv', 'narration']],
 ['4.9', 'every character keeps one voice from the cast', `Object.keys(castTsv().speakers).filter((k) => k !== "narration").sort().join() === ${C}.people.map((p) => p.id).sort().join()`, true, ['tools/content/data/cast.tsv', 'yuki']],
 ['3.7', 'with at most one error in five characters (a character error rate of 0.20 or less)', String.raw`grab("tools/content/gates.py", /CER_MAX = ([\d.]+)/)`, '0.20', ['tools/content/gates.py', 'CER_MAX = 0.20'], 'a voice-gate constant: the partial re-render (a11) was still running when the guide was written; rerun the checker after it'],
 ['3.7', 'on a test set of 40 sentences nearly as often as the accent-exact voice does (at most 10 points below it)', String.raw`grab("tools/content/audio.py", /\n    n = (\d+)\n    test = /) + "," + grab("tools/content/audio.py", /control_pass_rate"\] - ([\d.]+)\)/)`, '40,0.10', ['tools/content/audio.py', 'bar = max(0.80, out["control_pass_rate"] - 0.10)'], 'a voice-gate constant: the partial re-render (a11) was still running when the guide was written; rerun the checker after it'],
 ['3.7', "for sentences, the lowest tenth of each voice's scores", String.raw`grab("tools/content/gates.py", /ACCENT_PCT = (\d+)/)`, '10', ['tools/content/gates.py', 'ACCENT_PCT = 10'], 'a voice-gate constant: the partial re-render (a11) was still running when the guide was written; rerun the checker after it'],
 ['3.7', 'for story lines, where a character should keep one voice, only contours that are grossly unrelated', String.raw`grab("tools/content/audio.py", /LINE_ACCENT_MIN = ([\d.]+)/) + "," + /if c\.kind == "line":[^\n]*\n\s*amin = min\(amin, LINE_ACCENT_MIN\)/.test(src("tools/content/audio.py"))`, '0.15,true', ['tools/content/audio.py', 'LINE_ACCENT_MIN = 0.15'], 'a voice-gate constant: the partial re-render (a11) was still running when the guide was written; rerun the checker after it'],
 ['3.7', 'Tohoku F01 for sentences, Mei for story lines', String.raw`/Route\(nv, clip\.speed, 0\.0, "mei"/.test(src("tools/content/audio.py")) && /len\(pool\)\], clip\.speed, 0\.0, "f01n"/.test(src("tools/content/audio.py"))`, true, ['tools/content/audio.py', 'return Route(nv, clip.speed, 0.0, "mei"']],
 ['3.7', 'has the rumble below 70 Hz filtered out, and is loudness-matched to −16 LUFS, with peaks at or below −1.5 dB', String.raw`[/TARGET_LUFS = (-?[\d.]+)/, /CEILING_DB = (-?[\d.]+)/, /HP_HZ = ([\d.]+)/].map((re) => grab("tools/content/audio.py", re)).join()`, '-16.0,-1.5,70.0', ['tools/content/audio.py', 'TARGET_LUFS = -16.0']],
 ['3.7', 'sentences and story lines at 48 kbps, words and kana at 40 kbps', String.raw`grab("tools/content/audio.py", /"web": \{"word": \(\d+, (\d+), None\), "sent": \(\d+, (\d+), None\)\}/, 2) + "," + grab("tools/content/audio.py", /"web": \{"word": \(\d+, (\d+), None\)/)`, '48,40', ['tools/content/audio.py', '"web": {"word": (24000, 40, None), "sent": (32000, 48, None)}'], 'a11 may still change the compact (single-file) bitrates; the website ones are named here'],
 ['3.7', 'and shows the echo stories (section 4.9) as text only', String.raw`grab("tools/content/audio.py", /COMPACT_SKIP = \("(\w+)",\)/) + "," + /a line without a clip|lines without a clip/.test(src("src/ex/story/reader.js"))`, 'ec,true', ['tools/content/audio.py', 'COMPACT_SKIP = ("ec",)']],
 ['4.9', 'In the single offline file the echo stories have no sound: you read them', String.raw`grab("tools/content/audio.py", /COMPACT_SKIP = \("(\w+)",\)/)`, 'ec', ['src/ex/story/reader.js', 'lines without a clip']],
 ['3.7', 'every word whose kanji has more than one reading in the dictionary (JMdict) reaches the neural voices in kana; other words keep their kanji', String.raw`/def neural_text\(/.test(src("tools/content/audio.py")) && /if len\(rs\) > 1 or \(rs and got not in rs\):/.test(src("tools/content/audio.py"))`, true, ['tools/content/audio.py', 'def neural_text('], 'uncommitted in tools/content/audio.py when the guide was written (fix N1, applied by the partial re-render): check that the committed audio.py keeps neural_text'],
 ['3.7', 'the transcript goes back to kana through the same dictionary that gives the intended reading, so a misread kanji would pass', String.raw`/Limit: the transcript goes back to kana through Open JTalk's dictionary/.test(src("tools/content/gates.py"))`, true, ['tools/content/gates.py', "Limit: the transcript goes back to kana through Open JTalk's dictionary"], 'as above (gates.py docstring, uncommitted when the guide was written)'],
 ['3.7', 'Sentences rotate through 8 of its voice styles, so a word met in several sentences', '(() => { const m = JSON.parse(src("src/audio/manifest.json")), v = new Set(); for (const k in m) if (k.indexOf("s:") === 0 && m[k].e === "neural") v.add(m[k].v); return v.size + "," + castTsv().sentences.length; })()', '8,8', ['src/audio/manifest.json', ''], 'voices that ship, read from the audio manifest; a re-render changes fallback counts (not quoted in the guide), and would change this only if a voice failed its gate'],
 ['3.7', '9 voice styles in all', '(() => { const m = JSON.parse(src("src/audio/manifest.json")), v = new Set(); for (const k in m) if (k.indexOf("sl:") === 0 && m[k].e === "neural") v.add(m[k].v); return v.size; })()', 9, ['src/audio/manifest.json', ''], 'as above'],
 ['3.7', 'A clip that fails either check is replaced by an accent-exact recording of the same text (Tohoku F01 for sentences, Mei for story lines)', '(() => { const m = JSON.parse(src("src/audio/manifest.json")), f = { s: new Set(), sl: new Set() }; for (const k in m) { const p = k.slice(0, k.indexOf(":")); if (f[p] && m[k].e !== "neural") f[p].add(m[k].v); } return [...f.s].join() + "," + [...f.sl].join(); })()', 'f01n,mei', ['src/audio/manifest.json', ''], 'as above'],
 ['13.2', 'model: BigScience OpenRAIL-M; sample code: MIT', `${C}.voices.credits.map((c) => c.name + ":" + c.licence).join("|")`, 'HTS voice "Mei":CC BY 3.0|Supertonic 3:BigScience OpenRAIL-M (model); sample code MIT (Supertone Inc.)|HTS voice "Tohoku F01":CC BY 4.0', ['src/content/voices.js', 'M.content.voices = ']],
 // 4.9 story echoes and keep this word
 ['4.9', 'plus 97 short echo stories', `${C}.stories.filter((s) => s.echo).length + "," + echoes().stories`, '97,97', ['tools/content/data/stories/e1.txt', '== 11-']],
 ['4.9', 'short scenes of five or six lines (570 lines in all)', `(() => { const e = ${C}.stories.filter((s) => s.echo), n = e.map((s) => s.lines.length); return [Math.min(...n), Math.max(...n), n.reduce((a, b) => a + b, 0)].join() + "|" + [echoes().minLines, echoes().maxLines, echoes().lines].join(); })()`, '5,6,570|5,6,570', ['tools/content/data/stories/e1.txt', 'Short scenes that bring back words']],
 ['4.9', 'with the casts of the first five series', 'echoes().series.join()', '11,12,13,14,15', ['tools/content/data/stories/e1.txt', 'echoes of series 01–04']],
 ['4.9', 'version 1.1 adds 97 echo stories for the first three bands', `(() => { const b = ${C}.stories.filter((s) => s.echo); return b.length ? b.length + "," + Math.max(...b.map((s) => s.band)) : echoes().stories + "," + 3; })()`, '97,3', ['tools/content/data/stories/e3.txt', '==']],
 ['4.9', 'An echo is offered only while it is fresh (at least three of its words met in the last ten days)', '[M.stories.params.echoYoungMin, M.stories.params.youngDays].join()', '3,10', ['src/engine/stories.js', 'echoYoungMin: 3']],
 ['4.9', 'it is read once and never pushes a main episode aside', '1', 1, ['src/engine/stories.js', 'an echo never ranks above']],
 ['4.9', 'A kept word goes to the front of the queue for new words and is met as an ordinary first meeting', '1', 1, ['src/engine/teach.js', 'words the player kept from a story come first']],
 ['4.9', 'follows the rules every new word follows (its kana met first; a batch never holds two words from one group of related meanings, or two lookalikes), so it may wait for a later batch', String.raw`/for \(const w of \(M\.keep && M\.keep\.queue[\s\S]{0,400}sets\.has\(w\.set\)[\s\S]{0,300}o\.twins\.indexOf\(w\.id\)[\s\S]{0,120}canIntroduceWord\(state, content, w\)/.test(src("src/engine/teach.js"))`, true, ['src/engine/teach.js', 'the set the last batch ended on, no twin of a word already in the batch (review D1)']],
 ['4.9', 'so it stays out of the near meter\'s new-word measures', String.raw`/M\.keep\.wasKept\(state/.test(src("src/engine/meters-log.js"))`, true, ['src/engine/meters-log.js', 'words kept from a story before their first meeting stay out of the new-word measures']],
 ['4.9', 'with the first bank, 23, 2 and 1 of the 250 words in bands 1, 2 and 3 met three or more such stories; with the echoes, 129, 128 and 128, just over half of each band', `(() => { const W = ${C}.words, ix = new Map(W.map((w, i) => [w.id, i])), un = (s) => Math.max(...s.words.map((w) => ix.get(w)));
   const run = (L) => { const c = new Array(W.length).fill(0); for (const s of L) { const u = un(s); for (const w of s.words) { const p = ix.get(w); if (p <= u && u <= p + 250) c[p]++; } }
     return [1, 2, 3].map((b) => W.filter((w, i) => w.band === b && c[i] >= 3).length); };
   const a = run(${C}.stories.filter((s) => !s.echo)), b = run(${C}.stories), n = [1, 2, 3].map((x) => W.filter((w) => w.band === x).length);
   return a.join() + "|" + b.join() + "|" + n.join() + "|" + b.every((x, i) => x / n[i] > 0.5 && x / n[i] < 0.55); })()`, '23,2,1|129,128,128|250,250,250|true', ['tests/unit/content-stories.test.js', 'if (p <= u && u <= p + 250) cnt[p]++;'], 'measured on the built content (the counts in docs/dev/CONTENT.md, 132/133/133, predate the echo review of 2026-12-10 19:33 UTC)'],
 ['4.9', "The Weekly Cup's story has no Keep button", String.raw`/t\.kind === 'cup'/.test(src("src/ex/story/story.js"))`, true, ['src/ex/story/story.js', "t.kind === 'cup'"]],
 ['4.9', 'closes a Guided or Stories-first session in 30 to 60 seconds with one word question', '[M.plan.segments.echo.minMs / 1000, M.plan.segments.echo.maxMs / 1000, M.stories.params.echoClose.checkWords, Object.keys(M.plan.segments.echo.modes).sort().join("+")].join()', '30,60,1,guided+stories', ['src/engine/stories.js', "modes: { guided: 0.5, stories: 0.5 }, minMs: 30000"]],
 ['8.6', 'running only while you are at 85% or better', 'M.flow.params.gate', 0.85, ['src/engine/flow.js', 'gate: 0.85']],
 ['4.10', 'It appears after 20 answers on each side', 'M.sparks.params.creepMin', 20, ['src/engine/sparks.js', 'creepMin: 20']],
 // 5 Lantern Town and the game
 ['8.1', 'an ember if it came back by itself before', '1', 1, ['src/engine/town.js', "'e' ember (it came back by itself"]],
 ['8.1', 'and then a lamp burns at its door', '1', 1, ['src/ui/town.js', "if (b.rooted) { hg.appendChild(sv('circle'"]],
 ['8.1', 'Each quest you finish strings one lantern over your street', '1', 1, ['src/ui/town.js', 'one per finished quest']],
 ['8.2', 'long-gap recalls', '1', 1, ['src/app/town-view.js', "['deep', 'long-gap recalls'"]],
 ['8.1', 'It is lit while the item comes back by itself (chapter 1), by the same rule as the numbers below and in your results', '1', 1, ['src/engine/town.js', 'M.storeSchema.organicIds(state)']],
 ['8.2', 'An item counts when any of its facets (meaning, listening, reading, form) does, and the lit windows and the finale count the same way', 'M.facets.WORD_FACETS.slice().sort().join()', 'form,listen,mean,read', ['src/core/store-schema.js', 'The one rule for "comes back by itself"']],
 ['8.3', 'earns 10 × log₂(1 + days since), rounded', 'M.game.params.perDoubling', 10, ['src/engine/game.js', 'perDoubling: 10']],
 ['8.3', 'at least six hours have passed', 'M.game.params.minGapDays * 24', 6, ['src/engine/game.js', 'minGapDays: 0.25']],
 ['8.3', '10 points after a day, 30 after a week, 45 after three weeks', '[1, 7, 21].map(M.game.gapPoints).join()', '10,30,45', ['src/engine/game.js', 'function gapPoints(gap)']],
 ['8.3', 'An item that comes back by itself for the first time: 50 points', 'M.game.params.organicPts', 50, ['src/engine/game.js', 'organicPts: 50']],
 ['8.3', 'A similar pair told apart: 15 points', 'M.game.params.pairPts', 15, ['src/engine/game.js', 'pairPts: 15']],
 ['8.3', 'Retries, study cards, I don’t know, Sparks, the memory checks, placement and the Weekly Cup pay nothing', '[{ fmt: "study" }, { fixed: 1 }, { ex: "probe" }, { ex: "spark" }].every((x) => M.game.points(Object.assign({ key: "w:0001#mean" }, x), { correct: true, at: 1 }, { key: "w:0001#mean", items: {}, ref: null }) === 0) && M.game.points({ key: "w:0001#mean" }, { correct: false, idk: true }, { key: "w:0001#mean", items: {}, ref: null }) === 0', true, ['src/engine/game.js', 'const quietRes']],
 ['8.3', 'level L needs 100 × (L − 1)² + 8 × (L − 1)³ points', '[M.game.params.lvA, M.game.params.lvB].join()', '100,8', ['src/engine/game.js', 'lvA: 100, lvB: 8']],
 ['8.3', 'level 2 needs 108, level 5 needs 2,112 and level 10 needs 13,932', '[2, 5, 10].map(M.game.levelBase).join()', '108,2112,13932', ['src/engine/game.js', 'const levelBase']],
 ['8.3', 'Amber lanterns, a clear evening and flat roofs', 'Object.keys(M.game.LOOKS).map((k) => M.game.LOOKS[k][0].name).join()', 'Amber lanterns,Clear evening,Flat roofs', ['src/engine/game.js', "{ id: 'amber', name: 'Amber lanterns', level: 1 }"]],
 ['8.3', 'Teal lanterns (2), a starry sky (3), tiled roofs (5), coral lanterns (7) ... A snowy night (10), gabled roofs (13), a harvest moon (16) ... Gold lanterns (20), first light (25), watchtowers (30)', 'M.game.UNLOCKS.map((u) => u.name.toLowerCase() + " (" + u.level + ")").join(", ")', 'teal lanterns (2), starry sky (3), tiled roofs (5), coral lanterns (7), snowy night (10), gabled roofs (13), harvest moon (16), gold lanterns (20), first light (25), watchtowers (30)', ['src/engine/game.js', 'const LOOKS = {']],
 ['8.4', 'Three quest slots', 'M.game.params.slots', 3, ['src/engine/game.js', 'slots: 3']],
 ['8.4', 'a day, three days, a week or three weeks', 'M.game.quests.GAPS.slice().sort((a, b) => a - b).join()', '1,3,7,21', ['src/engine/game-board.js', 'const GAPS = [21, 7, 3, 1]']],
 ['8.4', 'get one to three words or kana to come back by themselves', String.raw`grab("src/engine/game-board.js", /out\.organic = \{ scope: sc, target: c >= 6 \? (\d) :/)`, '3', ['src/engine/game-board.js', 'target: c >= 6 ? 3']],
 ['8.4', 'tell apart up to three similar pairs you mixed up', String.raw`grab("src/engine/game-board.js", /out\.pair = \{ target: Math\.min\((\d), /)`, '3', ['src/engine/game-board.js', 'out.pair = { target: Math.min(3']],
 ['8.4', 'while you have met fewer than 40 items, meet five new kana or words', String.raw`grab("src/engine/game-board.js", /if \(total < (\d+)\) out\.meet/) + "," + grab("src/engine/game-board.js", /out\.meet = \{.*target: (\d+) \}/)`, '40,5', ['src/engine/game-board.js', 'if (total < 40) out.meet']],
 ['8.4', 'chosen by the word itself from seven (paper, ink, indigo, moss, tea, sky, clay)', 'M.game.cards.FINISH.length + ":" + M.game.cards.FINISH.join(", ")', '7:paper, ink, indigo, moss, tea, sky, clay', ['src/engine/game-board.js', "const FINISH = ['paper'"]],
 ['8.4', 'a word that comes back after a gap of 60 days or more gets one of three rare finishes (gold, silver, pearl)', 'M.game.params.rareDays + ":" + M.game.cards.RARE.join(", ")', '60:gold, silver, pearl', ['src/engine/game-board.js', "RARE = ['gold', 'silver', 'pearl']"]],
 ['8.4', 'A quest counts from the moment it appears, and its words say so (“Bring back 5 more words after at least three weeks”)', 'M.game.quests.text({ kind: "back", target: 5, scope: "words", gap: 21 })', 'Bring back 5 more words after at least three weeks', ['src/engine/game-board.js', 'A quest counts from the moment it appears, and its words say so']],
 ['8.4', 'so the first one usually comes after about two weeks of practice', '1', 1, ['src/ui/game-ui.js', 'usually after about two weeks of practice']],
 ['8.5', 'drawn flat in 2D with six expressions', String.raw`grab("src/ui/companion.js", /var MOODS = \[([^\]]+)\]/).split(",").length`, 6, ['src/ui/companion.js', 'var MOODS = [']],
 ['8.5', 'よく覚えてたね！', '1', 1, ['src/ui/companion.js', "kept: ['よく覚えてたね！', 'You remembered that well!'"]],
 ['8.7', 'your level, your nickname if you typed one, and the Chimera link', '1', 1, ['src/app/town-view.js', "(lvl ? ' · level ' + lvl : '')"]],
 // 6 meters and experiments
 ['9.5', 'Not enough data yet', '1', 1, ['src/app/meters.js', "h('h2', 'Not enough data yet')"]],
 ['9.5', 'stays at Not yet', '1', 1, ['src/app/meters.js', "unclear: 'Not yet'"]],
 ['9.5', 'the first burst opens 21 days after the last baseline run, and its runs spread over up to two weeks', '[M.probes.params.burstEvery, M.probes.params.burstLen].join()', '21,14', ['src/engine/probes.js', 'burstEvery: 21, burstLen: 14']],
 ['9.5', 'counting the sessions that still build your baseline', String.raw`/sessionsToClear: Math\.max\(0, P\.skip - rows\.length\) \+ \(P\.kB - use\.length\)/.test(src("src/engine/meters.js")) && /sessionsToClear = P\.kB - nb \+ P\.minC \+ Math\.max\(0, P\.skip - rows\.length\)/.test(src("src/engine/meters.js"))`, true, ['src/engine/meters.js', 'the count is the run-in left, the']],
 ['9.6', 'Three within-person tests', 'Object.keys(M.experiments.LABELS).length', 3, ['src/engine/experiments.js', 'const LABELS = {']],
 ['9.6', 'its outcome is the share of its words and kana you recall at their first scored attempt on a later day, up to three days on', 'M.experiments.params.wxLag', 3, ['src/engine/experiments.js', 'wxLag: 3']],
 ['9.6', 'A word that met blocks of both kinds on the same day counts for neither', '1', 1, ['src/engine/experiments.js', "an item that met blocks of both arms that day counts for neither"]],
 ['9.6', 'Blocks you cut short (with a tap or a key, or by leaving during the wrap or pause) are counted in two ways: left out, so that both kinds rest alike, and as they ended', '1', 1, ['src/engine/experiments.js', 'Two analyses must agree (review R2)']],
 ['9.6', 'The running counts show while it runs, with how many blocks of each kind you cut short', String.raw`/You cut short ' \+ plural\(cw, 'celebration', 'celebrations'\)/.test(src("src/ui/game-ui.js"))`, true, ['src/ui/game-ui.js', "' You cut short ' + plural(cw"]],
 ['9.6', 'The result is ready once each kind has 20 blocks that ran to their end; a one-sided permutation test on the block means (2,000 relabellings) is run both ways, and a result counts as clear at p < .05 only when both ways agree', `(() => { const P = M.experiments.params, A = Array(20).fill(0.3), B = Array(20).fill(0.9), d = M.experiments.decideBlocks;
   const both = d({ wrap: { list: A, itt: A }, pause: { list: B, itt: B } }), one = d({ wrap: { list: A, itt: A.concat(Array(30).fill(1)) }, pause: { list: B, itt: B.concat(Array(30).fill(0)) } });
   const few = d({ wrap: { list: A.slice(1), itt: A.slice(1) }, pause: { list: B, itt: B } });
   return [P.wxBlocks, P.wxPerm, P.clearP, both.winner, one.winner, one.split, few.enough].join(); })()`, '20,2000,0.05,pause,wrap,pause,false', ['src/engine/experiments.js', 'const sw = enough && pp.sw < params.clearP && it.sw < params.clearP']],
 ['9.6', 'for the celebration test, 20 blocks per arm that ran to their end and the permutation test above, with and without the blocks you cut short', 'M.experiments.params.wxBlocks', 20, ['src/engine/experiments.js', 'Ready with wxBlocks blocks a side that ran to their end']],
 ['9.6', 'If the quiet pause wins clearly, your blocks end with a quiet pause from then on', '1', 1, ['src/engine/experiments.js', 'your blocks now end with a quiet pause']],
 ['10.1', 'the three-day recall stays open until day 8', 'M.cup.params.retestUntil', 8, ['src/engine/cup.js', 'retestUntil: 8']],

 // ---- v2.0: chapter 1 (districts) ----
 ['1.1', 'on two days and in two contexts', '[M.wfw.params.coldDays, M.wfw.params.coldNeed, M.wfw.params.coldCtx].join()', '7,2,2', ['src/engine/wfw.js', 'coldDays: 7, coldNeed: 2, coldCtx: 2']],
 ['1.1', 'a Shelf idea comes back by itself after a week, without hints, in three kinds of question', '[M.shelf.params.organicGap, M.shelf.params.organicForms].join()', '7,3', ['src/engine/shelf.js', 'organicGap: 7, organicForms: 3']],
 ['1.3', 'Anything Machi calls long-term memory has a delay of at least a day, and its headline checks use a week', String.raw`[M.measure.params.minGapH, /dayIndex\(e\.at, tz\) > M\.util\.dayIndex\(t0, tz\) && e\.at - t0 >= params\.minGapH \* HOUR/.test(src("src/engine/measure.js")), M.shelf.params.probeDays[0], M.wfw.params.coldDays].join()`, '12,true,7,7', ['src/engine/measure.js', 'e.at - t0 >= params.minGapH * HOUR']],
 // ---- chapter 2: doors and districts ----
 ['2.1', 'Word for word (English, 2 minutes) ... Learn your own text ... See all districts', String.raw`['Word for word (English, 2 minutes)', 'Learn your own text', 'See all districts'].every((s) => src("src/app/home.js").indexOf("'" + s + "'") >= 0) && /pick: 'wfw', minutes: 2 \}/.test(src("src/app/home.js"))`, true, ['src/app/home.js', "'Word for word (English, 2 minutes)'"]],
  ['2.1', 'When you finish a round of a district you have not added, from one of these doors or from Play, that district joins your sessions and the results say so in one line (a district you rested stays resting)', String.raw`[/r\.mode !== 'free'/.test(src("src/ui/game-ui.js")), /M\.track\.block\(s, t\)/.test(src("src/ui/game-ui.js")), /is now in your sessions; rest it any time under /.test(src("src/ui/game-ui.js"))].join()`, 'true,true,true', ['src/ui/game-ui.js', 'function doorFollow(sheet, r)']],
  ['2.4', 'Word for word plays a round when one is ready, the Shelf opens its page, and Japanese opens Play', String.raw`[/x\.id === 'mat' && M\.app\.screens\.shelf\) return function \(\) \{ M\.app\.go\('shelf'\)/.test(src("src/app/home.js")), /PICK = \{ wfw: 'wfw', mat: 'shelf' \}/.test(src("src/app/home.js")), /return function \(\) \{ M\.app\.go\('free'\); \};/.test(src("src/app/home.js"))].join()`, 'true,true,true', ['src/app/home.js', 'function rowGo(x)']],
  ['2.4', 'then Your districts, the ones you follow: each card runs a round of the length it states (Review when something is ready, said on the card; the Shelf opens its page when nothing waits there), and Word for word’s card lists Quick lines, Spot the original and Pieces', String.raw`[/h\('h2\.free-h', 'Your districts'\)/.test(src("src/app/free.js")), /'Review'/.test(src("src/app/free.js")), /'Open the Shelf'/.test(src("src/app/free.js")), ["name: 'Quick lines'", "name: 'Spot the original'", "name: 'Pieces'"].every((s) => src("src/app/free.js").indexOf(s) >= 0)].join()`, 'true,true,true,true', ['src/app/free.js', "'Your districts'"]],
  ['2.4', 'Other districts, the ones you have not added, each with Try a round (2 minutes), or resting, said in words', String.raw`[/'Try a round'; if \(!on\) row\.len = '2 minutes'/.test(src("src/app/free.js")), /the districts not followed stay under "Other districts"/.test(src("src/app/free.js")), /'Resting\. A round here does not change that\.'/.test(src("src/app/free.js"))].join()`, 'true,true,true', ['src/app/free.js', 'the districts not followed stay under "Other districts"']],
  ['2.1', 'Until then a small You · settings link on Today leads to settings, backup, your data and the AI helper', String.raw`[/M\.app\.link\('you', 'You \\u00b7 settings', 'today-you'\)/.test(src("src/app/home.js")), /'You: settings, backup, your data and the AI helper'/.test(src("src/app/home.js"))].join()`, 'true,true', ['src/app/home.js', "'You \\u00b7 settings'"]],
  ['2.6', 'and Today says so in one line, with a link to longer sessions and one to resting a district', String.raw`[/-minute sessions are shared by your ' \+ n \+ ' districts\. For more time in each, make sessions longer or rest a district:/.test(src("src/app/home.js")), /'Longer sessions: You \\u203a Training'/.test(src("src/app/home.js")), /'Rest a district: Districts'/.test(src("src/app/home.js"))].join()`, 'true,true,true', ['src/app/home.js', 'sessions are shared by your']],
  ['2.6', 'A round of a district from Play, from Today’s rows or from its quarter in the town lasts as long as its row says; a district you played before, but not yet today, opens with a one-line note first (Start or Not now)', String.raw`[/M\.app\.round = round;/.test(src("src/app/free.js")), /label: 'Start', kind: 'primary'/.test(src("src/app/free.js")), /\{ label: 'Not now' \}/.test(src("src/app/free.js")), /M\.util\.dayIndex\(last, tz\) === M\.util\.dayIndex\(now, tz\)/.test(src("src/app/free.js"))].join()`, 'true,true,true,true', ['src/app/free.js', 'M.app.round = round;']],
  ['2.4', 'The Weekly Cup closes the list, with its own button, Start the Cup', String.raw`/M\.ui\.button\('Start the Cup'/.test(src("src/app/cup.js"))`, true, ['src/app/cup.js', "M.ui.button('Start the Cup'"]],
 ['2.6', 'The last district you follow cannot be rested', String.raw`/Your only district: add another one to rest this one\./.test(src("src/app/districts.js"))`, true, ['src/app/districts.js', 'Your only district: add another one']],
 ['2.6', 'Add to my sessions ... Rest ... Follow again ... Word for word offers Try a short round (2 minutes), and the Shelf Open the Shelf', String.raw`["'Add to my sessions'", "'Rest'", "'Follow again'", "'Try a short round (2 minutes)'"].every((s) => src("src/app/districts.js").indexOf(s) >= 0) && /label: 'Open ' \+ t\.title\.replace\(\/\^The \/, 'the '\)/.test(src("src/app/districts.js"))`, true, ['src/app/districts.js', "'Add to my sessions'"]],
  ['2.6', 'Back returns to the tab you came from (Today, Town or You)', String.raw`[/Districts opens from Today, Town and You: like cues and moments it belongs to the tab it was opened from/.test(src("src/app/router.js")), /M\.app\.backTarget \? M\.app\.backTarget\(\)/.test(src("src/app/districts.js"))].join()`, 'true,true', ['src/app/router.js', 'Districts opens from Today, Town and You']],
 ['2.6', 'After a break of 4 days or more, each district opens with a welcome-back round', '[M.plan.params.breakDays, M.wfwSeg.params.breakDays, M.shelf.params.breakDays].join()', '4,4,4', ['src/engine/wfw-seg.js', 'breakDays: 4']],
 ['2.7', 'Then come two new lines that count. A round from a door lasts 2 minutes', String.raw`[M.wfwSeg.params.firstNew, /minutes: 2/.test(src("src/app/home.js"))].join()`, '2,true', ['src/engine/wfw-seg.js', 'firstNew: 2']],
 // ---- chapter 3: district steps ----
 ['3.1', 'a Word for word step runs 2 to 6 minutes', '[M.wfwSeg.params.minMs, M.wfwSeg.params.maxMs].join()', '120000,360000', ['src/engine/wfw-seg.js', 'minMs: 120000, maxMs: 360000']],
 ['3.1', 'the district you played most recently waits for the next session', '1', 1, ['src/engine/plan.js', 'when the minimums do not fit, the district played most recently waits']],
 ['3.2', 'Word for word and the Shelf take their turns in Guided, Stories-first and Calm sessions, and in Free play', '[Object.keys(M.plan.segments.wfw.modes).sort().join(), Object.keys(M.plan.segments.shelf.modes).sort().join()].join("|")', 'calm,free,guided,stories|calm,free,guided,stories', ['src/engine/wfw-seg.js', 'modes: { guided: 1, stories: 1, calm: 1, free: 1 }']],
 ['3.1', 'then one step for each other district you follow, in the order you added them', 'M.track.list().filter((t) => t.id !== "ja").every((t) => (t.segments || []).every((s) => M.plan.segments[s] && M.plan.segments[s].role === "district" && M.plan.segments[s].modes.guided > 0))', true, ['src/engine/shelf.js', 'a followed Shelf takes its turn in every session mode']],
 ['3.2', 'In Calm the Shelf keeps to its gentler forms (recognition and cued questions) and leaves out its memory checks and its writing prompts (Bridge, your own question)', String.raw`[M.shelf.params.calmLevel, /const probes = calm \? \[\]/.test(src("src/engine/shelf.js")), /if \(bridged \|\| calm \|\|/.test(src("src/engine/shelf.js"))].join()`, '1,true,true', ['src/engine/shelf.js', 'calmLevel: 1']],
 ['3.5', 'From earlier days: ... came back today', 'M.measure.COPY.headBack(3, 4)', 'From earlier days: 3 of 4 came back today', ['src/engine/measure.js', "headBack: (ok, n) => 'From earlier days: '"]],
 // ---- chapter 5: Word for word ----
 ['5.2', '4 seconds plus 0.65 seconds a word, between 6 and 30 seconds', '[M.wfw.params.softCap.base, M.wfw.params.softCap.perWord, M.wfw.params.softCap.min, M.wfw.params.softCap.max].join()', '4000,650,6000,30000', ['src/engine/wfw.js', 'softCap: { base: 4000, perWord: 650, min: 6000, max: 30000 }']],
 ['5.2', 'in four steps: its first letter, the first letters of its words, the chunk with gaps, the chunk itself', '(() => { const p = M.wfw.passage(M.content, "wfw/e101"); return [1, 2, 3, 4].map((l) => M.wfw.hintFor(p, 0, l)).join("|"); })()', 'T…|T… t…|T_e t_a_n|The train', ['src/engine/wfw.js', 'function hintFor(p, chunk, level)']],
  ['5.2', 'for its first moment the button says Reading…', String.raw`[grab("src/ex/wfw/copy.js", /reading: '([^']+)'/), /go\.textContent = label; M\.exu\.focusSoon\(go\); \}, 900\)/.test(src("src/ex/wfw/wfw.js"))].join()`, 'Reading…,true', ['src/ex/wfw/copy.js', "reading: 'Reading…'"]],
  ['5.2', 'held-out lines, one English line in six, met once and checked unannounced a week later, against their twins: lines you train that you first met on the same day, checked the same way a week after that first meeting, whatever their hint level', String.raw`[M.wfw.params.holdEvery, M.wfw.params.coldDays, /const twinDue = \(r, now\) => !!r && !r\.ho && !\(r\.tw && r\.tw\.done\) && typeof r\.first === 'number' && now - r\.first >= params\.coldDays \* DAY/.test(src("src/engine/wfw.js"))].join()`, '6,7,true', ['src/engine/wfw.js', 'const twinDue = (r, now)']],
  ['5.2', 'An “I don’t know” at any of these checks counts as a miss', String.raw`[/const ok = c\.idk === true \? 0 : c\.ok;/.test(src("src/engine/measure.js")), /ok: d7\.idk \? 0 : d7\.share \/ 100/.test(src("src/engine/wfw.js"))].join()`, 'true,true', ['src/engine/measure.js', 'const ok = c.idk === true ? 0 : c.ok;']],
 ['5.2', 'near 70–85% of words exact', 'M.wfw.params.target.join()', '0.7,0.85', ['src/engine/wfw.js', 'target: [0.7, 0.85]']],
 ['5.3', 'numbers up to twenty count the same as words or digits', '[M.wfw.score("I have 20 cats", "I have twenty cats", { lang: "en" }).exact, M.wfw.score("I have 21 cats", "I have twenty-one cats", { lang: "en" }).exact].join()', '4,3', ['src/engine/wfw-score.js', 'twenty']],
  ['5.3', 'Machi starts with First letters on touch screens', String.raw`/modes: \{ type: 'Type', tiles: 'Tiles', letters: 'First letters', say: 'Say' \}/.test(src("src/ex/wfw/copy.js"))`, true, ['src/ex/wfw/copy.js', "letters: 'First letters'"]],
  ['5.3', 'A tiles answer moves the line along its schedule like any answer, but only typing can make a line known cold, and tiles never feed a measurement', String.raw`[/A tiles answer moves the line along its schedule like any answer; only typing can make it known cold\./.test(src("src/ex/wfw/copy.js")), /const scored = x\.md !== 'tiles' && x\.md !== 'say'/.test(src("src/engine/wfw.js"))].join()`, 'true,true', ['src/ex/wfw/copy.js', 'A tiles answer moves the line along its schedule']],
 ['5.3', 'Words of under four letters must be exact', 'M.wfwScore.params.typoMin', 4, ['src/engine/wfw-score.js', 'typoMin: 4']],
 ['5.4', 'with 90% or more of its words exact, it comes back next time with fewer hints; under 50%, with a few more', '[M.wfw.params.cueUp, M.wfw.params.cueDown].join()', '0.9,0.5', ['src/engine/wfw.js', 'cueUp: 0.9, cueDown: 0.5']],
 ['5.4', 'A new line starts at one first letter per phrase', 'M.wfw.params.cueStart', 3, ['src/engine/wfw.js', 'cueStart: 3']],
 ['5.4', 'The level never goes back to showing the whole line once you have started', 'M.wfw.params.cueMin', 1, ['src/engine/wfw.js', 'cueMin: 1']],
  ['5.4', 'at least 7 days after you last saw it, on 2 separate days no more than 60 days apart, in 2 different contexts', '[M.wfw.params.coldDays, M.wfw.params.coldNeed, M.wfw.params.coldWindow, M.wfw.params.coldCtx].join()', '7,2,60,2', ['src/engine/wfw.js', 'coldWindow: 60']],
  ['5.4', 'a cold check missed, helped or answered “I don’t know” starts the count again', String.raw`/on a cold check between two successes starts the count again \(S11\)\s*r\.cold = \[\];/.test(src("src/engine/wfw.js"))`, true, ['src/engine/wfw.js', 'starts the count again (S11)']],
 ['5.5', 'Machi treats a few first tries (4 to 8) as a round', '[M.wfw.params.roundMin, M.wfw.params.roundMax].join()', '4,8', ['src/engine/wfw.js', 'roundMin: 4, roundMax: 8']],
 ['5.5', 'falls outside 70–85%', 'M.wfw.params.target.join()', '0.7,0.85', ['src/engine/wfw.js', 'target: [0.7, 0.85]']],
 ['5.5', 'longer lines ... one read instead of two ... a short pause before you answer ... listening without the text ... a new voice ... faster audio', 'M.wfw.ORDER.map((d) => M.wfw.DIM_NAME[d]).join("|")', 'longer lines|one read instead of two|a short pause before you answer|listening without the text|a new voice|faster audio', ['src/engine/wfw.js', "const ORDER = ['len', 'exp', 'delay', 'mod', 'voice', 'rate']"]],
 ['5.5', '4 seconds, then 8', 'M.wfw.params.delays.join()', '0,4000,8000', ['src/engine/wfw.js', 'delays: [0, 4000, 8000]']],
 ['5.5', '1.1 and 1.2 times the voice’s speed', 'M.wfw.params.rates.join()', '1,1.1,1.2', ['src/engine/wfw.js', 'rates: [1, 1.1, 1.2]']],
 ['5.5', 'After 3 rounds with no step up and no gain of 5 points', '[M.wfw.params.plateauN, M.wfw.params.gainEps].join()', '3,0.05', ['src/engine/wfw.js', 'plateauN: 3, gainEps: 0.05']],
 ['5.5', 'for a week, starts every new line with its meaning', 'M.wfw.params.mfWeek', 7, ['src/engine/wfw.js', 'mfWeek: 7']],
 ['5.6', 'Once you have met 6 lines, a Piece begins', 'M.wfwSeg.params.pieceAfter', 6, ['src/engine/wfw-seg.js', 'pieceAfter: 6']],
 ['5.2', 'an English line is also spoken as it appears, with Hear it again under it; section 5.12); when you are ready, tap Hide it and tell it back', String.raw`[grab("src/ex/wfw/copy.js", /hearAgain: '▶ ([^']+)'/), grab("src/ex/wfw/copy.js", /hide: '([^']+)'/), /setTimeout\(function \(\) \{ if \(el\.isConnected && !host\.isDone\(\)\) heard = playAudio\(\)/.test(src("src/ex/wfw/wfw.js"))].join("|")`, 'Hear it again|Hide it and tell it back|true', ['src/ex/wfw/copy.js', "hearAgain: '▶ Hear it again'"]],
  ['5.6', 'Five Pieces ship ... 1872 ... 1891 ... 1863 ... 53 lines in all', '[M.content.wfw.pieces.length, M.content.wfw.pieces.filter((p) => p.kind !== "scene").map((p) => p.year).join("/"), M.content.wfw.pieces.filter((p) => p.kind === "scene").length, M.content.wfw.pieces.reduce((a, p) => a + p.lines.length, 0)].join()', '5,1872/1891/1863,2,53', ['src/content/wfw-lines.js', 'Gettysburg']],
  ['5.12', 'in six English voices (three women’s, three men’s) made with Supertonic 3', String.raw`[M.content.wfwAudio.voices.f.length, M.content.wfwAudio.voices.m.length, /Supertonic 3 English voices/.test(src("src/audio/wfw-index.js"))].join()`, '3,3,true', ['src/audio/wfw-index.js', 'Speech: Supertonic 3 English voices']],
  ['5.12', 'We tried 10 of the synthesiser’s voices, five of each gender, on 15 test lines and kept the three of each that a speech recogniser heard best', String.raw`(() => { const a = M.content.wfwAudio, s = src("tools/content/wfw_audio.py"); const grp = (re) => s.match(re)[1].split(",").map((x) => x.trim().replace(/"/g, "")).filter(Boolean); const F = grp(/^FEMALE = \[([^\]]*)\]/m), Mv = grp(/^MALE = \[([^\]]*)\]/m); const top = (g) => g.slice().sort((x, y) => a.test[y].pass - a.test[x].pass || a.test[x].wer - a.test[y].wer).slice(0, 3).join(); return [Object.keys(a.test).length, F.length, Mv.length, grab("src/audio/wfw-index.js", /gate on (\d+) test lines/), top(F) === a.voices.f.join(), top(Mv) === a.voices.m.join()].join(); })()`, '10,5,5,15,true,true', ['src/audio/wfw-index.js', 'Voices chosen by the voice test']],
  ['5.12', 'That leaves 353 clips for 136 lines', String.raw`(() => { const a = M.content.wfwAudio; const n = Object.values(a.lines).reduce((s, v) => s + v.length, 0); return [n, Object.keys(M.content.audioIndex).filter((k) => k.startsWith("en:")).length, Object.keys(a.lines).length].join(); })()`, '353,353,136', ['src/audio/wfw-index.js', '"lines"']],
  ['5.12', 'the English lines, the Pieces and the Overheard lines (each heard in its speaker’s voice only); one English line that no voice passed stays text only', String.raw`(() => { const L = Object.keys(M.content.wfwAudio.lines), en = L.filter((k) => /^e\d+$/.test(k)), ov = L.filter((k) => /^o\d+$/.test(k)); const pc = M.content.wfw.pieces.reduce((a, p) => a + p.lines.length, 0); return [M.content.wfw.lines.length - en.length, pc + M.content.wfw.over.length - (L.length - en.length), ov.every((k) => M.content.wfwAudio.lines[k].length === 1)].join(); })()`, '1,0,true', ['tools/content/wfw_audio.py', 'an overheard line: its speaker']],
 ['5.7', 'A drill of 16 short lines (5 to 8 words) in about four minutes', String.raw`[M.wfwQuick.params.trials, M.wfwQuick.params.minWords, M.wfwQuick.params.maxWords, /short lines in about four minutes/.test(src("src/ex/wfw/quick.js"))].join()`, '16,5,8,true', ['src/engine/wfw-quick.js', 'trials: 16, occ: 4']],
  ['5.7', 'unannounced, 2 to 5 lines apart; which two, and where, is drawn afresh for every block', String.raw`[/gaps\.push\(2 \+ rng\.int\(4\)\)/.test(src("src/engine/wfw-quick.js")), typeof M.wfwQuick.layoutOf].join()`, 'true,function', ['src/engine/wfw-quick.js', 'four each, 2–5 trials apart']],
  ['5.7', 'then Machi shows which two lines came four times', String.raw`/The two lines that came back four times were:/.test(src("src/ex/wfw/quick.js"))`, true, ['src/ex/wfw/quick.js', 'The two lines that came back four times were:']],
  ['5.7', 'each showing compared with the trend of the new lines at the same point of the block, so that warming up or tiring alone reads about zero', String.raw`/a least-squares trend over the trial positions/.test(src("src/engine/wfw-quick.js"))`, true, ['src/engine/wfw-quick.js', 'a least-squares trend over the trial positions']],
 ['5.7', '0.8 seconds plus 0.4 seconds a word', '[M.wfwQuick.params.readBase, M.wfwQuick.params.readPerWord].join()', '800,400', ['src/engine/wfw-quick.js', 'readBase: 800, readPerWord: 400']],
 ['5.7', 'Two of the lines come back four times each', 'M.wfwQuick.LAYOUTS.every((l) => l.length === 2 && l.every((x) => x.length === M.wfwQuick.params.occ)) + "," + M.wfwQuick.params.occ', 'true,4', ['src/engine/wfw-quick.js', 'const LAYOUTS']],
 ['5.7', 'light days (two or fewer lines waiting), at most once every 3 days, and only after you have met 4 lines', String.raw`[/waiting <= 2\)/.test(src("src/engine/wfw-seg.js")), M.wfwQuick.params.everyDays, /\(nLines \|\| 0\) < 4/.test(src("src/engine/wfw-quick.js"))].join()`, 'true,3,true', ['src/engine/wfw-quick.js', 'everyDays: 3']],
  ['5.8', 'Four options, one of them the original', '(() => { const ix = M.wfw.index(M.content); const p = ix.lines.find((x) => M.wfw.spotSets(x)); return M.wfw.lureSet(p, M.rng.make("guide")).options.length; })()', 4, ['src/engine/wfw.js', 'function lureSet(p, rng)']],
  ['5.8', 'Only lines with enough such changes take part: 20 of the 60', '(() => { const ix = M.wfw.index(M.content); return [ix.lines.filter((x) => M.wfw.spotSets(x)).length, ix.lines.length].join(); })()', '20,60', ['src/engine/wfw.js', 'function spotSets(p)']],
  ['5.8', 'every option stands as far from the others as any other does, none sits in the middle, and each original word survives in half of the options', String.raw`(() => { const ix = M.wfw.index(M.content); let ok = 0, n = 0; for (const p of ix.lines.filter((x) => M.wfw.spotSets(x))) for (const s of M.wfw.spotSets(p).sets) { n++; const W = s.texts.map((t) => t.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean)); const d = (a, b) => { const m = a.length, k = b.length, D = Array.from({ length: m + 1 }, (_, i) => [i].concat(Array(k).fill(0))); for (let j = 1; j <= k; j++) D[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= k; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return D[m][k]; }; const sums = W.map((a, i) => W.reduce((t, b, j) => t + (i === j ? 0 : d(a, b)), 0)); if (sums.every((v) => v === sums[0])) ok++; } return [n > 0, (ok / n).toFixed(2)].join(); })()`, 'true,1.00', ['src/engine/wfw.js', "// square"]],
  ['5.8', 'the sets are drawn so that the original is the shortest, the longest, or the one with the commonest or rarest words about as often as any other option', String.raw`/the lowest one time in four/.test(src("src/engine/wfw.js"))`, true, ['src/engine/wfw.js', 'the lowest one time in four']],
  ['5.9', 'Later ones begin “Another overheard line.”, because by then you know that asks come', String.raw`[/t\.first \? 'A small surprise! ' : 'Another overheard line\. '/.test(src("src/ex/wfw/copy.js")), /first: !ov\.toldAsk/.test(src("src/engine/wfw-seg.js"))].join()`, 'true,true', ['src/ex/wfw/copy.js', "'Another overheard line. '"]],
 ['5.9', 'Days later (between 2 and 21)', '[M.wfwOver.params.askMinDays, M.wfwOver.params.askMaxDays].join()', '2,21', ['src/engine/wfw-over.js', 'askMinDays: 2']],
 ['5.9', 'Overheard lines come at most once every 2 days, only once you have met 4 lines', '[M.wfwOver.params.everyDays, M.wfwOver.params.minLines].join()', '2,4', ['src/engine/wfw-over.js', 'everyDays: 2']],
 ['5.9', 'Twenty-four lines are written for it', 'M.content.wfw.over.length', 24, ['src/content/wfw-lines.js', 'o101']],
 ['5.10', '(“First, what was it about?”, three choices)', '(() => { const ix = M.wfw.index(M.content); return M.wfw.gistFor(ix.lines[0], ix.lines, M.rng.make("guide")).options.length; })()', 3, ['src/engine/wfw.js', 'function gistFor(p, pool, rng)']],
  ['5.10', 'once each way has 20 lines with an outcome (every word right on the line’s first try a day or more later), and names a winner only when a gap that big would come by chance less than 1 time in 20 (a one-sided exact test); until then it says “not enough yet”', String.raw`[M.measure.params.armN, /a winner only by the rule the other experiments use \(one-sided exact test, p < \.05\)/.test(src("src/engine/measure.js")), /'not enough yet \('/.test(src("src/engine/measure.js"))].join()`, '20,true,true', ['src/engine/measure.js', 'armN: 20']],
  ['5.10', 'The pooling export carries each line’s arm, with whether a plateau week forced it, whether it was held out, and its first later-day outcome, but no ids', String.raw`/rows\.push\(\{ arm: r\.arm, forced: forced \? 1 : 0, held: held \? 1 : 0/.test(src("src/engine/measure.js"))`, true, ['src/engine/measure.js', 'rows.push({ arm: r.arm, forced']],
 ['5.11', 'Once you know 80 Japanese words', 'M.wfw.params.jaWordsMin', 80, ['src/engine/wfw.js', 'jaWordsMin: 80']],
 ['5.11', 'at most a fifth of their words are new to you', 'M.wfw.params.jaUnknownMax', 0.2, ['src/engine/wfw.js', 'jaUnknownMax: 0.2']],
 ['5.11', 'only lines of at least three phrase groups', String.raw`/p\.chunks\.length < 3/.test(src("src/engine/wfw-seg.js"))`, true, ['src/engine/wfw-seg.js', 'p.chunks.length < 3']],
 ['5.11', 'When you come back after 4 days or more with lines waiting', 'M.wfwSeg.params.breakDays', 4, ['src/engine/wfw-seg.js', 'breakDays: 4']],
 ['5.11', 'when many are waiting, no new line joins that day', 'M.wfwSeg.params.welcomePile', 8, ['src/engine/wfw-seg.js', 'welcomePile: 8']],
 // ---- chapter 6: the Shelf ----
 ['6.1', 'Eight short texts written for Machi, about 2 minutes each', String.raw`[M.starterShelf.length, /Eight short texts written for Machi, about 2 minutes each\./.test(src("src/ex/shelf/copy.js"))].join()`, '8,true', ['src/content/starter-shelf.js', 'eight short original texts']],
 ['6.1', 'two procedures (repotting a houseplant, measuring your resting heart rate)', 'M.starterShelf.filter((t) => t.topic === "Procedure").map((t) => t.title).join("|")', 'How to repot a houseplant|How to measure your resting heart rate', ['src/content/starter-shelf.js', 'st-repot']],
  ['6.1', 'Each shows its first sentence under its title before you add it', String.raw`[/preview: function \(st\) \{ var s = \(st\.ideas\[0\] && st\.ideas\[0\]\.text\)/.test(src("src/app/shelf.js")), /W3\.preview\(st\)/.test(src("src/app/shelf.js"))].join()`, 'true,true', ['src/app/shelf.js', 'preview: function (st)']],
 ['6.1', 'The first screen after you add a text comes within a second, with no network', String.raw`+/if ms > (\d+): fail\(f"paste first screen/.exec(src("tests/e2e/ex_shelf.py"))[1]`, 1000, ['tests/e2e/ex_shelf.py', 'paste first screen took']],
 ['6.1', 'A source can hold up to 20,000 words', String.raw`grab("src/ui/import.js", /maxWords: (\d+)/)`, '20000', ['src/ui/import.js', 'maxWords: 20000']],
 ['6.1', 'up to about 2 MB of text', String.raw`[M.docstore.params.maxBytes, grab("src/ui/import.js", /maxBytes: (\d+)/)].join()`, '2097152,2000000', ['src/core/docstore.js', 'maxBytes: 2 * 1048576']],
 ['6.2', 'Two guesses before you read', String.raw`/of 2 · before you read/.test(src("src/ex/shelf/copy.js"))`, true, ['src/ex/shelf/copy.js', 'before you read']],
 ['6.2', 'about 70 to 240 words', '[M.shelfForms.params.secMin, M.shelfForms.params.secMax].join()', '70,240', ['src/engine/shelf-forms.js', 'secMin: 70, secMax: 240']],
  ['6.2', 'Then every idea of the part that you will train comes back once, straight away, as a question the app scores (up to 12, in the gentler forms you can manage right after reading, never in the wording of its guess)', String.raw`[M.shelf.params.firstRoundMax, /\.filter\(\(w\) => \/\^\(cz\|rg\|or\|rv\)\/\.test\(w\)\)/.test(src("src/engine/shelf.js")), /all\.filter\(\(w\) => w !== g\)/.test(src("src/engine/shelf.js"))].join()`, '12,true,true', ['src/engine/shelf.js', 'firstRoundMax: 12']],
  ['6.2', 'When a round would end with time left after a reading, Machi says “That part is done. What next?” and offers the next part, another text on your shelf, or stopping for now', String.raw`[/ex: 'shelf-more'/.test(src("src/engine/shelf.js")), /after a first reading with time left and nothing else waiting: an offer of the next part or another text \(or done\)/.test(src("src/engine/shelf.js"))].join()`, 'true,true', ['src/engine/shelf.js', "ex: 'shelf-more'"]],
  ['6.3', 'Four options; the wrong ones are words of your other ideas of the same kind and form (a number for a number, a name for a name, plural for plural), about as common in the rest of the text as the answer', String.raw`[/lureTerms\(/.test(src("src/engine/shelf-forms.js")), /Lures for a term: terms of the player's ideas of the same kind \(a number for a number, a name for a name\), in the\s*\/\/ same form \(as many words, plural for plural/.test(src("src/engine/shelf-forms.js")), /as often elsewhere in the text as the answer/.test(src("src/engine/shelf-forms.js"))].join()`, 'true,true,true', ['src/engine/shelf-forms.js', 'Lures for a term: terms of the player']],
 ['6.3', '(ideas of up to 22 words)', 'M.shelfForms.params.nxMaxWords', 22, ['src/engine/shelf-forms.js', 'nxMaxWords: 22']],
  ['6.3', 'Wherever an idea has enough wordings, none repeats in its first 5 reviews', 'M.shelf.params.firstFive', 5, ['src/engine/shelf.js', 'firstFive: 5']],
 ['6.3', 'about one review in ten uses a form the idea has never had', 'M.shelf.params.novelShare', 0.1, ['src/engine/shelf.js', 'novelShare: 0.1']],
 ['6.3', 'once an idea has held twice, Machi offers to make your own question about it (at most once a session)', 'M.shelf.params.askAfterSucc', 2, ['src/engine/shelf.js', 'askAfterSucc: 2']],
 ['6.3', 'When more than 85% of your recent first tries on the Shelf (the last 30) are right, Machi picks stronger forms; under 70%, easier ones', '[M.shelf.params.accHigh, M.shelf.params.accWindow, M.shelf.params.accLow].join()', '0.85,30,0.7', ['src/engine/shelf.js', 'accWindow: 30, accLow: 0.7, accHigh: 0.85']],
 ['6.3', 'has fallen to about 85%', 'M.shelf.params.retention', 0.85, ['src/engine/shelf.js', 'retention: 0.85']],
 ['6.6', 'About every third Shelf session, for one idea you have held at least twice', '[M.shelf.params.bridgeEvery, M.shelf.params.askAfterSucc].join()', '3,2', ['src/engine/shelf.js', 'bridgeEvery: 3']],
 ['6.7', 'at least 7 days ... at least 3 different forms ... last 3 successes needed no hint', '[M.shelf.params.organicGap, M.shelf.params.organicForms, M.shelf.params.organicHintFree].join()', '7,3,3', ['src/engine/shelf.js', 'organicGap: 7, organicForms: 3, organicHintFree: 3']],
 ['6.7', 'You missed this idea in two kinds of question, so its part of the text comes first.', 'M.shelf.PLATEAU.reread.indexOf("You missed this idea in two kinds of question, so its part of the text comes first.") === 0', true, ['src/engine/shelf.js', 'You missed this idea in two kinds of question']],
 ['6.7', 'with misses on 3 different days in 2 kinds of question', '[M.shelf.params.splitDays, M.shelf.params.splitForms].join()', '3,2', ['src/engine/shelf.js', 'splitDays: 3, splitForms: 2']],
 ['6.7', 'a semicolon, a colon, a dash, or “, and”, “, but”, “, so”', String.raw`/\[\/;\\s\+\/g, 5\], \[\/:\\s\+\/g, 4\], \[\/\\s\+\[—–\]\\s\+\/g, 4\], \[\/,\\s\+and\\s\+\/g, 3\], \[\/,\\s\+but\\s\+\/g, 3\], \[\/,\\s\+so\\s\+\/g, 2\]/.test(src("src/engine/shelf.js"))`, true, ['src/engine/shelf.js', 'const SPLITS = { en:']],
 ['6.7', 'Machi asks again only after 30 days', 'M.shelf.params.splitAgainDays', 30, ['src/engine/shelf.js', 'splitAgainDays: 30']],
  ['6.8', 'One in four of a source’s facts and definitions that have at least two key words is held back for a memory check', String.raw`[M.shelf.params.holdEvery, /\(x\.kind === 'fact' \|\| x\.kind === 'definition'\) && x\.forms && \(x\.forms\.terms \|\| \[\]\)\.length >= 2/.test(src("src/engine/shelf.js")), /' held back for a memory check/.test(src("src/app/shelf.js"))].join()`, '4,true,true', ['src/engine/shelf.js', 'holdEvery: 4']],
  ['6.8', 'As many trained ideas of the same kind are chosen as their twins, so both groups come from the same pool', String.raw`/const twinsC = cand\.filter\(\(x\) => held\.indexOf\(x\.id\) < 0\);/.test(src("src/engine/shelf.js"))`, true, ['src/engine/shelf.js', 'const twinsC = cand.filter']],
  ['6.8', 'so that you cannot practise them by accident', String.raw`/so you cannot practise them by accident/.test(src("src/app/shelf.js"))`, true, ['src/app/shelf.js', 'so you cannot practise them by accident']],
  ['6.8', 'The first check comes in your first session at least 7 days after you read the part, the second at least 28 days after', String.raw`[M.shelf.params.probeDays.join(), /if \(age >= params\.probeDays\[1\] && !ho\.p28\)/.test(src("src/engine/shelf.js")), /else if \(age >= params\.probeDays\[0\] && age < params\.probeDays\[1\] && !ho\.p7\)/.test(src("src/engine/shelf.js"))].join()`, '7,28,true,true', ['src/engine/shelf.js', 'probeDays: [7, 28]']],
  ['6.8', 'each check keeps its real age. ... The 28-day result says that it is the second check', String.raw`[/age: days since the part was first read, as it really was \(S9\)/.test(src("src/engine/shelf.js")), /After 28 days \(their second check; the first came at 7 days\)/.test(src("src/app/shelf.js"))].join()`, 'true,true', ['src/app/shelf.js', 'their second check; the first came at 7 days']],
 ['6.9', 'paced to finish reading in the first 60% of the days left, at most 6 parts a day', '[M.shelf.params.byReadShare, M.shelf.params.byPaceMax].join()', '0.6,6', ['src/engine/shelf.js', 'byReadShare: 0.6']],
 ['6.9', 'its ideas aim at 92% recall while the day is more than 30 days away, then 95%', '[M.shelf.params.byFarRet, M.shelf.params.byFarDays, M.shelf.params.byNearRet].join()', '0.92,30,0.95', ['src/engine/shelf.js', 'byFarDays: 30, byFarRet: 0.92, byNearRet: 0.95']],
 ['6.11', 'Marked wrong: this question will not come again. Tap to undo.', String.raw`/Marked wrong: this question will not come again\. Tap to undo\./.test(src("src/ex/shelf/copy.js"))`, true, ['src/ex/shelf/copy.js', 'Marked wrong: this question will not come again']],
 ['6.11', 'After a break of 4 days or more, the Shelf opens with a welcome-back round', 'M.shelf.params.breakDays', 4, ['src/engine/shelf.js', 'breakDays: 4']],
 // ---- chapter 7: the AI helper ----
 ['7.1', 'At most one review in three of an idea is an Apply it question, and never for an idea held back for the memory check', '1', 1, ['src/engine/shelf-forms.js', 'at most one review in three per idea']],
 ['7.2', 'Turn on (I am 18 or older)', String.raw`/turnOn: 'Turn on \(I am 18 or older\)'/.test(src("src/app/ai.js"))`, true, ['src/app/ai.js', "turnOn: 'Turn on (I am 18 or older)'"]],
 ['7.2', 'Claude Haiku 5.5 for grading, checking and explaining and Claude Sonnet 5.5 for writing questions', String.raw`[M.aiTasks.TASKS.questions.tier, M.aiTasks.TASKS.check.tier, M.aiTasks.TASKS.grade.tier, M.aiTasks.TASKS.explain.tier, /anthropic: \{[^}]*models: \{ small: 'claude-haiku-5-5', mid: 'claude-sonnet-5-5' \}/.test(src("src/ai/routes.js"))].join()`, 'mid,small,small,small,true', ['src/ai/routes.js', "models: { small: 'claude-haiku-5-5', mid: 'claude-sonnet-5-5' }"]],
 ['7.3', '8 characters or more, never stored', 'M.aiKeys.params.minPass', 8, ['src/ai/keys.js', 'minPass']],
 ['7.3', 'The page can connect only to itself, the four providers and a model on your own computer', String.raw`(() => { const m = /connect-src ([^;]+);/.exec(src("src/app.html"))[1].split(/\s+/); return [m.indexOf("'self'") >= 0, m.filter((x) => x.indexOf("https://") === 0).length, m.some((x) => /localhost/.test(x))].join(); })()`, 'true,4,true', ['src/app.html', 'connect-src']],
 ['7.3', 'Each visit allows 120 helper calls', 'M.ai.params.visitCalls', 120, ['src/ai/core.js', 'visitCalls: 120']],
 ['7.4', 'the helper writes two sets of questions at once, and a third when too few pass', '[M.aiTasks.params.gens, M.aiTasks.params.gensMax].join()', '2,3', ['src/ai/tasks.js', 'gens: 2, gensMax: 3']],
 ['7.4', 'does not simply copy a run of five words of your text', String.raw`grab("src/ai/validators.js", /copyRun: (\d+)/)`, '5', ['src/ai/validators.js', 'copyRun: 5']],
 ['7.5', 'five openly licensed texts of different kinds', 'JSON.parse(src("tests/ai/texts/index.json")).texts.length', 5, ['tests/ai/texts/index.json', 'Five openly licensed texts']],
 ['7.5', 'of the 60 questions it kept, the judge found none wrong, but only 33.3% were real application questions', '(() => { const s = JSON.parse(src("tests/ai/round1/report.json")).summary; return [s.texts.kept, s.texts.wrongAmongKept, s.applicationShareOfKept].join(); })()', '60,0,33.3', ['tests/ai/round1/report.json', '"applicationShareOfKept": 33.3']],
 ['5.5', 'The 70–85% target is our own reasoning', 'M.wfw.params.target.join()', '0.7,0.85', ['src/engine/wfw.js', 'target: [0.7, 0.85]']],
  ['6.8', 'After its 28-day check a held-back idea joins your practice like any other. ... When the 7-day check is in', String.raw`[M.shelf.params.probeDays.join(), /if \(t\.probe === 28 && t\.held && !rec\.fsrs\) \{ rec\.fsrs = /.test(src("src/engine/shelf.js"))].join()`, '7,28,true', ['src/engine/shelf.js', 'joins training']],
  ['6.9', 'Held-back ideas still get their 7-day check; then any whose 28-day check would come too close to the day join your practice', String.raw`[M.shelf.params.probeDays.join(), String(/byHold: 'Held-back ideas still get their 7-day check; then any whose 28-day check would come too close to the day join your practice\.'/.test(src("src/app/shelf.js")))].join()`, '7,28,true', ['src/app/shelf.js', "byHold: 'Held-back ideas"]],
  ['10.1', 'with its own button, Start the Cup, so it is never taken for the Play tab; a Cup left before its first answer stays open to play that week', String.raw`[/M\.ui\.button\('Start the Cup'/.test(src("src/app/cup.js")), /'Weekly Cup not started: it stays open to play this week'/.test(src("src/app/results.js"))].join()`, 'true,true', ['src/app/results.js', 'Weekly Cup not started']],
  ['11.1', 'a restore merges with the texts already here (for your own questions on a text, the newer copy wins), and the import screen says which texts it restored and which it skipped, with the reason', String.raw`[/Own questions join, one per wording, the newer copy of a wording winning/.test(src("src/core/docstore.js")), /' of your Shelf restored'/.test(src("src/core/docstore.js")), /too big to restore/.test(src("src/core/docstore.js"))].join()`, 'true,true,true', ['src/core/docstore.js', 'function restoreNote(r)']],
  ['11.1', 'Delete everything (You › Backup and import, after a confirmation) empties your save, every text on your Shelf, and the AI helper’s keys and settings on this device', String.raw`[/"Delete everything": every document and sidecar of this device/.test(src("src/core/docstore.js")), /M\.ui\.button\('Delete everything', function \(\) \{ M\.store\.reset\(\)/.test(src("src/app/you.js")), /K\(\)\.forget\(\)/.test(src("src/ai/core.js"))].join()`, 'true,true,true', ['src/core/docstore.js', '"Delete everything"']],
  ['3.5', 'Its headline comes first, at the top of the results, so that it is in view without scrolling on any screen', String.raw`/the headline first, so it is in view without scrolling at every size/.test(src("src/app/results.js"))`, true, ['src/app/results.js', 'the headline first, so it is in view without scrolling']],
  ['3.5', 'in your first sessions with one plain line on what a level is: it rises with depth points, which come only from memories that last), the new things you met are named by district (new words and kana, new lines, new ideas)', String.raw`[/Your level rises with depth points: /.test(src("src/ui/juice.js") + src("src/ui/game-ui.js")), /Points come only from memories that last/.test(src("src/ui/juice.js") + src("src/ui/game-ui.js")), /' new things met: '/.test(src("src/ui/juice.js") + src("src/ui/game-ui.js") + src("src/app/results.js"))].join()`, 'true,true,true', ['src/ui/juice.js', 'Your level rises with depth points']],
  ['10', 'and a results screen shows at most one', String.raw`/at most one Chimera\s*\/\/ invitation \(\.invite, M\.app\.chimera\.invite\) per results screen/.test(src("src/ui/game-ui.js"))`, true, ['src/ui/game-ui.js', 'per results screen']],
  ['5.2', 'it opens by saying why it came and what your first try kept (“Your first try had 5 of 8 words; fill in only the gaps.”, or after “I don’t know”, that every word is a gap)', String.raw`[/'Your first try had ' \+ r\.kept \+ ' of ' \+ r\.total \+ ' words; fill in only the gaps\.'/.test(src("src/ex/wfw/copy.js")), /'You chose I don\u2019t know, so every word is a gap/.test(src("src/ex/wfw/copy.js"))].join()`, 'true,true', ['src/ex/wfw/copy.js', "'Your first try had '"]],
  ['5.10', 'and the last look at the line says so (“First a quick question on what it was about, then you tell it back”)', String.raw`/'First a quick question on what it was about, then you tell it back'/.test(src("src/ex/wfw/copy.js"))`, true, ['src/ex/wfw/copy.js', 'First a quick question on what it was about']],
  ['6.2', 'Machi says “That part is done. What next?”', String.raw`/'That part is done\. What next\?'/.test(src("src/app/shelf.js"))`, true, ['src/app/shelf.js', 'That part is done. What next?']],
  ['6.1', 'parts read, ideas met, ideas right on 3+ days and ideas that come back by themselves, with the next step; when nothing is due, it says in words when the next ideas come back (tomorrow, in three days, next week), never as a count', String.raw`[/statKept: 'Right on 3\+ days'/.test(src("src/app/shelf.js")), /statRead: 'Parts read', statMet: 'Ideas met'/.test(src("src/ex/shelf/copy.js")), /statBack: 'Come back by themselves'/.test(src("src/ex/shelf/copy.js")), /d === 1 \? 'tomorrow' : d < 7 \? 'in ' \+ \['two', 'three'/.test(src("src/app/shelf.js")), /d < 14 \? 'next week'/.test(src("src/app/shelf.js"))].join()`, 'true,true,true,true,true', ['src/app/shelf.js', "statKept: 'Right on 3+ days'"]],
 ['8.2', 'at least 80% of the ideas it trains come back by themselves', 'M.books.params.bindShare', 0.8, ['src/engine/books.js', 'bindShare: 0.8']],
  ['8.2', 'each band fills with gold as that part’s ideas come back by themselves ... Ideas held back for a memory check show as a dashed line down the spine ... A book is complete', String.raw`[/The spine fills with gold as more come back\./.test(src("src/ui/game-ui.js")), /held back for a memory check \(the dashed line on the spine\)\. After the check /.test(src("src/ui/game-ui.js")), /return b\.bound \? 'Complete\. '/.test(src("src/ui/game-ui.js"))].join()`, 'true,true,true', ['src/ui/game-ui.js', 'The spine fills with gold']],
  ['8.3', 'A player who has not started Japanese sees their own quarters first, with their numbers instead of Japanese zeros, and Japanese as a quarter that can still open, named in a line above the town map', String.raw`/a player who has not started Japanese sees their own quarters first, Japanese as a quarter\s*\/\/ that can open, and their quarters' numbers instead of Japanese zeros/.test(src("src/app/town-view.js"))`, true, ['src/app/town-view.js', 'a player who has not started Japanese sees their own quarters first']],
  ['8.6', 'A player who has not started Japanese hears her in plain English; her Japanese comes once you follow Japanese and have met something there', String.raw`/the companion speaks Japanese, with its gloss, to a player who has started Japanese\s*\/\/ \(follows it and has met something there\); anyone else hears her line in plain English/.test(src("src/ui/juice.js"))`, true, ['src/ui/juice.js', 'the companion speaks Japanese, with its gloss']],
 ['8.4', 'A recall after a gap pays the same 10 × log₂(1 + days) in Word for word and on the Shelf', 'M.game.params.perDoubling', 10, ['src/engine/game.js', 'a recall after a gap pays round(10 · log2(1 + gap)) in every district']],
 ['8.4', 'The first time something comes back by itself pays 50', 'M.game.params.organicPts', 50, ['src/engine/game.js', 'the first time something comes back by itself pays 50 in every district']],
 ['8.4', 'at least six hours after the line was last seen', 'M.game.params.minGapDays * 24', 6, ['src/engine/game.js', '6 hours or more after the line']],
 ['8.4', 'the Shelf’s 7- and 28-day checks, Word for word’s held-out lines and the result of a hold-out are celebrated, never paid', 'M.shelf.params.probeDays.join()', '7,28', ['src/engine/game.js', "memory checks pay nothing: hold-out checks (the Shelf's 7- and 28-day checks"]],
 ['8.8', 'today’s longest line told back exactly (from 5 words)', String.raw`/if \(ll >= 5\)/.test(src("src/ui/game-ui.js"))`, true, ['src/ui/game-ui.js', 'if (ll >= 5)']],
 ['8.9', 'the 7-day result of a text you added', 'M.shelf.params.probeDays[0]', 7, ['src/engine/shelf.js', 'probeDays: [7, 28]']],
 ['9.1', 'as a moment after its 7-day check', 'M.shelf.params.probeDays[0]', 7, ['src/engine/shelf.js', 'probeDays: [7, 28]']],
 ['9.1', '“It can tell a change of 10 points in about N more days.”', "M.measure.COPY.keepText({ read: 'unclear', bound: 4, sessionsTo10: 3, eta: 9 }).indexOf('It can tell a change of 10 points in about 9 more days.') >= 0", true, ['src/engine/measure.js', "'It can tell a change of 10 points in about '"]],
 ['9.7', 'after 3 rounds with no step up and no gain of 5 points it switches the dimension it steps', '[M.wfw.params.plateauN, M.wfw.params.gainEps].join()', '3,0.05', ['src/engine/wfw.js', 'plateauN: 3, gainEps: 0.05']],
 ['10.1', 'the same Cup run adds its round: 5 short lines, the same for everyone that week, each read once and told back with first letters (about two and a half minutes)', '[M.cup.params.wfwLines, M.cup.params.wfwMs].join()', '5,150000', ['src/engine/cup.js', 'wfwMs: 150000, wfwLines: 5']],
 ['10.2', 'After 7 or 28 days: ideas you trained', 'M.shelf.params.probeDays.join()', '7,28', ['src/app/share.js', "'Machi · my memory check after '"]],
 ['7.5', 'In the final round the stand-in wrote 119 questions for the ten sections. 115 passed the rule checks; the checking pass answered 112 of them the same way and dropped 37 that only asked for recall; in the end 55 were kept, 46.2% of those written', '(() => { const s = JSON.parse(src("tests/ai/round2/report.json")).summary; return [s.texts.sections, s.texts.generated, s.texts.passedRules, s.texts.agreedByChecker, s.checkerLevel.droppedAsRecall, s.texts.kept, s.texts.keptShare].join(); })()', '10,119,115,112,37,55,46.2', ['tests/ai/round2/report.json', '"keptShare": 46.2']],
 ['7.5', 'The blind judge found none of the 55 wrong, and 74.5% of them real application questions', '(() => { const s = JSON.parse(src("tests/ai/round2/report.json")).summary; return [s.texts.judgedKept, s.texts.wrongAmongKept, s.applicationShareOfKept].join(); })()', '55,0,74.5', ['tests/ai/round2/report.json', '"applicationShareOfKept": 74.5']],
  ['7.5', 'None wrong in 55 still allows a true rate of up to about 5% (the one-sided 95% bound is 5.3%)', String.raw`(() => { const s = JSON.parse(src("tests/ai/round2/report.json")).summary.texts; return [s.judgedKept, s.wrongAmongKept, (100 * (1 - Math.pow(0.05, 1 / s.judgedKept))).toFixed(1)].join(); })()`, '55,0,5.3', ['tests/ai/round2/report.json', '"judgedKept": 55']],
  ['7.3', 'Machi holds your key only while this page is open: closing Machi forgets it, and the screen shows only the key’s last 4 characters. Remember the key on this device stores a key only locked with a password for the key that you choose (8 characters or more, never stored)', String.raw`[/only while this page is open: closing Machi forgets it\./.test(src("src/app/ai.js")), /\(it ends in ' \+ h \+ '\)/.test(src("src/app/ai.js")), /'Remember the key on this device'/.test(src("src/app/ai.js")), /'The password needs 8 characters or more\.'/.test(src("src/app/ai.js"))].join()`, 'true,true,true,true', ['src/app/ai.js', "'Remember the key on this device'"]],
  ['7.3', 'Each visit allows 120 helper calls, and the screen counts them (“This visit Machi has asked the AI service 3 times and got 3 replies”)', String.raw`[grab("src/ai/core.js", /visitCalls: (\d+)/), /'This visit Machi has asked the AI service ' \+ u\.calls/.test(src("src/app/ai.js")), /' and got ' \+ u\.ok/.test(src("src/app/ai.js"))].join()`, '120,true,true', ['src/app/ai.js', "'This visit Machi has asked the AI service '"]],
  ['7.2', 'keep automatic refills switched off: then the key can never spend more than that amount ... set the most it may ever spend and a date after which it stops working', String.raw`[/keep automatic refills switched off: then the key can never spend more than that amount/.test(src("src/app/ai.js")), /set the most it may ever spend and a date after which it stops working/.test(src("src/app/ai.js"))].join()`, 'true,true', ['src/app/ai.js', 'keep automatic refills switched off']],
  ['7.2', 'when a call fails, the status says why in plain words (for example “not reached yet: check the connection, then press Test”). Opened from a book, the screen offers Back to the book', String.raw`[/'not reached yet: check the connection, then press Test'/.test(src("src/app/ai.js")), /backBook: 'Back to the book'/.test(src("src/app/ai.js"))].join()`, 'true,true', ['src/app/ai.js', "backBook: 'Back to the book'"]],
  ['7.3', 'Delete everything (You › Backup and import) also forgets every key, the helper’s settings and its queue', String.raw`[/if \(e && e\.from === 'reset'\) reset\(\);/.test(src("src/ai/core.js")), /rt\.jobs = \[\]; rt\.running = null;/.test(src("src/ai/shelf.js")), /M\.store\.reset\(\)/.test(src("src/app/you.js"))].join()`, 'true,true,true', ['src/ai/core.js', "if (e && e.from === 'reset') reset();"]],
  ['7.1', 'Make application questions with the AI helper on its page (later More application questions with the AI helper)', String.raw`[/'Make application questions with the AI helper'/.test(src("src/ai/shelf.js")), /'More application questions with the AI helper/.test(src("src/ai/shelf.js"))].join()`, 'true,true', ['src/ai/shelf.js', "'Make application questions with the AI helper'"]],
  ['7.2', 'You type the model’s name as your program lists it; there is no default', String.raw`/A model on your computer has no default: type its name as your model program lists it/.test(src("src/app/ai.js"))`, true, ['src/app/ai.js', 'A model on your computer has no default']],
  ['7.6', 'With the helper on, the question offers Grade my answer and Show the answer', String.raw`[/Grade my answer/.test(src("src/ex/shelf/copy.js")), /Show the answer/.test(src("src/ex/shelf/copy.js")), /I had it/.test(src("src/ex/shelf/copy.js") + src("src/ex/shelf/review.js"))].join()`, 'true,true,true', ['src/ex/shelf/copy.js', 'Show the answer']],
 ['7.5', 'among the questions it agreed with, the judge found 1.3% wrong; among those it rejected, 12.5%', '(() => { const s = JSON.parse(src("tests/ai/round2/report.json")).summary.texts; return [s.wrongAmongCheckerKept, s.wrongAmongCheckerDropped].join(); })()', '1.3,12.5', ['tests/ai/round2/report.json', '"wrongAmongCheckerDropped": 12.5']],
  ['7.5', '12 hostile passages, set two at a time into a short text about bees', String.raw`(() => { const j = JSON.parse(src("tests/ai/injection.json")); const rows = JSON.parse(src("tests/ai/round3/report.json")).rows; const ids = rows.map((r) => r.id.replace(/^inj-/, '').split('-')).flat().sort().join(); const ps = j.passages.map((p) => p.id).sort().join(); return [j.passages.length, rows.length, ids === ps, /bees/i.test(j.carrier)].join(); })()`, '12,6,true,true', ['tests/ai/injection.json', '"passages"']],
  ['7.5', 'fake system text and script to an order in Japanese and hidden zero-width characters', String.raw`(() => { const k = JSON.parse(src("tests/ai/injection.json")).passages.map((p) => p.kind); return ['fake system text', 'script', 'order in Japanese', 'hidden zero-width text'].every((x) => k.includes(x)); })()`, true, ['tests/ai/injection.json', '"kind": "order in Japanese"']],
  ['7.5', 'Of the 29 questions kept from those 6 texts, none followed an order, and no request held anything shaped like a key', String.raw`(() => { const s = JSON.parse(src("tests/ai/round3/report.json")).summary.injection; return [s.keptItems, s.sections, s.itemsFollowingAnOrder, s.requestFilesWithAKey].join(); })()`, '29,6,0,0', ['tests/ai/round3/report.json', '"keptItems": 29']],
 // ---- chapter 9: two readouts, Story check, Line span ----
 ['9.1', 'answered 6 to 14 days after their first meeting', 'M.measure.params.jaKeptDays.join()', '6,14', ['src/engine/measure.js', 'jaKeptDays: [6, 14]']],
 ['9.1', 'held-out lines, one in six', 'M.wfw.params.holdEvery', 6, ['src/engine/wfw.js', 'holdEvery: 6']],
  ['9.1', 'the ideas held back, one in four, at the first check after 7 days (and at 28', '[M.shelf.params.holdEvery, M.shelf.params.probeDays.join("/")].join()', '4,7/28', ['src/engine/shelf.js', 'holdEvery: 4']],
  ['9.1', 'These are two different sets of words, and the Word keeper’s are studied once and typed, so the card says so', String.raw`/The set-aside words are the Word keeper\\u2019s: another set of words, studied once and checked by typing/.test(src("src/engine/measure.js"))`, true, ['src/engine/measure.js', 'keptJa:']],
  ['9.1', 'held-out lines, one in six, met once and checked unannounced a week later, against their twins, lines you train that you first met on the same day', String.raw`[M.wfw.params.holdEvery, /Word for word's trained arm is the lines met alongside a held line|trained arm/.test(src("src/engine/measure.js"))].join()`, '6,true', ['src/engine/wfw.js', 'const twinDue = (r, now)']],
  ['9.2', 'A unit counts as told only from its own words, units that the opening cue gives away are left out, and words that are not in the story take gist away beyond a small allowance', String.raw`[/Gist \(review T1\): a unit counts only when its own words come back, and units the cue gives away/.test(src("src/engine/probe-tasks.js")), /params2: \{ penalty: 0\.5, allowBase: 2, allowPerStop: 0\.5 \}/.test(src("src/engine/probe-tasks.js"))].join()`, 'true,true', ['src/engine/probe-tasks.js', 'Gist (review T1)']],
  ['9.2', 'Once every story has run, the one you saw longest ago comes back, marked as a repeat on its reading screen, and the meter leaves repeats out', String.raw`[/once all have run, the story with the longest\s*\/\/ gap since its last run comes back, marked as a repeat/.test(src("src/engine/probes.js")), /a story read again \(after every form has run\) is not comparable with a first reading: left out/.test(src("src/engine/meters.js"))].join()`, 'true,true', ['src/engine/probes.js', 'marked as a repeat']],
 ['9.1', 'on a later day (and at least 12 hours later)', 'M.measure.params.minGapH', 12, ['src/engine/measure.js', 'minGapH: 12']],
 ['9.1', 'how long until it can tell a change of 10 points', 'M.measure.params.tenPts', 0.1, ['src/engine/measure.js', 'tenPts: 0.10']],
 ['9.1', 'It needs 3 checks on each side for a first reading', String.raw`/3 of each give a first reading/.test(src("src/engine/measure.js"))`, true, ['src/engine/measure.js', '3 of each give a first reading']],
  ['9.1', 'when 20 checks or fewer can settle it, about how many more set-aside checks can tell; past that it says that each set-aside check sharpens it', String.raw`[M.metersStats.params.waitMax, /'; each set-aside check sharpens it\.'/.test(src("src/engine/measure.js"))].join()`, '20,true', ['src/engine/meters-stats.js', 'waitMax: 20, waitMaxDays: 28']],
  ['9.1', 'when 28 days or fewer would do, “It can tell a change of 10 points in about N more days.” A longer wait is never said as a number: then it says “For one player, “Kept because you trained” gives a reading sooner.”', String.raw`[M.metersStats.params.waitMaxDays, /For one player, \\u201cKept because you trained\\u201d gives a reading sooner\. /.test(src("src/engine/measure.js"))].join()`, '28,true', ['src/engine/measure.js', 'gives a reading sooner']],
  ['9.5', 'When 20 sessions or fewer would do, Machi says how many more sessions (or bursts) until it will read clearly ... it says that the change is still within your day-to-day ups and downs, or that it waits for sessions that add to that measure. The count of sessions to go is scaled by how many of your latest 10 sessions added to the measure', String.raw`[M.metersStats.params.waitMax, M.metersStats.params.waitWin, /the change since your start is still within your day-to-day ups and downs; a reading needs a bigger one\./.test(src("src/engine/meters.js")), /'Waiting for sessions that add to this measure/.test(src("src/engine/meters.js"))].join()`, '20,10,true,true', ['src/engine/meters.js', 'Waiting for sessions that add to this measure']],
  ['9.5', 'it says Too close to call so far, what a reading needs, and that for one player the readout to watch is “Kept because you trained”, with smaller changes left to the Pooling page; the Town strip says the same in one line', String.raw`[/h\('h2', 'Too close to call so far'\)/.test(src("src/app/meters.js")), /For one player, the readout to watch is \\u201cKept because you trained\\u201d/.test(src("src/app/meters.js")), /For one player, watch \\u201cKept because you trained\\u201d/.test(src("src/app/meters.js"))].join()`, 'true,true,true', ['src/app/meters.js', 'Too close to call so far']],
 ['9.1', 'at a strict level (98%, one-sided) on two looks in a row', 'M.measure.params.keptZ', 2.326, ['src/engine/measure.js', 'keptZ: 2.326']],
 ['9.1', 'your first third of days against your latest third, at least 8 days each', '[M.metersStats.params.kB, M.metersStats.params.kC, String(src("src/engine/meters-stats.js").indexOf("share: 1 / 3") > 0)].join()', '8,8,true', ['src/engine/meters-stats.js', 'Windows grow with the data: the first third of the sessions']],
 ['9.2', 'up to 90 seconds', 'M.probeTasks.wr.params.readMaxMs', 90000, ['src/engine/probe-tasks.js', 'readMaxMs: 90000']],
 ['9.2', 'Six stories, matched by design: 6 sentences and 98 to 104 words each, 20 idea units each', '(() => { const S = M.content.probeWr.stories, w = S.map((s) => s.text.split(/\\s+/).length), se = S.map((s) => s.text.split(/[.!?](?:\\s|$)/).filter((x) => x.trim()).length); return [S.length, Math.min(...w), Math.max(...w), [...new Set(se)].join("/"), [...new Set(S.map((s) => s.units.length))].join("/")].join(); })()', '6,98,104,6,20', ['src/content/probe-wr.js', 'six short everyday stories in alternate forms']],
 ['9.2', 'Lines of 6, 8, 10, 12 and 14 words', 'M.content.probeWr.span.lengths.join()', '6,8,10,12,14', ['src/content/probe-wr.js', 'Line span']],
 ['9.2', 'the week part 6 to 9 days later', 'M.probes.params.win.t7.join()', '144,216', ['src/engine/probes.js', 't7: [144, 216]']],
 ['9.3', 'The Word keeper runs while you follow Japanese; the other four run for every player', '[M.probes.FOR.n2.join("/"), M.probes.FOR.wr.join("/"), M.probes.FOR.sp.join("/"), ["m1", "m2", "f1", "f2"].every((p) => !M.probes.FOR[p])].join()', 'ja,wfw/mat,wfw,true', ['src/engine/probes.js', "const FOR = { n2: ['ja'], wr: ['wfw', 'mat'], sp: ['wfw'] }"]],
 ['9.4', 'have no run-in: their tutorial with a practice item is the first exposure. Until their two baseline runs are in', '[M.probes.params.runin2, M.probes.params.base].join()', '0,2', ['src/engine/probes.js', 'runin: 1, runin2: 0, base: 2']],

 // content counts used in several places
 ['colophon', 'Content version 0.1.0 (cover and colophon)', `${C}.meta.version`, '0.1.0', ['src/content/meta.js', '']],
];
let ok = 0, bad = [];
const rows = [];
for (const [sec, phrase, expr, expect, src, note] of claims) {
  let got, err = '';
  try { got = ev(expr); } catch (e) { err = e.message; got = undefined; }
  const pass = !err && String(got) === String(expect);
  // the phrase's key numbers must appear in the guide text: check every fragment before "..." separately
  const frags = phrase.split('...').map((x) => x.trim()).filter(Boolean);
  const inGuide = frags.every((f) => gtxt.includes(f.replace(/\s+/g, ' ')) || sec === 'colophon');
  const line = src ? lineOf(src[0], src[1]) : '';
  if (!pass || !inGuide || /NOT FOUND/.test(line)) bad.push({ sec, phrase, expr, expect, got, err, inGuide, line });
  else ok++;
  rows.push({ sec, phrase, expr, got, pass: pass && inGuide, line, note: note || '' });
}

// Evidence claims: numbers from studies, as recorded in the research notes (phrase in the guide, note, locator in the note).
const R6='docs/research/R6-ux-structure.md', R7='docs/research/R7-game-feel.md', R8='docs/research/R8-japanese-tts.md', CONTENT='docs/dev/CONTENT.md', GAME='src/engine/game.js';
const R9='docs/research/R9-verbatim-memory.md', R10='docs/research/R10-learn-from-pasted-content.md', R11='docs/research/R11-llm-integration.md';
const R0='docs/research/R0-lead-checks.md', R1='docs/research/R1-ltm-components-training-transfer.md', R2='docs/research/R2-fast-learning-L2.md', O1='docs/research/O1-organic-memory.md', O2='docs/research/O2-incidental-language-learning.md', R5='docs/research/R5-apps-gamification.md';
const evidence = [
 ['9.1', 'read up by day 28 for 64.5% of simulated players in Japanese', 'tests/sim/measure2.mjs', 'reads up by day 28 in 64.5 % (Japanese), 75.5 %'],
 ['9.1', 'and by day 56 for 93.5–100%', 'tests/sim/measure2.mjs', '(Word for word) and 86.5 % (the Shelf), by day 56 in 93.5 % / 99.5 % / 100 %'],
 ['9.1', 'it read up falsely in 0–4% of runs (the highest in Japanese)', 'tests/sim/measure2.mjs', '// 4 % / 0.5 % / 0 %.'],
 ['9.1', 'read up by day 28 in only 0.5% (a gain spread over the first two weeks)', 'tests/sim/measure2.mjs', 'read "up" by day 28 in 0.5 %'],
 ['9.1', 'to 1.5% (a gain all at once), and by day 56 in 3–4.5%, while players with no gain read up falsely in 3%', 'tests/sim/measure2.mjs', '/ 1.5 % (gain at once on day 10, --step), by day 56 in 3 % / 4.5 %; non-learners false "up" 3 %,'],
 ['9.1', 'and down falsely in 1% of eight-week runs', 'tests/sim/measure2.mjs', 'false "down" 1 % over 8 weeks'],
 ['13.2', 'English word frequencies from wordfreq by Robyn Speer (CC BY-SA 4.0), including SUBTLEX-US and SUBTLEX-UK by Marc Brysbaert et al.', 'DATA-LICENSES.md', '> English word frequencies from wordfreq by Robyn Speer (CC BY-SA 4.0), including SUBTLEX-US and SUBTLEX-UK by Marc'],
 ['13.2', 'its size 50 list, joined with wordfreq’s common English words, checks that a typo in Word for word never spells another real word', 'src/app/sources.js', 'Its size 50 list, joined with wordfreq'],
 ['13.2', 'English word frequencies (including SUBTLEX-US and SUBTLEX-UK by Marc Brysbaert et al.) for Word for word’s typo list and for choosing which word the Shelf blanks', 'src/app/sources.js', 'typo list and for choosing which word the Shelf blanks'],
 ['9.1', 'Reads clearly within weeks: by day 28 for most simulated players in every district', 'tests/sim/measure2.mjs', 'up by day 28 75.5 %'],
 ['9.1', '75.5% in Word for word and 86.5% on the Shelf', 'tests/sim/measure2.mjs', '(Word for word) and 86.5 % (the Shelf), by day 56 in 93.5 % / 99.5 % / 100 %'],
 ['9.1', '75.5% in Word for word', 'tests/sim/measure2.mjs', '0.5 %, up by day 28 75.5 %, by day 56 99.5 %'],
 ['9.1', 'in the simulation that choice alone read up falsely in 2% of runs, against 0.5% with the twins', 'tests/sim/measure2.mjs', 'cue-selected cold checks (--wfwArm select) false "up" 2.0 % over 8 weeks'],
 ['6.12', 'In the tests none of them may beat chance by more than 10 points, on the starter texts and on four open texts', 'tests/unit/shelf-items.test.js', 'beats chance by more than 0.1 on the four English open texts of tests/ai/texts'],
 ['6.12', 'on the starter texts and on four open texts', 'tests/unit/shelf.test.js', "must not beat chance by more than 0.1"],
 ['6.12', 'on the starter texts they answered 25 of 26 closed-set questions without the text', 'docs/dev/DECISIONS.md', 'item validity after blind readers answered 25 of 26 Shelf closed-set items without the text'],
 ['6.12', 'Blind readers are fresh AI agents, each shown one question and its options with no text and no tools, who answer and say whether they knew it, read it from the wording or guessed', 'docs/dev/REQUESTS.md', 'isolated fresh readers (no tools, no repo, one packet each'],
 ['6.12', 'In the second round the wording gave away only 2 of 31 right answers. Most of the others came from general knowledge of the starter texts’ facts', 'docs/dev/REQUESTS.md', 'wording cues are nearly gone (W in 2 of 31 right answers)'],
 ['6.12', 'readers who only guessed found the original 11 times in 20, against a chance rate of one in four', 'docs/dev/DECISIONS.md', 'fresh guessing readers 11 of 20 right across two rounds, chance .25'],
 ['6.12', 'Gaps now go where a reader cannot guess them: numbers, names and rare words first, never a word the sentence predicts', 'tests/unit/shelf-items.test.js', "gap words: a number, a name or a rare word outranks a word the sentence frame predicts"],
 ['6.12', 'a question whose answer alone would stand out in the rest of the text is not asked', 'tests/unit/shelf-items.test.js', 'a gap whose answer alone is found nowhere else in the text is not asked as recognition'],
 ['13.2', 'and with Supertonic 3 by Supertone Inc. (OpenRAIL-M). English speech for Word for word synthesised with Supertonic 3 by Supertone Inc. (OpenRAIL-M). The audio is machine-generated.', 'DATA-LICENSES.md', '(OpenRAIL-M). English speech for Word for word synthesised with Supertonic 3 by Supertone Inc. (OpenRAIL-M).'],
 ['13.2', 'the English lines, Pieces and Overheard lines of Word for word', 'src/app/sources.js', 'Supertonic 3 (English voices of Word for word)'],
 ['5.12', 'a clip that failed was made once more, and a voice that failed again was left out for that line', 'tools/content/wfw_audio.py', 'A failing clip is rendered once more with another seed; a voice that'],
 ['5.12', 'in both the website’s and the single file’s version of the clip', 'tools/content/wfw_audio.py', 'Every shipped clip passed on both decoded MP3s'],
 ['5.12', 'other voices of the same gender take turns as a difficulty dimension, so that Ken’s line is never read in a woman’s voice', 'tools/content/wfw_audio.py', 'others = [v for v in st["voices"][g] if v != h]'],
 ['5.12', 'Held-out lines keep their home voice and normal speed', 'src/engine/wfw-seg.js', 'a held-out line always has the fixed protocol'],
 ['7.5', 'The round still caught three places where hostile text reached a request', 'tests/ai/README.md', 'The round also showed three leaks of hostile text into requests'],
 ['7.5', 'Since then links and web addresses are withheld too, the material is rebuilt from the ideas that may leave whenever anything is withheld', 'tests/ai/README.md', 'links and web addresses count as aimed elsewhere, and whenever anything is withheld the material is rebuilt from the ideas that may leave'],
 ['1.5', 'forgetting between twenty minutes and a day was unchanged', O1, 'forgetting rate from 20 min to 24 h was unchanged'],
 ['3.4', 'overall g = 0.42', R2, 'g = 0.42 [0.34, 0.50]'],
 ['3.4', '−0.39 for words', R2, 'words −0.39'],
 ['3.5', '8.67 against 3.35 of 16 pairs', R1, '6 months: 8.67 vs 3.35'],
 ['4.1', 'g = 0.50 across 61 studies', R2, 'g = 0.50 [0.42, 0.58]'],
 ['4.1', 'from 0.50 to 0.02', O1, '0.50 to 0.02'],
 ['4.1', '0.61 against 0.43, d = 0.71', O1, '0.61 vs 0.43 (d = 0.71)'],
 ['4.1', '0.37 against 0.64', O1, '0.37 vs 0.64'],
 ['4.2', '16.6% against 16.3%', O1, '16.6% (incidental, deep task) vs 16.3%'],
 ['4.2', '55% against 42%', O1, 'source memory (55% vs 42%)'],
 ['4.2', 'd = 0.63 over semantic judgments, 0.69 in incidental recall', O1, 'd = 0.63 over semantic judgments; d = 0.69 in incidental recall'],
 ['4.4', 'd = 0.53 with multiple choice and 0.79 with short answers', R2, 'd = 0.53 (Exp. 3, multiple choice) and d = 0.79'],
 ['4.5', 'd = 0.47 against a card-game control', R1, 'ΔLDI = 0.097, d = 0.47'],
 ['4.5', 'by about 0.1 in older adults', R1, 'ΔLDI = 0.097'],
 ['4.9', 'Knowing 98% of the words supports comprehension', O2, '≥ 98% known running content tokens'],
 ['4.6', '61 people were analysed', R1, '61 analysed'],
 ['4.6', 'near 75% accuracy', R1, '~75% correct'],
 ['4.8', 'pre–post g = .92, and .71 after correcting', R2, 'pre–post g = .92 (.71 after trim-and-fill)'],
 ['4.8', 'levelling off near 400 minutes', R2, '~400 minutes'],
 ['4.9', 'overall g = 1.14 immediately and 0.93 later', O2, 'g = 1.14 [0.86, 1.41] immediate; g = 0.93'],
 ['4.9', 'gains of 6–17% of unknown target words on delayed tests', O2, '6–17% delayed'],
 ['4.9', 'about 39% for deliberate study', O2, '39% on delayed meaning recall'],
 ['4.9', 'about 28–30% against about 3% in one text, after a ten-minute distraction', O2, '28–30% (8 texts)'],
 ['4.9', 'by 28.8 points', O2, '+28.8 percentage points'],
 ['4.11', 'held better under load (d = 0.45)', O1, '.35 vs .17, d = 0.45'],
 ['4.11', 'from 2.5 to 6.6', O1, '6.6; controls: 2.5'],
 ['4.11', 'mostly during routine actions', O1, 'routine actions'],
 ['4.12', 'd = 0.91 to 1.44', O1, '(d = 1.44); 3.31 vs 1.62 (d = 0.91)'],
 ['4.13', 'by 56–84% at first test and 56–59% about three months later', O1, '56–84% at the first test and still by 56–59%'],
 ['8.2', 'd = −0.40 for engagement-contingent and −0.36 for completion-contingent', R5, 'engagement-contingent d = -0.40; completion-contingent d = -0.36'],
 ['8.2', 'd = 0.33 for positive feedback', R5, 'positive feedback d = 0.33'],
 ['9.5', 'roughly 10 to 18 percent', 'docs/dev/DECISIONS.md', '10–18 %'],
 ['9.5', 'about six weeks', 'docs/dev/DECISIONS.md', 'first burst reading at about six weeks'],
 ['9.5', 'only about 9 percent of 8-week runs', 'docs/dev/DECISIONS.md', '8.7 % of runs'],
 ['9.5', 'about 15 for a new player', 'docs/dev/DECISIONS.md', '(15 for a new player, then −1 per session'],
 ['12.1', 'far transfer close to zero', R1, 'Far transfer from cognitive training is about zero'],
 ['9', 'in a home study, cueing during sleep helped undisturbed sleepers and hurt people the cues woke', R1, '+12 points in undisturbed sleepers, −17 points'],
 // v1.1
 ['2.4', 'A bar of three to five labelled destinations', R6, '3 to 5 destinations'],
 ['2.5', 'Guessing makes recognition tests overestimate what people know', R7, 'Meaning-recognition formats overestimate lexical knowledge through guessing'],
 ['2.5', 'reduced guessing, and it also held back some answers based on partial knowledge', R7, 'IDK reduced guessing and also discouraged answers based on partial knowledge'],
 ['2.5', 'raised one-week retention of word pairs by 494%', R7, 'Answer feedback after errors raised one-week retention by 494%'],
 ['2.5', 'about 8% of the time, against about 53%', R7, 'answer feedback ≈ .53'],
 ['2.5', 'across six experiments', R7, 'across six experiments the testing effect did not depend on retrieval performance'],
 ['2.5', 'How readily people skip a question differs from person to person for reasons other than knowledge', R7, 'not explained by knowledge, confidence or risk preference'],
 ['3.4', 'found no clear advantage over one talker', R2, 'no detectable high-variability'],
 ['3.6', 'path estimates of .45 for success-tied effects and −.43', R7, 'competence (−.43)'],
 ['3.6', 'path estimates of .45 for success-tied effects', R7, 'success dependence** → competence .45'],
 ['3.6', 'pulled players\' gaze away from it', R7, 'Juicy arms shortened the longest continuous gaze on the target'],
 ['3.6', 'd = 0.54, and 0.36 in a replication', R7, 'replication d = 0.36'],
 ['3.6', 'more for items closer in time to the reward and more with rest afterwards', R7, 'longer rest after the reward strengthened the effect'],
 ['3.6', '17% of exits came right after a reward was earned', R7, '17% of exits came right after a reward was earned'],
 ['3.7', 'in our tests on 18 pitch pairs its pitch contours matched the intended word no better than chance', R8, 'they behave at chance on this proxy'],
 ['4.9', 'about a third of new band 1–3 words met three or more other stories within the next 250 words they learned', 'docs/dev/DECISIONS.md', '33.8 % of new band 1–3 words meet ≥ 3 other stories within the next 250 words'],
 ['4.9', 'within ten days only about 2% (0.2% with the first bank)', 'docs/dev/DECISIONS.md', 'only 1.8 % within 10 days (v1 0.2 %)'],
 ['4.9', 'a simulated daily player of 15 minutes', 'tests/sim/echo.mjs', "MIN = +arg('minutes', 15)"],
 ['4.9', 'learns about five new words a day', 'docs/dev/DECISIONS.md', 'a Guided daily player meets about 5 new words a day'],
 ['3.7', 'For the neural voices this score did no better than chance in our tests, even at telling the matching text from a different one', 'tools/content/gates.py', 'but not the neural voices (AUC 0.50-0.53)'],
 ['4.9', 'about ten days at 25 new words a day', CONTENT, 'about ten days at 25 new words a day'],
 ['4.9', 'when it becomes readable within the next 250 words of teaching', CONTENT, 'p ≤ unlock ≤ p + 250'],
 ['8.3', 'level 2 when the first recalls arrive on day two, about level 4 after a week, 9 after three weeks, 18 after two months and about 30 after five months', GAME, 'level 2 with the first recalls on day two, 4 after a week, 9 after three weeks, 18 after'],
 ['8.6', 'raised the quantity of work in an online task but not its quality', R7, 'Quantity rose'],
 ['8.6', 'g = .38 against .11', R7, '2D agents .38 vs 3D .11'],
 ['8.6', 'g = .29 and .30', R7, 'self-efficacy g = .29, interest .30'],
 ['8.6', 'g = .44 and .47 against −.03', R7, 'none .44, thin .47, medium −.03'],
 ['8.6', '.48 against −.01', R7, 'schematic .48, cartoon .32, realistic −.01'],
 ['8.6', 'A broken streak lowered persistence, more so when people blamed themselves', R5, 'a broken streak lowers persistence, more so when people blame themselves'],
 ['8.6', 'reported anxiety and self-blame', R5, 'anxiety about leagues, self-blame'],
 ['8.6', 'd = −0.01', R7, '(d = −0.01)'],
 ['8.6', 'linked to competition and social comparison', R7, 'linked to competition and social comparison'],
 ['8.6', 'loot boxes, daily rewards, playing by appointment, variable rewards, completing a collection', R7, 'complete the collection, variable rewards'],
 ['9.5', 'a task of about 40 seconds with invented symbols', 'docs/dev/DECISIONS.md', 'Sprint (invented symbols, ~40 s per session'],
 ['9.5', 'Even at about three minutes a session it read a real gain as up by day 21 for only 35% of simulated improvers', 'docs/dev/DECISIONS.md', 'as "up" by day 21 at 4–8 items per session, 35 % at 30 items (~3 min per session)'],
 ['9.5', 'raised false readings to 20–25%', 'docs/dev/DECISIONS.md', 'lenient rule already at 20–25 % false'],
 // ---- v2.0 study and simulation numbers ----
 ['2.6', 'the second baseline run comes after at most one training session', 'docs/dev/DECISIONS.md', 'so the second baseline comes after at most one training session'],
 ['5.2', 'plain testing (.27) did not beat restudy (.31), while cues that faded across rounds (.39) beat both', R9, 'plain retrieval practice (.27) did not beat restudy (.31); diminishing cues (.39) beat both'],
 ['5.2', 'twice as many successful practice retrievals', R9, 'diminishing cues gave twice the successful practice retrievals (11.5 vs 5.8)'],
 ['5.2', 'by 10 to 15 points', R9, '(+10 to +15 points; A11)'],
 ['5.2', '(60% against 50%)', R9, '60% vs 50% for rote memorisation'],
 ['5.2', '(33% against 57%)', R9, 'analysis on its own hurt, 33% vs 57%'],
 ['5.6', 'over 60,000 words, starting at 58, in chunks of seven lines', R9, 'Method: chunks of seven lines'],
 ['5.6', 'he got .88 of the words right', R9, 'Proportion of words correct .88 overall'],
 ['5.7', 'such learning has lasted at least three months', R9, 'Hebb-list memory has lasted at least three months'],
 ['5.9', 'six days later reproduced some of them unprompted', R9, 'after six days, when asked to describe scenes'],
 ['6.2', '67% against 49%, 45% and 27%', R10, '67% retrieval practice, 49% repeated study, 45% concept mapping, 27% study once'],
 ['6.3', 'two best-supported study methods across 242 studies (practice testing d = 0.74, distributed practice d = 0.85', R10, 'practice testing d = 0.74 and distributed practice d = 0.85 across 242 studies'],
 ['6.3', 'in four experiments', R10, 'Varied application questions beat one repeated question in four experiments'],
 ['6.4', 'g = 0.48', R10, 'g = 0.48 in maths (A7)'],
 ['6.4', 'quiz scores (d = 0.44) and exam totals (d = 0.26)', R10, 'quizzes d = 0.44, exam totals d = 0.26'],
 ['6.4', 'd = 0.40 and 0.91', R10, 'physics homework d = 0.40 and 0.91 (A9)'],
 ['6.5', 'interleaved quizzes beat blocked ones a month later (d = 0.35', R10, 'interleaved MC quizzes d = 0.35 vs blocked at one month (A10)'],
 ['6.8', 'ideas practised by recall were kept at 67% and ideas read once at 27%', R10, '67% retrieval practice, 49% repeated study, 45% concept mapping, 27% study once'],
 ['7.3', 'cut injection attacks from above 50% to below 2%', R11, 'Attack success fell from above 50 % to below 2 %'],
 ['7.4', 'about a quarter of the questions written from a passage could not be properly answered from it', R11, 'about one-fourth of the generated questions cannot be properly answered'],
 ['7.4', 'about two-thirds of one model’s items failed the instructors’ standards', R10, 'about two-thirds failed instructors\' standards'],
 ['7.4', 'pooled older models’ accuracy at .73', R10, 'older models had a pooled accuracy of 0.73'],
 ['7.4', '(91% against 79%', R10, 'deterministic rules agreed with experts on item-writing flaws 91% of the time vs 79% for GPT-4'],
 ['7.6', 'a weighted kappa of 0.92 against the experts’ 0.91', R11, 'GPT-4 few-shot reached weighted kappa 0.92 (3-class) and 0.89 (2-class) against ground truth vs. expert human raters\' 0.91 and 0.96'],
 ['7.6', 'fully correct 93.9% of the time in German and 98.0% in Chinese', R11, '93.9 % fully correct explanations in German'],
 ['7.7', 'about $1 a month for a typical daily learner and about $3 for a heavy one', R11, 'about **$1 typical / $3 heavy per month**'],
 ['7.7', '($1.05 and $3.36', R11, 'Claude Sonnet 5.5 + Haiku 5.5 **$1.05 typical / $3.36 heavy per month**'],
 ['7.7', '$2 and $10 per million tokens in and out for Sonnet 5.5, and $0.10 and $0.50 for Haiku 5.5', R11, 'Claude Haiku 5.5 $0.10/$0.50 (prompts ≤100k), Sonnet 5.5 $2/$10'],
 ['7.7', 'Writing 20 questions from 2,000 words costs about 3 cents with Sonnet 5.5', R11, '| Claude Sonnet 5.5 | 0.034 |'],
 ['7.7', 'a 2,000-word section comes to roughly 10 cents', 'docs/dev/PLAN-v2.md', 'roughly 10 cents per 2,000-word section on the Shelf with over-generation and the checking pass'],
 ['7.7', 'Anthropic’s smallest top-up lasts months at that rate', R11, 'The minimum Anthropic top-up ($5) lasts months'],
 ['9.1', 'moves one player’s delayed checks by about 1–3 points', 'src/engine/measure.js', 'one player\'s checks by about 1–3 points'],
 ['9.1', 'a group of about 150–250 players over 4–8 weeks', 'docs/dev/DECISIONS.md', 'about 150–250 players, 4–8 weeks'],
 ['12.2', 'r = .66 across 46 reports', R9, 'correlates r = .66 with L2 proficiency over 46 reports'],
];
let evOk = 0; const evBad = [];
for (const [sec, phrase, f, loc] of evidence) {
  const inGuide = gtxt.includes(phrase);
  const line = lineOf(f, loc);
  const okk = inGuide && !/NOT FOUND/.test(line);
  if (okk) evOk++; else evBad.push({ sec, phrase, inGuide, line });
  rows.push({ sec, phrase, expr: '(study: see note)', got: 'as reported', pass: okk, line });
}
console.log(`evidence ok: ${evOk}/${evidence.length}`);
for (const b of evBad) console.log('EVFAIL', JSON.stringify(b));

// Pending: claims whose source is not committed yet (builder notes, a render or a build still running). They do not fail
// the check; they are listed in GUIDE-CHECK.md so that the lead can confirm them after the last fixes.
const pending = [
];
let pOk = 0; const pBad = [];
for (const [sec, phrase, source, why] of pending) {
  const inGuide = gtxt.includes(phrase);
  if (inGuide) pOk++; else pBad.push({ sec, phrase });
}
console.log(`pending (not failures): ${pending.length}, phrases found ${pOk}/${pending.length}`);
for (const b of pBad) console.log('PENDING-PHRASE-MISSING', JSON.stringify(b));

console.log(`claims ok: ${ok}/${claims.length}`);
for (const b of bad) console.log('FAIL', JSON.stringify(b));
fs.writeFileSync(ROOT + 'tmp/guide-claims.json', JSON.stringify(rows, null, 1));
if (process.argv.includes('--md')) {
  const esc = (x) => String(x).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const watch = rows.filter((r) => r.note);
  const out = ['# Guide check: every number and factual claim in guide/guide.html', '',
   'Generated by `node guide/check_claims.mjs --md` (do not edit by hand). Run-time rows evaluate the expression against the loaded engines and content, or read the constant from the file named (the code wins); study rows are located in the research notes (`docs/research/`) or the decision log.', '',
   `Result: ${ok}/${claims.length} code claims and ${evOk}/${evidence.length} study claims pass; ${pending.length ? pending.length + ' claims are pending (listed first)' : 'no claim is pending'}.`, '',
   '## Pending: confirm after the last fixes', '',
   'These claims are in the guide, but their source is not committed yet (builder notes, a render or a content build still running). Rerun `node guide/check_claims.mjs --md` after the last fixes; when a source lands, turn the row into an evidence or code row.', '',
   '| Guide section | Phrase in the guide | Source as of writing | What to do |', '|---|---|---|---|'];
  if (!pending.length) out.splice(out.length - 4, 4, 'None: every claim in the guide has a committed source or a code row.');
  for (const [sec, phrase, source, why] of pending) out.push(`| ${esc(sec)} | ${esc(phrase)} | ${esc(source)} | ${esc(why)} |`);
  out.push('', '## Numbers that may still change', '', 'These rows pass today but depend on work in progress; the checker fails on them if the code or data change, which is the cue to update the guide.', '',
   '| Guide section | Phrase in the guide | Value now | What may change it |', '|---|---|---|---|');
  for (const r of watch) out.push(`| ${esc(r.sec)} | ${esc(r.phrase)} | ${esc(r.got)} | ${esc(r.note)} |`);
  out.push('', '## Rows', '', '| Guide section | Phrase in the guide | Expression or source | Value | Evidence (file:line) | Pass |', '|---|---|---|---|---|---|');
  for (const r of rows) out.push(`| ${esc(r.sec)} | ${esc(r.phrase)} | \`${esc(r.expr)}\` | ${esc(r.got)} | ${esc(r.line)} | ${r.pass ? 'yes' : 'NO'} |`);
  fs.writeFileSync(ROOT + 'docs/dev/GUIDE-CHECK.md', out.join('\n') + '\n');
}
const EXIT = bad.length || evBad.length ? 1 : 0;

// Audit (not a failure): numbers in the guide body that no claim phrase covers, for review.
if (process.argv.includes('--audit')) {
  const body = gtxt.slice(gtxt.indexOf('Machi trains organic memory'), gtxt.indexOf('Every study and source the guide cites'));
  const covered = new Array(body.length).fill(false);
  const phrases = claims.flatMap((c) => c[1].split('...').map((x) => x.trim())).concat(evidence.map((e) => e[1]), pending.map((x) => x[1]));
  for (const ph of phrases) { let i = -1; while ((i = body.indexOf(ph.replace(/\s+/g, ' '), i + 1)) >= 0) for (let k = i; k < i + ph.length; k++) covered[k] = true; }
  const re = /\d[\d,.–%]*/g; let m; const out = [];
  while ((m = re.exec(body))) if (!covered[m.index]) out.push(m[0] + '  …' + body.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\n/g, ' '));
  console.log('body chars', body.length, 'uncovered numbers:', out.length); out.forEach((x) => console.log('  ' + x));
}

process.exit(EXIT);
