// Word for word: every text the exercise shows (plain words, sentence case; numbers that name rules come from the engine).
(function (M) { 'use strict';
  function nameOf(id) { var c = (M.content && M.content.wfw && M.content.wfw.cast) || {}; return c[id] || (id ? id.charAt(0).toUpperCase() + id.slice(1) : 'someone'); }
  function placeOf(id) { var p = (M.content && M.content.wfw && M.content.wfw.places) || {}; return p[id] || (id ? 'the ' + id : ''); }
  var PRON = { ken: 'he', riku: 'he', jun: 'he', sora: 'he', mika: 'she', mari: 'she', emi: 'she', hana: 'she', yuki: 'she' };
  function heShe(id) { return PRON[id] || 'they'; }
  function ago(days) { return days <= 0 ? 'Earlier today' : days === 1 ? 'Yesterday' : days < 7 ? days + ' days ago' : days < 14 ? 'A week ago' : 'A few weeks ago'; }
  // How far a line has come, in words. s: seconds since it was last seen; days: local days since then (null = unknown).
  function n1(n, one, many) { return n === 1 ? one : n + ' ' + many; }
  function gapWords(s) {
    s = Math.max(0, Math.round(s || 0));
    var d = s / 86400;
    if (s < 45) return Math.max(5, Math.round(s / 5) * 5) + ' seconds';
    if (s < 3000) return n1(Math.max(1, Math.round(s / 60)), 'a minute', 'minutes');
    if (d < 0.25) return n1(Math.max(1, Math.round(s / 3600)), 'an hour', 'hours');
    if (d < 1.6) return 'overnight';
    if (d >= 6.5 && d < 7.6) return 'a week';
    if (d < 13.5) return n1(Math.max(2, Math.round(d)), 'a day', 'days');
    if (d < 59) return Math.round(d / 7) + ' weeks';
    return n1(Math.round(d / 30.4), 'a month', 'months');
  }
  // When it was last seen, for a prompt ("" for a line of today).
  function seenAgo(s) {
    var d = (s || 0) / 86400;
    return d < 0.25 ? '' : d < 1.6 ? 'Last seen yesterday.' : 'Last seen ' + gapWords(s) + ' ago.';
  }
  // The stations as a player hears them (codes never show).
  var STATION = { minute: 'a minute', five: 'five minutes', over: 'overnight', three: 'three days', week: 'a week', cold: 'known cold', far: 'three weeks and more' };
  var CODES = ['', 'minute', 'five', 'over', 'three', 'week', 'cold', 'far'];
  function stationWords(st) { return STATION[typeof st === 'number' ? CODES[st] : st] || 'looked at'; }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  var T = {
    title: 'Word for word',
    next: 'Next', done: 'Done', hear: '▶ Hear it', typeAsk: 'Type it exactly.',
    strip: { none: 'No lines are out yet.', out: function (n) { return n === 1 ? 'One line is out: ' : n + ' lines are out: '; }, now: 'this one now', lit: ['looked at', 'back after a minute', 'back after five minutes', 'back overnight or longer'] },
    town: 'Town life', pieces: 'Pieces', shelf: 'Your Shelf',

    cardsAsk: 'Which one next?', heavy: 'heavier, two looks', auto: 'Choose for me', autoSub: 'It stays that way. You can change it in Your fields.', words: function (n) { return plural(n, 'word'); },
    weight: function (n) { return 'weight ' + n + ' of 4'; },

    hide: 'Hide it', knew: 'I knew this one', knewSure: 'Leave it out? Tap again', lookAgain: 'Look again', sayBack: 'Say it back in your head.', sayBackSub: 'Then look once more and see what slipped.',
    habit: { sayback: 'Say it back in your head before you go on.', breath: 'Split it where you would take a breath.', odd: 'Find the word you would not have guessed.', name: 'After a miss, name the word you put instead.' },
    newWords: 'New words', prev: 'The line before',
    play: 'Play it', playing: 'Listening…', gotIt: 'Got it', hearAgain: 'Hear it again', readInstead: 'Read it instead', noSound: 'The sound did not play, so here it is to read.',
    listenSub: 'You hear it once.',

    word: 'Word for word.', openAsk: 'The line you took along', last: 'Last call: today’s lines once more.', ago: seenAgo,
    line: 'Line!', lineAria: 'Line! Give me the next word', about: 'What was it about?', show: 'Show me', back1: '⌫', back1Aria: 'Take back the last piece',
    typeLabel: 'Type the line, word for word', typeHint: 'Type it here', jaLabel: 'Type the line in romaji or kana', jaHint: 'romaji, e.g. yuki wa…',
    tilesAsk: 'Tap the pieces in order. A few are almost right.', lettersAsk: 'First letters. Marked words whole, then space.', lettersCup: 'First letter of each word.',
    whole: 'whole word', wholeNo: 'in digits', tapHere: 'Tap here to type',
    slot: function (k, n, kind) { return 'word ' + k + ' of ' + n + (kind === 2 ? ', a number, type it in digits' : kind ? ', hard word, type it whole' : ''); }, // kind: 1 a hard word, 2 a figure
    ways: { letters: 'First letters', type: 'In full', tiles: 'Tiles' }, way: function (cur, next) { return 'Answering: ' + T.ways[cur] + '. Switch to: ' + T.ways[next]; },

    sayAsk: 'Say it aloud or in your head.', checkIt: 'Check it', tapMissed: 'Tap what you missed.', every: 'Every word', missedWords: 'The words of the line: tap the ones you missed',

    right: 'Right', almost: 'Almost', notYet: 'Not yet', here: 'Here it is', you: 'you: ', youWrote: 'You wrote:', spell: 'spelling',
    best: 'New best for this line', known: 'Known cold: right twice, unaided, a week apart.', coldOne: 'Exact, a week later. Once more in a week and it is known cold.',
    again: function (wrote, want) { return 'You wrote “' + wrote + '” here before too. The line says “' + want + '”.'; },
    comes: { soon: 'It comes back in a moment.', 'later today': 'It comes back later today.', tomorrow: 'It comes back tomorrow.', days: 'It comes back in a few days.' },
    extra: function (n) { return n === 1 ? 'One word was not in the line.' : n + ' words were not in the line.'; },
    gave: function (n) { return n === 1 ? 'One word was given, so this one is practice.' : n + ' words were given, so this one is practice.'; },
    suggNote: 'Your keyboard filled in some words, so this one does not count as proof.',
    call: { every: 'every word', slip: 'a slip', help: 'some help' }, callLine: function (call, went) { return 'You said: ' + (T.call[call] || T.call.slip) + '. It went: ' + T.call[went] + '.'; },
    heldNote: 'This one rests now. Machi asks once more later, to compare with the lines you practise.',

    fix: 'Fix it', fixAsk: 'Only the part that broke.', fixLabel: function (lead) { return 'Type the missing part' + (lead ? ', after “' + lead + '”' : ''); }, fixOk: 'That is it.', fixNo: 'Now it is whole again.', blank: 'the missing part',

    pocketTitle: 'One for next time', pocketSub: 'Pick a line to take along. Run it in your head once before you come back.', notToday: 'Not today',
    callAsk: 'How will it go?', calls: [['every', 'Every word'], ['slip', 'A slip or two'], ['help', 'I will need help']],
    knockYes: 'That’s it, thank you!', knockNo: function (a) { return 'Ah, “' + String(a).replace(/[.]$/, '') + '”. Thank you anyway!'; }, knock: function (who) { return who + ' is at the door'; },
    fieldsAsk: 'What should your lines be about?', fieldsSub: 'Tap as many as you like.', surprise: 'Surprise me', fieldsGo: function (n) { return n ? 'Use ' + (n === 1 ? 'this field' : 'these ' + n) : 'Surprise me'; },
    soundAsk: 'Is sound fine here?', soundSub: 'Some lines can come by ear. You hear them once, then write them.', soundYes: 'Yes, sound is fine', soundNo: 'No, only to read',
    undo: 'Undo', undone: 'Changed back.',

    // the first rehearsal: one short sentence a step, where the eye is, never two at once
    tut: {
      look1: 'Read this line. In a minute you tell it back, word for word.',
      look2: 'One more. The first line waits in its lantern up there.',
      tell1: { letters: 'The first line, from memory: type the first letter of each word.', type: 'The first line, from memory: type it word for word.', tiles: 'The first line, from memory: tap its pieces in order.' },
      whole: 'This word is typed whole. Then space.',
      digits: 'This number is typed in digits. Then space.',
      done1: 'Your score: how many words, and how long the line had been away.',
      miss1: 'Lit words were exact. Fix it asks only for the part that broke.',
      tell2: 'Now the second one. If you are stuck, Line! gives the next word.',
      look3: 'A third line. Then they come back, one by one.',
      tell3: 'The third line, from memory.',
      last: 'Last call: each line once more, after a longer wait.',
      quick: 'This time just say it, then check yourself.',
      pocket: 'Take one line along: next time it is the first thing asked.'
    },

    explain: 'Explain', explainWait: 'Asking the AI helper…', explainTag: 'AI-made', explainFail: 'The AI helper could not explain this one. Your result is kept as it is.',
    pieceOf: function (f) { return '“' + f.piece.title + '” by ' + f.piece.by + (f.piece.recital ? ' · lines ' + (f.piece.from + 1) + '–' + f.piece.to : ' · line ' + (f.piece.line + 1) + ' of ' + f.piece.n); },
    recite: 'Recite these lines from memory, in order.', reciteFirst: 'For the first time in one go: these lines from memory, in order.', pieceNext: 'What comes next?',
    cup: function (t) { var c = t.cup || { k: 1, of: 1 }; return 'Weekly Cup · line ' + c.k + ' of ' + c.of; },
    fromText: function (f) { return 'From “' + f.mat.title + '”' + (f.mat.part && f.mat.part !== f.mat.title ? ', ' + f.mat.part : ''); },
    matStart: function (f) { return 'It starts “' + f.mat.first + '…”'; },

    resBest: 'new best,', resBack: 'comes back', resRead: 'only read', resLines: 'Your lines and how far they came back', resMore: function (n) { return n === 1 ? 'One more line' : n + ' more lines'; },
    // what comes next, in one sentence (n: M.wfw.nextUp; about: the line's field and topic, or null)
    resNext: function (kind, about) {
      return 'What comes next: ' + (kind === 'open' ? 'the line you took along' + (about ? ' (' + about + ')' : '') + ' opens your next rehearsal.'
        : kind === 'due' ? (about ? '“' + about + '” comes back first.' : 'the lines of the last days come back.')
        : kind === 'new' ? 'today’s lines come back from tomorrow, and there are new ones to take in.' : 'your lines rest and come back from tomorrow.');
    },
    followAsk: 'Keep these lines coming back? ', followWhat: 'Follow Word for word and it gets a few minutes of every session. You can rest it any time in You › Districts.',
    follow: 'Follow Word for word', followed: '✓ Following Word for word. Your lines come back from tomorrow.',

    practice: 'Practice: this one does not count.', tryOne: 'Try one', tryFirst: 'Try one first', start: 'Start', youRead: function (x) { return 'You read: “' + x + '”'; },
    spotTitle: 'Spot the original', spotFour: 'The four versions', spotAskAny: 'Which one is the original, word for word?',
    spotAskWho: function (f) { return 'Which one did ' + nameOf(f.speaker) + ' say' + (f.place ? ' at ' + placeOf(f.place) : '') + ', word for word?'; },
    spotAskPiece: function (f) { return 'Which is the line from “' + f.piece.title + '”, word for word?'; },
    spotAsk: 'Only one of these is exactly what was said. The others say the same thing in other words.',
    spotRight: 'Yes, that is the original, word for word.',
    spotWrong: 'Close, but that one is reworded: its changed words are marked. The original has the tick.',
    spotIntro: 'Telling the exact words from a close rewording is a skill of its own: Machi trains it and uses it to check your progress.',

    ofWords: function (n, of) { return n + ' of ' + plural(of, 'word'); },
    quickTitle: 'Quick lines', quickReady: 'Quick lines: ready', quickDone: 'Quick lines: done',
    quickWhat: function (n) { return n + ' short lines in about four minutes. Each line shows for a few seconds, then you tell it back at once, word for word.'; },
    quickSame: 'Quick lines always run the same way, so your results can be compared over weeks.',
    quickCount: function (n) { return 'From here on the lines count: ' + n + ' of them, one after another. Each one shows for a few seconds and does not come back on screen, so read it once, carefully.'; },
    quickSurprise: 'A surprise', quickAsk: function (d) { return 'Your last Quick lines were ' + (d === 1 ? 'yesterday' : d + ' days ago') + '. Type any line from them that you still remember, word for word.'; },
    quickRep: 'That line came four times last time, without warning.', quickOnce: 'That line came once.', quickMatch: function (x) { return 'Closest match: “' + x + '”'; },
    quickWere: 'The two lines that came back four times were:', quickWhy: 'Repeats you never noticed can still stick. Quick lines measure exactly that, each time a little differently.',
    quickSum: function (n, pct) { return plural(n, 'line') + ', ' + (pct >= 100 ? 'every word exact.' : 'about ' + Math.max(1, Math.min(9, Math.round(pct / 10))) + ' words in ten exact.'); },
    quickNext: 'Some of today’s lines will matter again next time.'
  };
  // Overheard lines: a moment to listen, and days later a pleasant surprise (never a test sprung on the player).
  T.overHear = function (t) { var f = t.frame || {}; return 'Overheard at ' + placeOf(f.place) + '. ' + nameOf(f.speaker) + ' is talking about ' + f.cue + '.'; };
  T.overFirst = 'A moment to just listen. There is nothing to do.';
  T.overWho = function (t) { var f = t.frame || {}; return nameOf(f.speaker) + (f.place ? ' at ' + placeOf(f.place) : '') + (f.cue ? ' · ' + f.cue : ''); };
  T.overAsk = function (t) { var f = t.frame || {}; return (t.first ? 'A small surprise! ' : 'Another overheard line. ') + ago(t.ago || 2) + ', at ' + placeOf(f.place) + ', you overheard ' + nameOf(f.speaker) + ' talking about ' + f.cue + '. What did ' + heShe(f.speaker) + ' say?'; };
  T.overAskHow = 'Type what you remember. Every word you get counts, and nobody expects them all.';
  // "without trying" is true only of the first ask: after it, a player knows an ask may come (review2-science S6)
  T.overReact = function (first, idk, firstAsk) {
    if (idk || !first || !first.exact) return { mood: 'smile', text: firstAsk ? 'Most overheard words slip away. That is normal: this shows the memory you make without trying.' : 'Most overheard words slip away. That is normal for a line heard once.' };
    if (first.share === 1) return { mood: 'wow', text: 'Every word, from hearing it once, days ago!' };
    return { mood: 'grin', text: 'You kept ' + first.exact + ' of ' + first.total + ' words' + (firstAsk ? ' without even trying.' : ', from hearing it once.') };
  };
  T.overWhy = 'Overheard lines show the memory you make without effort: you heard this once, with nothing to do.';
  T.nameOf = nameOf; T.gapWords = gapWords; T.stationWords = stationWords;
  T.welcome = function (days) { return 'Welcome back' + (days >= 14 ? ' after a while' : '') + '! First, lines you most likely still know.'; };
  M.exWfwCopy = T;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
