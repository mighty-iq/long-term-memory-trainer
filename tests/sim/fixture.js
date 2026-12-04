// Synthetic content in the CONTRACTS section 2 shapes, for engine tests and simulations (not real Japanese vocabulary).
// Needs M.rng and M.match loaded. M.fixture.content({ words: N, seed }) -> content object.
(function (M) { 'use strict';
  const ROWS = [['a', 'あいうえお', ['a', 'i', 'u', 'e', 'o']], ['ka', 'かきくけこ', ['ka', 'ki', 'ku', 'ke', 'ko']], ['sa', 'さしすせそ', ['sa', 'shi', 'su', 'se', 'so']],
    ['ta', 'たちつてと', ['ta', 'chi', 'tsu', 'te', 'to']], ['na', 'なにぬねの', ['na', 'ni', 'nu', 'ne', 'no']], ['ha', 'はひふへほ', ['ha', 'hi', 'fu', 'he', 'ho']],
    ['ma', 'まみむめも', ['ma', 'mi', 'mu', 'me', 'mo']], ['ya', 'やゆよ', ['ya', 'yu', 'yo']], ['ra', 'らりるれろ', ['ra', 'ri', 'ru', 're', 'ro']], ['wa', 'わをん', ['wa', 'wo', 'n']]];
  const TWINS = [['あ', 'お'], ['ぬ', 'め'], ['ね', 'れ'], ['わ', 'れ'], ['る', 'ろ'], ['は', 'ほ'], ['さ', 'ち'], ['い', 'り'], ['き', 'さ'], ['す', 'む']];
  const COLORS = ['red', 'blue', 'green', 'old', 'new', 'big', 'small', 'quiet', 'loud', 'cold', 'warm', 'sweet', 'sour', 'dark', 'bright', 'fast', 'slow', 'soft', 'hard', 'wet'];
  const THINGS = ['fox', 'bridge', 'lamp', 'river', 'basket', 'window', 'cloud', 'bell', 'garden', 'ladder', 'kettle', 'mirror', 'boat', 'stone', 'candle', 'drum', 'orchard', 'tunnel', 'ribbon', 'harbor', 'pillow', 'anchor', 'thread', 'market', 'lantern'];
  const SETS = ['food', 'travel', 'home', 'nature', 'body', 'time', 'work', 'town', 'tools', 'animals', 'clothes', 'weather'];
  function content(o) {
    o = o || {};
    const rng = M.rng.make('fixture/' + (o.seed || 1)), nW = o.words || 300, kana = [];
    for (const sc of ['h', 'k']) for (const [row, chars, rom] of ROWS) for (let i = 0; i < chars.length; i++) {
      const ch = sc === 'h' ? chars[i] : M.match.toKata(chars[i]);
      kana.push({ id: 'k:' + sc + ':' + ch, ch, script: sc, romaji: rom[i], row, kind: 'basic', audio: 'k:' + sc + ':' + ch, strokes: [], twins: [] });
    }
    for (const [a, b] of TWINS) for (const sc of ['h', 'k']) {
      const ca = sc === 'h' ? a : M.match.toKata(a), cb = sc === 'h' ? b : M.match.toKata(b);
      const ka = kana.find((k) => k.ch === ca && k.script === sc), kb = kana.find((k) => k.ch === cb && k.script === sc);
      if (ka.twins.indexOf(kb.id) < 0) ka.twins.push(kb.id); if (kb.twins.indexOf(ka.id) < 0) kb.twins.push(ka.id);
    }
    const hira = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわ';
    const places = ['station', 'cafe', 'park', 'school', 'shop', 'library', 'harbor', 'hill', 'temple', 'office', 'bakery', 'bridge'].map((id) => ({ id, jp: id, kana: id, en: id }));
    const people = ['yuki', 'ken', 'mei', 'taro', 'aya', 'sora', 'ren', 'hana', 'jun', 'kai'].map((id, i) => ({ id, jp: id, en: id, hue: i * 36 }));
    const words = [], sents = [], seen = {};
    for (let i = 0; i < nW; i++) {
      let k, g, tries = 0;
      do { k = ''; const len = 2 + rng.int(3); for (let j = 0; j < len; j++) k += hira[rng.int(hira.length)]; g = COLORS[rng.int(COLORS.length)] + ' ' + THINGS[rng.int(THINGS.length)]; tries++; } while ((seen[k] || seen[g]) && tries < 100);
      seen[k] = seen[g] = true;
      const id = 'w:' + String(i + 1).padStart(4, '0');
      const sIds = [];
      for (let s = 0; s < 2; s++) {
        const sid = 's:' + String(i * 2 + s + 1).padStart(5, '0');
        const pl = places[rng.int(places.length)].id, wh = people[rng.int(people.length)].id;
        // like the real sentences, few name a person in their text (every tenth word here); Scene shift keeps a named one
        const named = i % 10 === 0;
        sents.push({ id: sid, parts: [{ t: named ? wh : 'これ' }, { t: 'は' }, { t: k, w: id }], en: (named ? wh + ' sees' : 'This is') + ' the ' + g + '.', words: [id], target: id, place: pl, who: wh, level: 1, audio: sid });
        sIds.push(sid);
      }
      words.push({ id, lemma: k, kana: k, romaji: k, gloss: [g], pos: i % 5 === 0 ? 'verb' : 'noun', rank: i + 1, band: 1 + Math.floor(i / 100), accent: null, kanji: [], uk: false, set: SETS[i % SETS.length], loan: false, twins: [], audio: id, sents: sIds });
    }
    return { meta: { version: 'fixture' }, kana, words, sents, places, people, pseudo: [] };
  }
  M.fixture = { content };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
