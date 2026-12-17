// Word for word: every text the exercise shows (plain words, sentence case; numbers that name rules come from the engine).
(function (M) { 'use strict';
  function nameOf(id) { var c = (M.content && M.content.wfw && M.content.wfw.cast) || {}; return c[id] || (id ? id.charAt(0).toUpperCase() + id.slice(1) : 'someone'); }
  function placeOf(id) { var p = (M.content && M.content.wfw && M.content.wfw.places) || {}; return p[id] || (id ? 'the ' + id : ''); }
  var PRON = { ken: 'he', riku: 'he', jun: 'he', sora: 'he', mika: 'she', mari: 'she', emi: 'she', hana: 'she', yuki: 'she' };
  function heShe(id) { return PRON[id] || 'they'; }
  function ago(days) { return days <= 0 ? 'Earlier today' : days === 1 ? 'Yesterday' : days < 7 ? days + ' days ago' : days < 14 ? 'A week ago' : 'A few weeks ago'; }
  var T = {
    title: 'Word for word',
    intro: 'Read a line, hide it, then tell it back exactly, as if passing on a message. The line comes back over the next days with fewer hints, until you can say it cold, a week later, with no help.',
    introTwo: 'This takes about a minute. Here is one to try; it does not count.',
    hide: 'Hide it and tell it back',
    practiceFrame: 'Read it, hide it, then tell it back exactly, word for word.',
    again: 'Read it once more',
    // shown on the read view's button while it waits (a short reading time first, fix round 1: it read as broken)
    reading: 'Reading…',
    againHear: 'Listen once more',
    tellBack: 'Tell it back',
    hear: '▶ Hear it',
    hearAgain: '▶ Hear it again',
    listenOnly: 'Listen: this time the line is not shown.',
    explain: 'Explain',
    explainWait: 'Asking the AI helper…',
    explainTag: 'AI-made',
    explainFail: 'The AI helper could not explain this one. Your result is kept as it is.',
    check: 'Check',
    next: 'Next',
    done: 'Done',
    idk: 'I don’t know',
    hint: 'Hint',
    saidIt: 'I said it',
    gistAsk: 'First, what was it about?',
    fillerAsk: 'Quick: tap the bigger number.',
    secondTitle: 'One more try',
    secondSub: 'Fill in only the gaps. Hint shows a little more each time.',
    // fix round 3 (fp3-ret): the second try says why it came and what the first try kept
    secondWhy: function (r) {
      var hint = ' Hint shows a little more each time.';
      if (r.idk) return 'You chose I don’t know, so every word is a gap: fill in what you can.' + hint;
      if (!r.kept) return 'Nothing in your first try matched a word of the line, so every word is a gap: fill in what you can.' + hint;
      return 'Your first try had ' + r.kept + ' of ' + r.total + ' words; fill in only the gaps.' + hint;
    },
    tilesAsk: 'Tap the pieces in order. A few extra pieces are almost right: watch the endings.',
    lettersAsk: 'Type the first letter of each word. The word appears when it is right.',
    sayAsk: 'Say it out loud now, as if telling it to the listener. Then tap I said it.',
    sayTap: 'Here it is. Tap every word you missed or changed, then Done.',
    typeAsk: 'Type it exactly.',
    typeCold: 'No hints this time: type it exactly as you remember it.',
    modes: { type: 'Type', tiles: 'Tiles', letters: 'First letters', say: 'Say' },
    modesLabel: 'How to answer',
    modeWhy: { type: 'Typing in full is the only way a line can become known cold.', tiles: 'Tiles show every word. A tiles answer moves the line along its schedule like any answer; only typing can make it known cold.',
      letters: 'Quick on phones. It trains the words; known cold still needs a typed check.', say: 'You check yourself. Known cold still needs a typed check.' },
    legend: 'lit: exact · amber: close · teal: on the second try · dotted: filled in for you',
    meaning: 'meaning kept',
    exact: 'words exact on the first try',
    // fix round 2: the two numbers, the meaning question and the two read-view buttons, each in one plain line
    scoresWhy: function (gist) {
      return 'Meaning kept counts the line’s key ideas your first try kept, in any words' + (gist ? ' (your pick of what it was about is not part of it)' : '') +
        '; words exact counts every word you wrote exactly, first try.';
    },
    // fix round 3 (fp3-ret): before the meaning step, say what follows it (the answer modes come only after it)
    nextSteps: function (modes) { return 'First a quick question on what it was about, then you tell it back' + (modes ? ': by typing, first letters, tiles or saying it (you pick on that screen).' : '.'); },
    gistWhy: 'Meaning first: knowing what it was about helps you rebuild the exact words.',
    readHearWhy: 'Hear it again plays the voice once more; Read it once more gives you a second look before you tell it back.',
    extra: function (n) { return n + (n === 1 ? ' extra word' : ' extra words'); },
    cueUp: 'Next time: fewer hints for this line.',
    cueDown: 'Next time: a few more hints for this line.',
    knownCold: 'Known cold! You told it exactly, with no help, a week after you last saw it, on two different days.',
    coldOne: 'Cold and exact: one more like this, a week from now, and this line is known cold.',
    heldNote: 'This one stays aside on purpose: Machi will check it once, later, to compare with the lines you practise.',
    spanNote: function (n) { return 'Told back straight after reading: that measures how much you hold in mind at once (' + n + ' words).'; },
    sugg: 'Your keyboard filled in some words, so this one is not counted as a check.',
    pieceOf: function (f) { return '“' + f.piece.title + '” by ' + f.piece.by + (f.piece.recital ? ' · lines ' + (f.piece.from + 1) + '–' + f.piece.to : ' · line ' + (f.piece.line + 1) + ' of ' + f.piece.n); },
    prevLine: 'The line before:',
    recite: 'Recite these lines from memory, in order.',
    twist: 'Something new',
    spotTitle: 'Spot the original',
    spotAsk: 'Only one of these is exactly what was said. The others say the same thing in other words.',
    spotRight: 'Yes, that is the original, word for word.',
    spotWrong: 'Close, but that one is reworded: its changed words are marked. The original has the tick.',
    spotIntro: 'Telling the exact words from a close rewording is a skill of its own: Machi trains it and uses it to check your progress.'
  };
  // A line from the player's own text (the Shelf's word-for-word ideas): its source names it.
  function fromText(f) { return 'From “' + f.mat.title + '”' + (f.mat.part && f.mat.part !== f.mat.title ? ', ' + f.mat.part : ''); }
  // The telling-someone frame: who said it, where, and who is listening.
  T.frame = function (t) {
    var f = t.frame || {}, who = nameOf(f.speaker), to = nameOf(f.listener), where = placeOf(f.place);
    if (f.piece) return null;
    if (f.mat) return fromText(f) + '. Read it, hide it, then tell ' + to + ' exactly what it says, word for word.';
    if (t.lang === 'ja') return who !== 'someone' && f.speaker ? who + ' said this. Tell ' + to + ' exactly what ' + heShe(f.speaker) + ' said.' : 'Tell ' + to + ' exactly what you heard.';
    return who + ' said this at ' + where + '. Tell ' + to + ' exactly what ' + heShe(f.speaker) + ' said.';
  };
  // Overheard lines: a moment to listen, and days later a pleasant surprise (never a test sprung on the player).
  T.overHear = function (t) { var f = t.frame || {}; return 'Overheard at ' + placeOf(f.place) + '. ' + nameOf(f.speaker) + ' is talking about ' + f.cue + '.'; };
  T.overFirst = 'A moment to just listen. There is nothing to do.';
  T.overAsk = function (t) { var f = t.frame || {}; return (t.first ? 'A small surprise! ' : 'Another overheard line. ') + ago(t.ago || 2) + ', at ' + placeOf(f.place) + ', you overheard ' + nameOf(f.speaker) + ' talking about ' + f.cue + '. What did ' + heShe(f.speaker) + ' say?'; };
  T.overAskHow = 'Type what you remember. Every word you get counts, and nobody expects them all.';
  // "without trying" is true only of the first ask: after it, a player knows an ask may come (review2-science S6)
  T.overReact = function (first, idk, firstAsk) {
    if (idk || !first || !first.exact) return { mood: 'smile', text: firstAsk ? 'Most overheard words slip away. That is normal: this shows the memory you make without trying.' : 'Most overheard words slip away. That is normal for a line heard once.' };
    if (first.share === 1) return { mood: 'wow', text: 'Every word, from hearing it once, days ago!' };
    return { mood: 'grin', text: 'You kept ' + first.exact + ' of ' + first.total + ' words' + (firstAsk ? ' without even trying.' : ', from hearing it once.') };
  };
  T.overWhy = 'Overheard lines show the memory you make without effort: you heard this once, with nothing to do.';
  // Welcome back after a break: the first trial says so (no counts, nothing to catch up on).
  T.welcome = function (days) { return 'Welcome back' + (days >= 14 ? ' after a while' : '') + '! First, lines you most likely still know.'; };
  // The Weekly Cup's round: the same lines for everyone this week, first letters on every device.
  T.cupFrame = function (t) { var c = t.cup || { k: 1, of: 1 }; return 'Weekly Cup · line ' + c.k + ' of ' + c.of + '. Read it once, hide it, then tell it back with first letters.'; };
  // The prompt for an attempt without reading first (a retry, a review, a cold check).
  T.prompt = function (t, days) {
    var f = t.frame || {}, who = nameOf(f.speaker), to = nameOf(f.listener), where = placeOf(f.place);
    if (f.piece) return f.piece.recital ? T.recite : 'What comes next?';
    if (f.mat) return fromText(f) + ': the line that starts “' + f.mat.first + '…”. Tell ' + to + ' exactly what it says.';
    var about = f.cue ? ' about ' + f.cue : '';
    if (t.lang === 'ja') return ago(days) + ', ' + (f.speaker ? who : 'someone') + ' said something' + about + '. Tell ' + to + ' exactly what it was, in Japanese.';
    return ago(days) + ' at ' + where + ', ' + who + ' told you' + about + '. Tell ' + to + ' exactly what ' + heShe(f.speaker) + ' said.';
  };
  // The listener's reaction (the companion never mentions a miss and never sounds sad).
  T.react = function (o) {
    if (o.known) return { mood: 'wow', text: 'You know this one cold now!' };
    if (o.share === 1) return { mood: 'grin', text: o.cold ? 'Every word, a week later!' : 'Every word, just as it was said!' };
    if (o.meaningAll) return { mood: 'smile', text: 'Got the meaning! The words fill in with practice.' };
    if (o.share >= 0.5) return { mood: 'smile', text: 'Most of it! The rest is filled in now.' };
    return { mood: 'think', text: 'Here is the whole line. It will come back soon.' };
  };
  T.nameOf = nameOf; T.placeOf = placeOf; T.heShe = heShe; T.ago = ago;
  M.exWfwCopy = T;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
