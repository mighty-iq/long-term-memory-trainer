// Plain words for what the engines report: turns their adaptive-change lines and a few readout lines into sentences
// a newcomer understands on the first read ("Next time: more similar pairs, because you got these right").
// Pure text in, text out (no DOM, no clock). The engines keep their own wording; this is the one place the player's
// wording lives.
(function (M) { 'use strict';
  var WHAT = {
    'closer lookalikes': 'more similar pairs',
    'a longer gap before the lure': 'a longer wait before a similar one comes back',
    'a shorter answer window': 'a little less time to answer',
    'easier lookalikes': 'easier pairs',
    'a shorter gap': 'a shorter wait before a similar one comes back',
    'a longer answer window': 'more time to answer',
    'harder answer format': 'a harder way to answer, with less help',
    'easier answer format': 'an easier way to answer, with more help',
    'more distant contexts': 'the word in more different settings',
    'closer contexts': 'the word in more familiar settings',
    'a wider mix of speeds, faster clips included': 'faster clips mixed in',
    'back to slower clips': 'slower clips again'
  };
  function because(pct, up) {
    if (pct >= 100) return up ? 'you got all of these right' : 'these were hard';
    return up ? 'you got ' + pct + '% of these right' : 'only ' + pct + '% of these were right';
  }
  // change('Changed: 100% right is above 85%: closer lookalikes') -> 'Next time: more similar pairs, because you got all of these right.'
  function change(line) {
    var s = String(line || '').replace(/^Changed:\s*/, '').trim(), m;
    if (!s) return s;
    if (/^top of the ladder reached/.test(s)) return 'You are at the top level here, so nothing gets harder for now.';
    // Flow clock
    if ((m = s.match(/^(\d+)% right at [\d.]+ x your median: a tighter clock/))) return 'Next time: a little less time per answer, because ' + because(+m[1], true) + '.';
    if ((m = s.match(/^(\d+)% right: a looser clock/))) return 'Next time: a little more time per answer, because ' + because(+m[1], false) + '.';
    // above / below a band
    if ((m = s.match(/^(?:success )?(\d+)% (?:right )?is (above|below) \d+%: (?:back to )?(.+)$/))) {
      var up = m[2] === 'above', w = WHAT[m[3]] || m[3];
      return 'Next time: ' + w + ', because ' + because(+m[1], up) + '.';
    }
    return s;
  }
  // line(text) for a result-sheet segment line: change lines and the jargon in the counts
  function line(text) {
    var s = String(text || '');
    if (/^Changed:/.test(s)) return change(s);
    if (s === 'No check today') return 'No check was finished this session. A check that is not finished does not count; it comes back another day.';
    return s.replace(/(\d+ of \d+) lookalike calls right/, '$1 pair answers right').replace(/ on old \/ similar \/ new\)/, ' on seen-before / similar / new)');
  }
  // Labels the shell and the exercises share (CONTRACTS-3 §5: this file is the one place for player wording).
  var WORDS = {
    idk: 'I don’t know',
    hereItIs: 'Here it is',
    reproPick: 'Now pick it yourself:',
    reproEnter: 'Now enter it yourself:',
    gateIdk: 'Don’t know one? Tap “I don’t know”: a lucky guess would start you in lessons that are too hard.',
    checkIdk: 'Not sure? Tap “I don’t know” rather than guess: it keeps your start honest.'
  };
  // Play: plain names and one line per exercise (the exercise's own name stays as a small tag, so the intros, results
  // and the guide still match). Unknown ids fall back to the segment's own title and blurb.
  var PLAY = {
    review: ['Reviews that are due', 'Only what is ready for a recall now. Nothing new.'],
    guided: ['A full session', 'Reviews, new words and one memory exercise, planned for you.'],
    ear: ['Hear the difference', 'One word of a close pair plays; tap which it was. Long vowels, small っ, ん and pitch.'],
    story: ['A short story', 'Read and listen to a story made of words you know, then a quick check.'],
    twins: ['Similar pairs', 'Tell apart kana, kanji and words that are easy to mix up.'],
    flow: ['Speed round', 'Quick answers on what you already know well: kana, verb forms and particles.'],
    wayfind: ['Find your way', 'Learn a route through a Japanese town by its signs, then walk it from memory.'],
    drift: ['Calm recall', 'Words come to mind at your own pace, a story to listen to, nothing timed.'],
    // v2.0 districts (listed when the player follows them; src/app/districts.js)
    wfw: ['Word for word', 'Read a line, then tell it back exactly; it comes back over days until you know it cold.'],
    shelf: ['Your own texts', 'What you added comes back in new forms until it stays with you.']
  };
  var PLAY_GROUPS = [
    ['words', 'Words and kana', ['review', 'guided']],
    ['sounds', 'Sounds', ['ear']],
    ['reading', 'Reading and stories', ['story']],
    ['pairs', 'Similar pairs and speed', ['twins', 'flow']],
    ['world', 'Real-world recall', ['wayfind', 'drift']],
    ['districts', 'Other districts', ['wfw', 'shelf']]
  ];
  // An exercise's length in plain words from its own plan bounds (so the intro's number matches the code):
  // span('flow') → '1 to 2½ minutes'. Null when the exercise is not registered.
  function half(x) { var w = Math.floor(x), f = x - w; return (w ? String(w) : '') + (f >= 0.25 ? '\u00bd' : '') || '\u00bd'; }
  function span(id) {
    var d = M.plan && M.plan.segments && M.plan.segments[id];
    if (!d || !(d.minMs > 0) || !(d.maxMs > 0)) return null;
    var a = Math.round(d.minMs / 30000) / 2, b = Math.round(d.maxMs / 30000) / 2;
    return (a === b ? 'about ' + half(a) : half(a) + ' to ' + half(b)) + ' minutes';
  }
  M.plain = { change: change, line: line, words: WORDS, play: PLAY, playGroups: PLAY_GROUPS, span: span };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
