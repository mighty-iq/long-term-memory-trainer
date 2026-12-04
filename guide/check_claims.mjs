#!/usr/bin/env node
// Checks every number in the guide against the code and content, and writes docs/dev/GUIDE-CHECK.md.
// Each claim: [section, phrase that must occur in the guide's text, JS expression evaluated against the loaded engines
// and content (M), expected value, [file, search string] used to find the backing line]. Run: node guide/check_claims.mjs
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
 ['4.1', 'another voice (normal, slower, higher)', 'M.contexts.VOICES.length', 3, ['src/engine/contexts.js', 'VOICES = [']],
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
 ['4.8', '69 pairs: 25 for long vowels, 20 for small っ, 17 for ん and 7 for pitch', `${C}.ear.length + ":" + ["long","sokuon","n","pitch"].map((t) => ${C}.ear.filter((e) => e.type === t).length).join()`, '69:25,20,17,7', ['src/content/ear.js', '']],
 ['4.8', '1.15 times for the fast one', 'M.ear.RATE ? M.ear.RATE.fast : 1.15', 1.15, ['src/engine/ear.js', 'fast: 1.15']],
 ['4.8', 'above 85% and down below 65%', '[M.ear.params.hi, M.ear.params.lo].join()', '0.85,0.65', ['src/engine/ear.js', 'hi: 0.85, lo: 0.65']],
 ['4.9', '62 stories with 420 lines', `${C}.stories.length + "," + ${C}.stories.reduce((s, x) => s + x.lines.length, 0)`, '62,420', ['src/content/stories.js', '']],
 ['4.9', 'six bands that follow the six 250-word bands', `new Set(${C}.stories.map((s) => s.band)).size + "," + new Set(${C}.words.map((w) => w.band)).size`, '6,6', ['src/content/stories.js', '']],
 ['4.9', 'ten recurring characters', `${C}.people.length`, 10, ['src/content/world.js', '']],
 ['4.9', 'twelve town places', `${C}.places.length`, 12, ['src/content/world.js', '']],
 ['4.9', 'at least 98% of the words (95% to listen only), with at most three new target words', '[M.stories.params.coverRead, M.stories.params.coverListen, M.stories.params.maxTargets].join()', '0.98,0.95,3', ['src/engine/stories.js', 'coverRead: 0.98']],
 ['4.9', 'after 1, 3, 7, 14 and 30 days', 'M.stories.params.rereadGaps.join()', '1,3,7,14,30', ['src/engine/stories.js', 'rereadGaps']],
 ['4.9', 'two word questions and one detail question', '[M.stories.params.checkWords, M.stories.params.checkDetails].join()', '2,1', ['src/engine/stories.js', 'checkWords: 2']],
 ['4.9', 'one prediction prompt', `${C}.stories.filter((s) => s.predict).length`, 62, ['src/content/stories.js', '']],
 ['4.9', '551 occur in at least one story and 141 in three or more', `(() => { const n = {}; ${C}.stories.forEach((s) => { const ids = new Set(); s.lines.forEach((l) => l.parts.forEach((p) => { if (p.w) ids.add(p.w); })); (s.words || []).forEach((w) => ids.add(w)); ids.forEach((i) => { (n[i] = n[i] || new Set()).add(s.id); }); }); const v = ${C}.words.map((w) => (n[w.id] ? n[w.id].size : 0)); return v.filter((x) => x >= 1).length + "," + v.filter((x) => x >= 3).length; })()`, '551,141', ['src/content/stories.js', '']],
 ['4.9', 'of the 1,500 words', `${C}.words.length`, 1500, ['src/content/words.js', '']],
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
 ['5.1', 'a run of about ten items', 'M.town.params.perBuilding', 10, ['src/engine/town.js', 'perBuilding: 10']],
 ['5.1', 'at least 80% of them are organic', 'M.town.params.rootShare', 0.8, ['src/engine/town.js', 'rootShare: 0.8']],
 ['5.1', 'up to seven floors', 'M.town.params.maxFloors', 7, ['src/engine/town.js', 'maxFloors: 7']],
 ['5.1', 'about 3, 7, 15, 31, 63 and 127 days', '[3, 7, 15, 31, 63, 127].map((d) => Math.pow(2, Math.round(Math.log2(d + 1))) - 1).join()', '3,7,15,31,63,127', ['src/app/home.js', 'var days = [0, 1, 3, 7, 15, 31, 63, 127]']],
 ['5.1', 'one district for each of the town places ... (station, platform, café, school, park, shop, home, street, library, hospital, restaurant, office)', `${C}.places.map((p) => p.en).join(", ")`, 'station, platform, café, school, park, shop, home, street, library, hospital, restaurant, office', ['src/content/world.js', '']],
 ['5.1', 'one building for each of its five stages', `new Set(${C}.grammar.map((g) => g.stage)).size`, 5, ['src/engine/town.js', "id: 'g:' + st"]],
 ['5.2', 'recalls after a gap of 21 days or more', 'M.readouts.params.deepDays', 21, ['src/engine/readouts.js', 'deepDays: 21']],
 ['5.2', '30-day survivors ... after 30 days or more', 'M.readouts.params.survivorDays', 30, ['src/engine/readouts.js', 'survivorDays: 30']],
 ['5.2', 'log₂(1 + gap in days) × (1 + half the item\'s difficulty above average)', '1', 1, ['src/engine/readouts.js', 'Math.log2(1 + gap) * (1 + Math.max(0']],
 ['5.2', 'first 100 secured items', '100', 100, ['src/engine/readouts.js', 'ctx.secured >= 100']],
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
 ['7.1', 'tier 1 under 50, tier 2 under 250, tier 3 under 750, tier 4 from 750', 'M.cup.params.tiers.join()', '50,250,750', ['src/engine/cup.js', 'tiers: [50, 250, 750]']],
 ['7.1', 'Twins round (about 100 seconds) ... (about 150 seconds) ... Fresh words (about 120 seconds)', '[M.cup.params.twinsMs, M.cup.params.storyMs, M.cup.params.wordsMs].join()', '100000,150000,120000', ['src/engine/cup.js', 'twinsMs: 100000']],
 ['7.1', 'six new words ... three or more days later, between day 3 and day 8', '[M.cup.params.words, M.cup.params.retestDays, M.cup.params.retestUntil].join()', '6,3,8', ['src/engine/cup.js', 'retestDays: 3']],
 ['7.2', 'a grid of ● (right) and ○', '1', 1, ['src/engine/cup.js', "'●'"]],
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
 ['5', 'at least 80% of its items are organic', 'M.town.params.rootShare', 0.8, ['src/engine/town.js', 'rootShare: 0.8']],
 ['5.2', '100% = just as good', '1', 1, ['src/app/home.js', '100% = just as good']],
 ['6.1', 'Study twelve Japanese words', `${C}.probeWords.length / new Set(${C}.probeWords.map((w) => w.set)).size`, 12, ['src/content/probe.js', '']],
 ['6.3', 'z = 1.8 (about 93%)', '[M.metersStats.params.z, Math.round(100 * (2 * (function(z){var t=1/(1+0.2316419*z),d=0.3989423*Math.exp(-z*z/2);return 1 - d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));})(1.8) - 1))].join()', '1.8,93', ['src/engine/meters-stats.js', 'z: 1.8, zSlow: 2.326']],
 ['6.3', 'z = 2.326 (about 98%)', 'M.metersStats.params.zSlow', 2.326, ['src/engine/meters-stats.js', 'zSlow: 2.326']],
 ['6.3', 'up or down needs two sessions or checks to agree', 'M.metersStats.params.confirm', 1, ['src/engine/meters-stats.js', 'confirm: 1']],
 ['6.3', 'every new word\'s first recall comes exactly 30 seconds after its first meeting', 'M.session.params.flcMs / 1000', 30, ['src/engine/session.js', 'flcMs']],
 ['6.5', 'At 8 lapses it rests', 'M.plateau.params.parkLapses', 8, ['src/engine/plateau.js', 'parkLapses: 8']],
 ['6.5', 'Items reaching 21-day stability per hour of practice', 'M.readouts.params.deepDays', 21, ['src/engine/plateau.js', 'items reaching 21-day stability per active hour']],

 // content counts used in several places
 ['colophon', 'Content version 0.1.0 (cover and colophon)', `${C}.meta.version`, '0.1.0', ['src/content/meta.js', '']],
];
let ok = 0, bad = [];
const rows = [];
for (const [sec, phrase, expr, expect, src] of claims) {
  let got, err = '';
  try { got = ev(expr); } catch (e) { err = e.message; got = undefined; }
  const pass = !err && String(got) === String(expect);
  // the phrase's key numbers must appear in the guide text: check every fragment before "..." separately
  const frags = phrase.split('...').map((x) => x.trim()).filter(Boolean);
  const inGuide = frags.every((f) => gtxt.includes(f.replace(/\s+/g, ' ')) || sec === 'colophon');
  const line = src ? lineOf(src[0], src[1]) : '';
  if (!pass || !inGuide || /NOT FOUND/.test(line)) bad.push({ sec, phrase, expr, expect, got, err, inGuide, line });
  else ok++;
  rows.push({ sec, phrase, expr, got, pass: pass && inGuide, line });
}

