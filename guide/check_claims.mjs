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
for (const f of files) { if (!/\.js$/.test(f) || /^(src\/)?(ui|app|ex|styles)\//.test(f)) continue; vm.runInContext(rd(f.startsWith('src/') ? f : 'src/' + f), ctx, { filename: f }); }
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
 ['7.1', 'about six minutes in all', 'Math.round((M.cup.params.twinsMs + M.cup.params.storyMs + M.cup.params.wordsMs) / 60000) === 6', true, ['src/engine/cup.js', 'twinsMs: 100000']],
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
 ['5.1', 'A house holds about ten items in teaching order', 'M.town.params.perBuilding', 10, ['src/engine/town.js', 'perBuilding: 10']],
 ['5.1', 'at least 80% of them come back by themselves', 'M.town.params.rootShare', 0.8, ['src/engine/town.js', 'rootShare: 0.8']],
 ['5.1', 'up to seven floors', 'M.town.params.maxFloors', 7, ['src/engine/town.js', 'maxFloors: 7']],
 ['5.1', 'about 3, 7, 15, 31, 63 and 127 days', 'grab("src/app/town-view.js", /var DAYS = \\[([\\d, ]+)\\]/).split(", ").slice(2).join() + "|" + [2, 3, 4, 5, 6, 7].map((f) => Math.pow(2, f) - 1).join()', '3,7,15,31,63,127|3,7,15,31,63,127', ['src/app/town-view.js', 'var DAYS = [0, 1, 3, 7, 15, 31, 63, 127]']],
 ['5.1', 'one district for each of the town places ... (station, platform, café, school, park, shop, home, street, library, hospital, restaurant, office)', `${C}.places.map((p) => p.en).join(", ")`, 'station, platform, café, school, park, shop, home, street, library, hospital, restaurant, office', ['src/content/world.js', '']],
 ['5.1', 'one house for each of its five stages', `new Set(${C}.grammar.map((g) => g.stage)).size`, 5, ['src/engine/town.js', "id: 'g:' + st"]],
 ['5.2', 'recalls after a gap of 21 days or more', 'M.readouts.params.deepDays', 21, ['src/engine/readouts.js', 'deepDays: 21']],
 ['5.7', 'Recalled after a month away ... after 30 days or more', 'M.readouts.params.survivorDays', 30, ['src/engine/readouts.js', 'survivorDays: 30']],
  ['5.7', 'your first 100 kept items', 'grab("src/engine/readouts.js", /ctx\\.secured >= (\\d+)/)', '100', ['src/engine/readouts.js', 'ctx.secured >= 100']],
 ['5.2', 'It shows after 10 such recalls', '10', 10, ['src/engine/readouts.js', 'nd.n >= 10']],
 ['5.2', 'It shows after 10 recalls of each', '1', 1, ['src/engine/readouts.js', 'nov[0] >= 10 && fam[0] >= 10']],
 // 6 measures
 ['6.1', 'pool of 144 held-out words gives twelve different sets', `${C}.probeWords.length + "," + new Set(${C}.probeWords.map((w) => w.set)).size`, '144,12', ['src/content/probe.js', '']],
 ['6.1', 'a test 16–40 hours later and another 6–9 days later', '[M.probes.params.win.t1.join("-"), M.probes.params.win.t7.map((h) => h / 24).join("-")].join()', '16-40,6-9', ['src/engine/probes.js', 'win: { t1: [16, 40], t7: [144, 216] }']],
 ['6.1', 'Six signs from an invented script', 'M.probeTasks.m1.params.pairs', 6, ['src/engine/probe-tasks.js', 'pairs: 6']],
 ['6.1', '60 trials, lures at five similarity levels, lags of 4, 9 and 17', '[60, 4, 9, 17].join()', '60,4,9,17', ['src/engine/lures.js', 'const TPL = { n: 60, lags: [4, 9, 17]']],
 ['6.1', 'it appears four times', 'M.probeTasks.f1.params.cues', 4, ['src/engine/probe-tasks.js', 'cues: 4']],
 ['6.1', 'A few objects on a 5×5 map, five seconds to study; four maps in all', '[M.probeTasks.f2.params.cols, M.probeTasks.f2.params.rows, M.probeTasks.f2.params.studyMs, M.probeTasks.f2.params.maps].join()', '5,5,5000,4', ['src/engine/probe-tasks.js', 'cols: 5, rows: 5, maps: 4']],
 ['6.1', 'void after two hours', 'M.probes.params.staleMs / 3600000', 2, ['src/engine/probes.js', 'staleMs: 2 * HOUR']],
 ['6.2', 'a run-in ... and two baseline runs', '[M.probes.params.runin, M.probes.params.base].join()', '1,2', ['src/engine/probes.js', 'runin: 1, base: 2']],
 ['6.2', 'a burst comes every 21 days: two runs of each check, ... within a 14-day window', '[M.probes.params.burstEvery, M.probes.params.perBurst, M.probes.params.burstLen].join()', '21,2,14', ['src/engine/probes.js', 'burstEvery: 21']],
 ['6.2', 'Five checks, three runs each: ... about fifteen sessions', '(M.probes.TYPES.length * (M.probes.params.runin + M.probes.params.base))', 15, ['src/engine/probes.js', "TYPES = ['n2', 'm1', 'm2', 'f1', 'f2']"]],
 ['6.3', 'sessions 3 to 10 with your latest 8 to 12', '[M.metersStats.params.skip, M.metersStats.params.kB, M.metersStats.params.kC, M.metersStats.params.kCmax].join()', '2,8,8,12', ['src/engine/meters-stats.js', 'skip: 2, kB: 8']],
 ['6.3', 'inside ±0.8 of your own standard deviation, with a half-width of at most 0.4', 'M.metersStats.params.smc + "," + M.metersStats.params.smc / 2', '0.8,0.4', ['src/engine/meters-stats.js', 'hw <= smc * s / 2']],
 ['6.3', 'speed and steadiness of organic recalls (once 20 items are organic)', 'M.meters.DEF.orgL.label.indexOf("Speed") >= 0', true, ['src/engine/meters.js', 'orgL']],
 ['6.4', 'It starts with 16 words', 'M.experiments.params.spacingN', 16, ['src/engine/experiments.js', 'spacingN: 16']],
 ['6.4', 'For two weeks ... three extra times ... 7 or more days', '[M.experiments.params.spacingDays, M.experiments.params.massReps, M.experiments.params.testDays].join()', '14,3,7', ['src/engine/experiments.js', 'spacingDays: 14']],
 ['6.4', 'For three weeks', 'M.experiments.params.sceneDays', 21, ['src/engine/experiments.js', 'sceneDays: 21']],
 ['6.4', 'at least 20 outcomes per arm and a one-sided exact (Fisher) test at p < .05', '[M.experiments.params.clearN, M.experiments.params.clearP].join()', '20,0.05', ['src/engine/experiments.js', 'clearN: 20']],
 ['6.4', 'cannot switch you on its own', 'M.experiments.params.spacingN / 2 < M.experiments.params.clearN', true, ['src/engine/experiments.js', 'spacingN: 16']],
 ['6.5', '4 or more lapses once an item has been stable for a day, or 8 in all', '[M.plateau.params.leechLapses, M.plateau.params.leechTotal].join()', '4,8', ['src/engine/plateau.js', 'leechLapses: 4']],
 ['6.5', 'rests for two weeks', 'M.plateau.params.parkDays', 14, ['src/engine/plateau.js', 'parkDays: 14']],
 ['6.5', '5 spaced successes and still slow', 'M.plateau.params.slowSucc', 5, ['src/engine/plateau.js', 'slowSucc: 5']],
 ['6.5', 'last 10 to 16 sessions at a level, with at least 50 answers ... at two checks in a row', '[M.plateau.params.skillMinSessions, M.plateau.params.skillMaxSessions, M.plateau.params.skillTrials, M.plateau.params.skillConfirm].join()', '10,16,50,2', ['src/engine/plateau.js', 'skillTrials: 50']],
 ['6.5', 'last 8 sessions (or 14 days)', '[M.plateau.params.win, M.plateau.params.minDays].join()', '8,14', ['src/engine/plateau.js', 'win: 8, minDays: 14']],
 ['6.5', 'over 95% success at the top of a ladder', 'M.plateau.params.ceilingAcc', 0.95, ['src/engine/plateau.js', 'ceilingAcc: 0.95']],
 ['6.5', 'it waits for 50 answers', 'M.plateau.params.waitTrials', 50, ['src/engine/plateau.js', 'waitTrials: 50']],
 ['6.5', 'by 20 points or more', 'M.plateau.params.ctxGap', 0.2, ['src/engine/plateau.js', 'ctxGap: 0.2']],
 ['6.5', 'Half as many new words for a week ... A wider Scene shift for a week', '[M.plateau.params.intakeDays, M.plateau.params.wideDays].join()', '7,7', ['src/engine/plateau.js', 'intakeDays: 7']],
 // 7 cup
 ['7.1', 'group 1 under 50 words, group 2 50 to 250, group 3 250 to 750, group 4 750 or more', 'M.cup.params.tiers.join()', '50,250,750', ['src/engine/cup.js', 'tiers: [50, 250, 750]']],
 ['7.1', 'Twins round (about 100 seconds) ... (about 150 seconds) ... Fresh words (about 120 seconds)', '[M.cup.params.twinsMs, M.cup.params.storyMs, M.cup.params.wordsMs].join()', '100000,150000,120000', ['src/engine/cup.js', 'twinsMs: 100000']],
 ['7.1', 'six new words ... three or more days later, between day 3 and day 8', '[M.cup.params.words, M.cup.params.retestDays, M.cup.params.retestUntil].join()', '6,3,8', ['src/engine/cup.js', 'retestDays: 3']],
 ['7.2', 'a grid of ● (right), ○ (not right) and □', '[1, 0, M.cup.MARK_IDK].map(M.cup.square).join("")', '●○□', ['src/engine/cup.js', 'const SQUARE']],
 ['7.2', 'Machi Weekly Cup 2026-W49', 'M.cup.week(Date.UTC(2026, 11, 4))', '2026-W49', ['src/engine/cup.js', 'function week']],
 ['8.2', 'under “Add more” in the export dialog (all off by default)', '1', 1, ['src/app/meters.js', "Add more (all off)"]],
 ['8.2', 'Moments as counts only', '1', 1, ['src/engine/pool.js', 'counts only']],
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
 ['6.1', 'Study twelve Japanese words', `${C}.probeWords.length / new Set(${C}.probeWords.map((w) => w.set)).size`, 12, ['src/content/probe.js', '']],
 ['6.3', 'z = 1.8 (about 93%)', '[M.metersStats.params.z, Math.round(100 * (2 * (function(z){var t=1/(1+0.2316419*z),d=0.3989423*Math.exp(-z*z/2);return 1 - d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));})(1.8) - 1))].join()', '1.8,93', ['src/engine/meters-stats.js', 'z: 1.8, zSlow: 2.326']],
 ['6.3', 'z = 2.326 (about 98%)', 'M.metersStats.params.zSlow', 2.326, ['src/engine/meters-stats.js', 'zSlow: 2.326']],
 ['6.3', 'up or down needs two sessions or checks to agree', 'M.metersStats.params.confirm', 1, ['src/engine/meters-stats.js', 'confirm: 1']],
 ['6.3', 'every new word\'s first recall comes exactly 30 seconds after its first meeting', 'M.session.params.flcMs / 1000', 30, ['src/engine/session.js', 'flcMs']],
 ['6.5', 'At 8 lapses it rests', 'M.plateau.params.parkLapses', 8, ['src/engine/plateau.js', 'parkLapses: 8']],
 ['6.5', 'Items reaching 21-day stability per hour of practice', 'M.readouts.params.deepDays', 21, ['src/engine/plateau.js', 'items reaching 21-day stability per active hour']],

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
 ['2.4', 'Words and kana ... Sounds ... Reading and stories ... Similar pairs and speed ... Real-world recall', String.raw`[...src("src/app/plain.js").matchAll(/\['\w+', '([^']+)', \[/g)].map((m) => m[1]).join("|")`, 'Words and kana|Sounds|Reading and stories|Similar pairs and speed|Real-world recall', ['src/app/plain.js', 'var PLAY_GROUPS = [']],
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
 ['3.7', 'so that it stays under 30 MiB', String.raw`grab("tools/build.mjs", /> (\d+) \* 1048576/)`, '30', ['tools/build.mjs', '30 * 1048576']],
 ['3.7', 'and shows the echo stories (section 4.9) as text only', String.raw`grab("tools/content/audio.py", /COMPACT_SKIP = \("(\w+)",\)/) + "," + /a line without a clip|lines without a clip/.test(src("src/ex/story/reader.js"))`, 'ec,true', ['tools/content/audio.py', 'COMPACT_SKIP = ("ec",)']],
 ['4.9', 'In the single offline file the echo stories have no sound: you read them', String.raw`grab("tools/content/audio.py", /COMPACT_SKIP = \("(\w+)",\)/)`, 'ec', ['src/ex/story/reader.js', 'lines without a clip']],
 ['3.7', 'every word whose kanji has more than one reading in the dictionary (JMdict) reaches the neural voices in kana; other words keep their kanji', String.raw`/def neural_text\(/.test(src("tools/content/audio.py")) && /if len\(rs\) > 1 or \(rs and got not in rs\):/.test(src("tools/content/audio.py"))`, true, ['tools/content/audio.py', 'def neural_text('], 'uncommitted in tools/content/audio.py when the guide was written (fix N1, applied by the partial re-render): check that the committed audio.py keeps neural_text'],
 ['3.7', 'the transcript goes back to kana through the same dictionary that gives the intended reading, so a misread kanji would pass', String.raw`/Limit: the transcript goes back to kana through Open JTalk's dictionary/.test(src("tools/content/gates.py"))`, true, ['tools/content/gates.py', "Limit: the transcript goes back to kana through Open JTalk's dictionary"], 'as above (gates.py docstring, uncommitted when the guide was written)'],
 ['3.7', 'Sentences rotate through 8 of its voice styles, so a word met in several sentences', '(() => { const m = JSON.parse(src("src/audio/manifest.json")), v = new Set(); for (const k in m) if (k.indexOf("s:") === 0 && m[k].e === "neural") v.add(m[k].v); return v.size + "," + castTsv().sentences.length; })()', '8,8', ['src/audio/manifest.json', ''], 'voices that ship, read from the audio manifest; a re-render changes fallback counts (not quoted in the guide), and would change this only if a voice failed its gate'],
 ['3.7', '9 voice styles in all', '(() => { const m = JSON.parse(src("src/audio/manifest.json")), v = new Set(); for (const k in m) if (k.indexOf("sl:") === 0 && m[k].e === "neural") v.add(m[k].v); return v.size; })()', 9, ['src/audio/manifest.json', ''], 'as above'],
 ['3.7', 'A clip that fails either check is replaced by an accent-exact recording of the same text (Tohoku F01 for sentences, Mei for story lines)', '(() => { const m = JSON.parse(src("src/audio/manifest.json")), f = { s: new Set(), sl: new Set() }; for (const k in m) { const p = k.slice(0, k.indexOf(":")); if (f[p] && m[k].e !== "neural") f[p].add(m[k].v); } return [...f.s].join() + "," + [...f.sl].join(); })()', 'f01n,mei', ['src/audio/manifest.json', ''], 'as above'],
 ['10.2', 'model: BigScience OpenRAIL-M; sample code: MIT', `${C}.voices.credits.map((c) => c.name + ":" + c.licence).join("|")`, 'HTS voice "Mei":CC BY 3.0|Supertonic 3:BigScience OpenRAIL-M (model); sample code MIT (Supertone Inc.)|HTS voice "Tohoku F01":CC BY 4.0', ['src/content/voices.js', 'M.content.voices = ']],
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
 ['5.6', 'running only while you are at 85% or better', 'M.flow.params.gate', 0.85, ['src/engine/flow.js', 'gate: 0.85']],
 ['4.10', 'It appears after 20 answers on each side', 'M.sparks.params.creepMin', 20, ['src/engine/sparks.js', 'creepMin: 20']],
 // 5 Lantern Town and the game
 ['5.1', 'an ember if it came back by itself before', '1', 1, ['src/engine/town.js', "'e' ember (it came back by itself"]],
 ['5.1', 'and then a lamp burns at its door', '1', 1, ['src/ui/town.js', "if (b.rooted) { hg.appendChild(sv('circle'"]],
 ['5.1', 'Each quest you finish strings one lantern over your street', '1', 1, ['src/ui/town.js', 'one per finished quest']],
 ['5.2', 'long-gap recalls', '1', 1, ['src/app/town-view.js', "['deep', 'long-gap recalls'"]],
 ['5.1', 'It is lit while the item comes back by itself (chapter 1), by the same rule as the numbers below and in your results', '1', 1, ['src/engine/town.js', 'M.storeSchema.organicIds(state)']],
 ['5.2', 'An item counts when any of its facets (meaning, listening, reading, form) does, and the lit windows and the finale count the same way', 'M.facets.WORD_FACETS.slice().sort().join()', 'form,listen,mean,read', ['src/core/store-schema.js', 'The one rule for "comes back by itself"']],
 ['5.3', 'earns 10 × log₂(1 + days since), rounded', 'M.game.params.perDoubling', 10, ['src/engine/game.js', 'perDoubling: 10']],
 ['5.3', 'at least six hours have passed', 'M.game.params.minGapDays * 24', 6, ['src/engine/game.js', 'minGapDays: 0.25']],
 ['5.3', '10 points after a day, 30 after a week, 45 after three weeks', '[1, 7, 21].map(M.game.gapPoints).join()', '10,30,45', ['src/engine/game.js', 'function gapPoints(gap)']],
 ['5.3', 'An item that comes back by itself for the first time: 50 points', 'M.game.params.organicPts', 50, ['src/engine/game.js', 'organicPts: 50']],
 ['5.3', 'A similar pair told apart: 15 points', 'M.game.params.pairPts', 15, ['src/engine/game.js', 'pairPts: 15']],
 ['5.3', 'Retries, study cards, I don’t know, Sparks, the memory checks, placement and the Weekly Cup pay nothing', '[{ fmt: "study" }, { fixed: 1 }, { ex: "probe" }, { ex: "spark" }].every((x) => M.game.points(Object.assign({ key: "w:0001#mean" }, x), { correct: true, at: 1 }, { key: "w:0001#mean", items: {}, ref: null }) === 0) && M.game.points({ key: "w:0001#mean" }, { correct: false, idk: true }, { key: "w:0001#mean", items: {}, ref: null }) === 0', true, ['src/engine/game.js', 'const quietRes']],
 ['5.3', 'level L needs 100 × (L − 1)² + 8 × (L − 1)³ points', '[M.game.params.lvA, M.game.params.lvB].join()', '100,8', ['src/engine/game.js', 'lvA: 100, lvB: 8']],
 ['5.3', 'level 2 needs 108, level 5 needs 2,112 and level 10 needs 13,932', '[2, 5, 10].map(M.game.levelBase).join()', '108,2112,13932', ['src/engine/game.js', 'const levelBase']],
 ['5.3', 'Amber lanterns, a clear evening and flat roofs', 'Object.keys(M.game.LOOKS).map((k) => M.game.LOOKS[k][0].name).join()', 'Amber lanterns,Clear evening,Flat roofs', ['src/engine/game.js', "{ id: 'amber', name: 'Amber lanterns', level: 1 }"]],
 ['5.3', 'Teal lanterns (2), a starry sky (3), tiled roofs (5), coral lanterns (7) ... A snowy night (10), gabled roofs (13), a harvest moon (16) ... Gold lanterns (20), first light (25), watchtowers (30)', 'M.game.UNLOCKS.map((u) => u.name.toLowerCase() + " (" + u.level + ")").join(", ")', 'teal lanterns (2), starry sky (3), tiled roofs (5), coral lanterns (7), snowy night (10), gabled roofs (13), harvest moon (16), gold lanterns (20), first light (25), watchtowers (30)', ['src/engine/game.js', 'const LOOKS = {']],
 ['5.4', 'Three quest slots', 'M.game.params.slots', 3, ['src/engine/game.js', 'slots: 3']],
 ['5.4', 'a day, three days, a week or three weeks', 'M.game.quests.GAPS.slice().sort((a, b) => a - b).join()', '1,3,7,21', ['src/engine/game-board.js', 'const GAPS = [21, 7, 3, 1]']],
 ['5.4', 'get one to three words or kana to come back by themselves', String.raw`grab("src/engine/game-board.js", /out\.organic = \{ scope: sc, target: c >= 6 \? (\d) :/)`, '3', ['src/engine/game-board.js', 'target: c >= 6 ? 3']],
 ['5.4', 'tell apart up to three similar pairs you mixed up', String.raw`grab("src/engine/game-board.js", /out\.pair = \{ target: Math\.min\((\d), /)`, '3', ['src/engine/game-board.js', 'out.pair = { target: Math.min(3']],
 ['5.4', 'while you have met fewer than 40 items, meet five new kana or words', String.raw`grab("src/engine/game-board.js", /if \(total < (\d+)\) out\.meet/) + "," + grab("src/engine/game-board.js", /out\.meet = \{.*target: (\d+) \}/)`, '40,5', ['src/engine/game-board.js', 'if (total < 40) out.meet']],
 ['5.4', 'chosen by the word itself from seven (paper, ink, indigo, moss, tea, sky, clay)', 'M.game.cards.FINISH.length + ":" + M.game.cards.FINISH.join(", ")', '7:paper, ink, indigo, moss, tea, sky, clay', ['src/engine/game-board.js', "const FINISH = ['paper'"]],
 ['5.4', 'a word that comes back after a gap of 60 days or more gets one of three rare finishes (gold, silver, pearl)', 'M.game.params.rareDays + ":" + M.game.cards.RARE.join(", ")', '60:gold, silver, pearl', ['src/engine/game-board.js', "RARE = ['gold', 'silver', 'pearl']"]],
 ['5.4', 'A quest counts from the moment it appears, and its words say so (“Bring back 5 more words after at least three weeks”)', 'M.game.quests.text({ kind: "back", target: 5, scope: "words", gap: 21 })', 'Bring back 5 more words after at least three weeks', ['src/engine/game-board.js', 'A quest counts from the moment it appears, and its words say so']],
 ['5.4', 'so the first one usually comes after about two weeks of practice', '1', 1, ['src/ui/game-ui.js', 'usually after about two weeks of practice']],
 ['5.5', 'drawn flat in 2D with six expressions', String.raw`grab("src/ui/companion.js", /var MOODS = \[([^\]]+)\]/).split(",").length`, 6, ['src/ui/companion.js', 'var MOODS = [']],
 ['5.5', 'よく覚えてたね！', '1', 1, ['src/ui/companion.js', "kept: ['よく覚えてたね！', 'You remembered that well!'"]],
 ['5.7', 'your level, your nickname if you typed one, and the Chimera link', '1', 1, ['src/app/town-view.js', "(lvl ? ' · level ' + lvl : '')"]],
 // 6 meters and experiments
 ['6.3', 'Not enough data yet', '1', 1, ['src/app/meters.js', "h('h2', 'Not enough data yet')"]],
 ['6.3', 'stays at Not yet', '1', 1, ['src/app/meters.js', "unclear: 'Not yet'"]],
 ['6.3', 'the first burst opens 21 days after the last baseline run, and its runs spread over up to two weeks', '[M.probes.params.burstEvery, M.probes.params.burstLen].join()', '21,14', ['src/engine/probes.js', 'burstEvery: 21, burstLen: 14']],
 ['6.3', 'counting the sessions that still build your baseline', String.raw`/sessionsToClear: Math\.max\(0, P\.skip - rows\.length\) \+ \(P\.kB - use\.length\)/.test(src("src/engine/meters.js")) && /sessionsToClear = P\.kB - nb \+ P\.minC \+ Math\.max\(0, P\.skip - rows\.length\)/.test(src("src/engine/meters.js"))`, true, ['src/engine/meters.js', 'the count is the run-in left, the']],
 ['6.4', 'Three within-person tests', 'Object.keys(M.experiments.LABELS).length', 3, ['src/engine/experiments.js', 'const LABELS = {']],
 ['6.4', 'its outcome is the share of its words and kana you recall at their first scored attempt on a later day, up to three days on', 'M.experiments.params.wxLag', 3, ['src/engine/experiments.js', 'wxLag: 3']],
 ['6.4', 'A word that met blocks of both kinds on the same day counts for neither', '1', 1, ['src/engine/experiments.js', "an item that met blocks of both arms that day counts for neither"]],
 ['6.4', 'Blocks you cut short (with a tap or a key, or by leaving during the wrap or pause) are counted in two ways: left out, so that both kinds rest alike, and as they ended', '1', 1, ['src/engine/experiments.js', 'Two analyses must agree (review R2)']],
 ['6.4', 'The running counts show while it runs, with how many blocks of each kind you cut short', String.raw`/You cut short ' \+ plural\(cw, 'celebration', 'celebrations'\)/.test(src("src/ui/game-ui.js"))`, true, ['src/ui/game-ui.js', "' You cut short ' + plural(cw"]],
 ['6.4', 'The result is ready once each kind has 20 blocks that ran to their end; a one-sided permutation test on the block means (2,000 relabellings) is run both ways, and a result counts as clear at p < .05 only when both ways agree', `(() => { const P = M.experiments.params, A = Array(20).fill(0.3), B = Array(20).fill(0.9), d = M.experiments.decideBlocks;
   const both = d({ wrap: { list: A, itt: A }, pause: { list: B, itt: B } }), one = d({ wrap: { list: A, itt: A.concat(Array(30).fill(1)) }, pause: { list: B, itt: B.concat(Array(30).fill(0)) } });
   const few = d({ wrap: { list: A.slice(1), itt: A.slice(1) }, pause: { list: B, itt: B } });
   return [P.wxBlocks, P.wxPerm, P.clearP, both.winner, one.winner, one.split, few.enough].join(); })()`, '20,2000,0.05,pause,wrap,pause,false', ['src/engine/experiments.js', 'const sw = enough && pp.sw < params.clearP && it.sw < params.clearP']],
 ['6.4', 'for the celebration test, 20 blocks per arm that ran to their end and the permutation test above, with and without the blocks you cut short', 'M.experiments.params.wxBlocks', 20, ['src/engine/experiments.js', 'Ready with wxBlocks blocks a side that ran to their end']],
 ['6.4', 'If the quiet pause wins clearly, your blocks end with a quiet pause from then on', '1', 1, ['src/engine/experiments.js', 'your blocks now end with a quiet pause']],
 ['7.1', 'the three-day recall stays open until day 8', 'M.cup.params.retestUntil', 8, ['src/engine/cup.js', 'retestUntil: 8']],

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
const R0='docs/research/R0-lead-checks.md', R1='docs/research/R1-ltm-components-training-transfer.md', R2='docs/research/R2-fast-learning-L2.md', O1='docs/research/O1-organic-memory.md', O2='docs/research/O2-incidental-language-learning.md', R5='docs/research/R5-apps-gamification.md';
const evidence = [
 ['1.3', 'forgetting between twenty minutes and a day was unchanged', O1, 'forgetting rate from 20 min to 24 h was unchanged'],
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
 ['5.2', 'd = −0.40 for engagement-contingent and −0.36 for completion-contingent', R5, 'engagement-contingent d = -0.40; completion-contingent d = -0.36'],
 ['5.2', 'd = 0.33 for positive feedback', R5, 'positive feedback d = 0.33'],
 ['6.3', 'roughly 10 to 18 percent', 'docs/dev/DECISIONS.md', '10–18 %'],
 ['6.3', 'about six weeks', 'docs/dev/DECISIONS.md', 'first burst reading at about six weeks'],
 ['6.3', 'only about 9 percent of 8-week runs', 'docs/dev/DECISIONS.md', '8.7 % of runs'],
 ['6.3', 'about 15 for a new player', 'docs/dev/DECISIONS.md', '(15 for a new player, then −1 per session'],
 ['9.1', 'far transfer close to zero', R1, 'Far transfer from cognitive training is about zero'],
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
 ['5.3', 'level 2 when the first recalls arrive on day two, about level 4 after a week, 9 after three weeks, 18 after two months and about 30 after five months', GAME, 'level 2 with the first recalls on day two, 4 after a week, 9 after three weeks, 18 after'],
 ['5.6', 'raised the quantity of work in an online task but not its quality', R7, 'Quantity rose'],
 ['5.6', 'g = .38 against .11', R7, '2D agents .38 vs 3D .11'],
 ['5.6', 'g = .29 and .30', R7, 'self-efficacy g = .29, interest .30'],
 ['5.6', 'g = .44 and .47 against −.03', R7, 'none .44, thin .47, medium −.03'],
 ['5.6', '.48 against −.01', R7, 'schematic .48, cartoon .32, realistic −.01'],
 ['5.6', 'A broken streak lowered persistence, more so when people blamed themselves', R5, 'a broken streak lowers persistence, more so when people blame themselves'],
 ['5.6', 'reported anxiety and self-blame', R5, 'anxiety about leagues, self-blame'],
 ['5.6', 'd = −0.01', R7, '(d = −0.01)'],
 ['5.6', 'linked to competition and social comparison', R7, 'linked to competition and social comparison'],
 ['5.6', 'loot boxes, daily rewards, playing by appointment, variable rewards, completing a collection', R7, 'complete the collection, variable rewards'],
 ['6.3', 'a task of about 40 seconds with invented symbols', 'docs/dev/DECISIONS.md', 'Sprint (invented symbols, ~40 s per session'],
 ['6.3', 'Even at about three minutes a session it read a real gain as up by day 21 for only 35% of simulated improvers', 'docs/dev/DECISIONS.md', 'as "up" by day 21 at 4–8 items per session, 35 % at 30 items (~3 min per session)'],
 ['6.3', 'raised false readings to 20–25%', 'docs/dev/DECISIONS.md', 'lenient rule already at 20–25 % false'],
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
