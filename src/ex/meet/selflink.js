// "True for you?": the one-tap self-link that ends a First meeting (self-reference at encoding, O1 A37). A small
// template set, chosen by the word's part of speech and semantic set so the question fits the word. The answer
// itself is never judged; it is kept per word (state.game['meet:<itemId>']) for the self-reference comparison.
(function (M) { 'use strict';
  var WHEN = ['Today', 'This week', 'Longer ago', 'Never'];
  var YN = ['Yes', 'No'];
  var T = {
    see: { q: 'Think of real life. When did you last see one?', a: WHEN },
    do: { q: 'Picture yourself doing this. When did you last do it?', a: WHEN },
    around: { q: 'Look around you. Is anything like this right now?', a: YN },
    at: { q: 'When were you last at one?', a: WHEN },
    use: { q: 'When did you last use one?', a: WHEN },
    have: { q: 'When did you last have some?', a: WHEN },
    ride: { q: 'When did you last ride one?', a: WHEN },
    hear: { q: 'When did you last see or hear one?', a: WHEN },
    near: { q: 'Is there one near you right now?', a: YN },
    say: { q: 'When did you last say this, in any language?', a: WHEN },
    word: { q: 'Did this come up in your day today, in any language?', a: ['Yes', 'No', 'Not sure'] },
    feel: { q: 'Is this true for you right now?', a: ['Yes', 'A little', 'No'] },
    someone: { q: 'Does someone you know come to mind?', a: ['Yes', 'Not really'] },
    something: { q: 'Does something in your life come to mind?', a: ['Yes', 'Not really'] },
    picture: { q: 'Picture it in your own life. Got a picture?', a: ['Yes', 'Not really'] },
    body: { q: 'Point to yours, or touch it.', a: ['Done'] },
    way: { q: 'Point that way.', a: ['Done'] },
    count: { q: 'Count to it on your fingers or in your head.', a: ['Done'] },
    weather: { q: 'Is it like this where you are right now?', a: YN },
    season: { q: 'Is it this season where you are now?', a: YN },
    been: { q: 'Have you been there?', a: ['Yes', 'Not yet'] },
    spot: { q: 'Look around: is something in that spot right now?', a: YN },
    day: { q: 'Is this true of your day today?', a: YN }
  };
  // 'pos/set' first, then the part of speech; anything else gets 'word'.
  var BY = {
    'noun/place': 'at', 'noun/country': 'been', 'noun/object': 'use', 'noun/money': 'use', 'noun/food': 'have', 'noun/drink': 'have',
    'noun/animal': 'see', 'noun/nature': 'see', 'noun/body': 'body', 'noun/direction': 'way', 'noun/people': 'someone', 'noun/family': 'someone',
    'noun/media': 'hear', 'noun/sound': 'hear', 'noun/transport': 'ride', 'noun/home': 'near', 'noun/position': 'spot', 'noun/weather': 'weather',
    'noun/season': 'season', 'noun/time': 'picture', 'noun/colour': 'around', 'noun/study': 'do', 'noun/work': 'do', 'noun/communication': 'do',
    'noun/request': 'say', 'noun/language': 'word', 'noun/identity': 'word', 'noun/amount': 'word', 'noun/degree': 'word', 'noun/order': 'word',
    'noun/question': 'word', 'noun/time-adv': 'word',
    'verb/existence': 'word',
    'i-adj/feeling': 'feel', 'na-adj/feeling': 'feel', 'na-adj/liking': 'something', 'na-adj/skill': 'something', 'na-adj/truth': 'word',
    'i-adj/weather': 'weather', 'i-adj/speed': 'day', 'i-adj/taste': 'something',
    'adv/frequency': 'something',
    noun: 'see', verb: 'do', 'i-adj': 'around', 'na-adj': 'around', interj: 'say', expr: 'say', num: 'count', adv: 'word', pron: 'word', adn: 'word', counter: 'word'
  };
  function pick(word) {
    var id = BY[(word.pos || '') + '/' + (word.set || '')] || BY[word.pos] || 'word';
    var t = T[id] || T.word;
    return { id: id, q: t.q, a: t.a.slice() };
  }
  M.exSelf = { pick: pick, templates: T, by: BY };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