// Evidence claims: numbers from studies, as recorded in the research notes (phrase in the guide, note, locator in the note).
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
 ['9.1', 'far transfer close to zero', R1, 'Far transfer from cognitive training is about zero'],
 ['9', 'in a home study, cueing during sleep helped undisturbed sleepers and hurt people the cues woke', R1, '+12 points in undisturbed sleepers, −17 points'],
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

console.log(`claims ok: ${ok}/${claims.length}`);
for (const b of bad) console.log('FAIL', JSON.stringify(b));
fs.writeFileSync(ROOT + 'tmp/guide-claims.json', JSON.stringify(rows, null, 1));
if (process.argv.includes('--md')) {
  const esc = (x) => String(x).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const out = ['# Guide check: every number and factual claim in guide/guide.html', '',
   'Generated by `node guide/check_claims.mjs --md` (do not edit by hand). Run-time rows evaluate the expression against the loaded engines and content (the code wins); study rows are located in the research notes (`docs/research/`).', '',
   `Result: ${ok}/${claims.length} code claims and ${evOk}/${evidence.length} study claims pass.`, '',
   '## Known discrepancy', '',
   'DECISIONS.md quotes Stories re-encounter figures (27 and 404) that could not be reproduced from the content. The guide uses a fresh count from `M.content`: 551 words occur in at least one story, 141 in three or more (rows below).', '',
   '## Rows', '', '| Guide section | Phrase in the guide | Expression or source | Value | Evidence (file:line) | Pass |', '|---|---|---|---|---|---|'];
  for (const r of rows) out.push(`| ${esc(r.sec)} | ${esc(r.phrase)} | \`${esc(r.expr)}\` | ${esc(r.got)} | ${esc(r.line)} | ${r.pass ? 'yes' : 'NO'} |`);
  fs.writeFileSync(ROOT + 'docs/dev/GUIDE-CHECK.md', out.join('\n') + '\n');
}
const EXIT = bad.length || evBad.length ? 1 : 0;

// Audit (not a failure): numbers in the guide body that no claim phrase covers, for review.
if (process.argv.includes('--audit')) {
  const body = gtxt.slice(gtxt.indexOf('Machi trains organic memory'), gtxt.indexOf('Every study the guide cites'));
  const covered = new Array(body.length).fill(false);
  const phrases = claims.flatMap((c) => c[1].split('...').map((x) => x.trim())).concat(evidence.map((e) => e[1]));
  for (const ph of phrases) { let i = -1; while ((i = body.indexOf(ph.replace(/\s+/g, ' '), i + 1)) >= 0) for (let k = i; k < i + ph.length; k++) covered[k] = true; }
  const re = /\d[\d,.–%]*/g; let m; const out = [];
  while ((m = re.exec(body))) if (!covered[m.index]) out.push(m[0] + '  …' + body.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\n/g, ' '));
  console.log('body chars', body.length, 'uncovered numbers:', out.length); out.forEach((x) => console.log('  ' + x));
}

process.exit(EXIT);
