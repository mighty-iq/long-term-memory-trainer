// Word for word, v2.1: what counts as spelling and what a figure is worth (CONTRACTS-6 §4; PLAN-v2.1 §3.4). Pure.
//  • Spelling is shown and never counted against the wording: British or American, an apostrophe, a slip of one letter that
//    makes no other word, and in a line that was heard its homophones.
//  • A figure is right by its value, in digits or in words ("1453" = "fourteen fifty-three" = "one thousand four hundred and
//    fifty-three", "5.2" = "five point two", "1st" = "first", "1/10" = "one tenth"); another value is a miss, never a slip.
//  • Units may be typed short ("9 cm"), a word with hyphens may be typed apart ("off by one"), and an old ending "’d" is "ed".
(function (M) { 'use strict';
  // ---------- British and American ----------
  // Stems whose spelling differs: 'british american'. Endings are carried over (colour|s|ed|ing …).
  const PAIRS = ('colour color|neighbour neighbor|harbour harbor|honour honor|favour favor|flavour flavor|labour labor|behaviour behavior|humour humor|vapour vapor|rumour rumor|armour armor|odour odor|savour savor|vigour vigor|' +
    'parlour parlor|tumour tumor|rigour rigor|valour valor|clamour clamor|splendour splendor|ardour ardor|candour candor|saviour savior|endeavour endeavor|mould mold|moult molt|smoulder smolder|plough plow|' +
    'centre center|metre meter|litre liter|theatre theater|fibre fiber|calibre caliber|sabre saber|lustre luster|sombre somber|meagre meager|spectre specter|sceptre scepter|kilometre kilometer|centimetre centimeter|' +
    'millimetre millimeter|millilitre milliliter|nanometre nanometer|goitre goiter|mitre miter|accoutre accouter|' +
    'defence defense|offence offense|licence license|pretence pretense|practise practice|grey gray|tyre tire|kerb curb|storey story|cheque check|programme program|catalogue catalog|dialogue dialog|analogue analog|monologue monolog|' +
    'sceptic skeptic|sceptical skeptical|scepticism skepticism|sulphur sulfur|aluminium aluminum|jewellery jewelry|pyjamas pajamas|moustache mustache|draught draft|gauge gage|artefact artifact|cosy cozy|doughnut donut|' +
    'omelette omelet|whisky whiskey|yoghurt yogurt|judgement judgment|acknowledgement acknowledgment|ageing aging|skilful skillful|wilful willful|fulfil fulfill|enrol enroll|instalment installment|instil instill|distil distill|' +
    'anaemia anemia|anaemic anemic|haemoglobin hemoglobin|haemorrhage hemorrhage|oesophagus esophagus|foetus fetus|foetal fetal|paediatric pediatric|orthopaedic orthopedic|manoeuvre maneuver|encyclopaedia encyclopedia|' +
    'mediaeval medieval|archaeology archeology|archaeologist archeologist|aesthetic esthetic|diarrhoea diarrhea|oestrogen estrogen|caesium cesium|leukaemia leukemia|algae algea|' +
    'aeroplane airplane|maths math|mum mom|disc disk|axe ax|pedlar peddler|gaol jail|sulphate sulfate|sulphuric sulfuric|carcase carcass|cypher cipher|syrup sirup|' +
    'learnt learned|burnt burned|spelt spelled|dreamt dreamed|leapt leaped|leant leaned|spoilt spoiled|smelt smelled|spilt spilled|dwelt dwelled|mister mr|missus mrs|doctor dr|versus vs').split('|').map((x) => x.split(' '));
  const L_STEMS = new Set('travel cancel level label model signal marvel jewel counsel fuel dial quarrel channel tunnel panel pencil equal total rival shovel snorkel spiral initial grovel libel unravel swivel towel trial funnel duel refuel chisel kennel parcel'.split(' '));
  const SUFFIX = "(s|es|d|ed|ing|er|ers|ful|fully|less|able|ably|ite|ites|al|ally|hood|hoods|ly|y|ist|ists|ship|'s)?";
  const RULES = [];
  for (const [b, a] of PAIRS) {
    if (/[bcdgrtsk]re$/.test(b)) { const s = b.slice(0, -2); RULES.push([new RegExp('^' + s + 're' + "(s|d|'s)?$"), s + 'er'], [new RegExp('^' + s + 'ring$'), s + 'ering']); }
    else {
      RULES.push([new RegExp('^' + b + SUFFIX + '$'), a]);
      if (/e$/.test(b) && /e$/.test(a)) RULES.push([new RegExp('^' + b.slice(0, -1) + '(ing|er|ers|able)$'), a.slice(0, -1)]); // practising, licensing
    }
  }
  const usCache = new Map();
  // The American form of a word (or the word itself); two words with one American form are the same word
  function us(w) {
    if (usCache.has(w)) return usCache.get(w);
    let out = w;
    for (const [re, a] of RULES) { const m = re.exec(w); if (m) { let e = m[1] || ''; if (/er$/.test(a) && e === 'd') e = 'ed'; out = a + e; break; } }
    let m = /^(.{2,})is(e|es|ed|er|ers|ing|ation|ations|able)$/.exec(out); if (m) out = m[1] + 'iz' + m[2];
    m = /^(.{2,})ys(e|es|ed|er|ing)$/.exec(out); if (m) out = m[1] + 'yz' + m[2];
    m = /^(.*[aeiou])ll(ed|ing|er|ers|ous|or|ors)$/.exec(out); if (m && L_STEMS.has(m[1] + 'l')) out = m[1] + 'l' + m[2];
    m = /^(to|after|back|for|up|down|in|out|on|home|north|south|east|west)wards$/.exec(out); if (m) out = m[1] + 'ward';
    if (usCache.size > 6000) usCache.clear();
    usCache.set(w, out);
    return out;
  }

  // ---------- homophones (heard lines only) ----------
  const HOMO = {};
  ("their there they're|to too two|your you're|whose who's|for four fore|by buy bye|no know|knot not|new knew gnu|one won|son sun|sea see|seas sees seize|meet meat mete|week weak|piece peace|hole whole|right write rite wright|" +
    'hour our|hear here|brake break|tide tied|tail tale|sail sale|bare bear|pair pear pare|stair stare|stairs stares|fair fare|flour flower|grate great|male mail|plain plane|plains planes|rain reign rein|red read|road rode rowed|role roll|root route|roots routes|sight site cite|' +
    'steal steel|waist waste|wait weight|way weigh|ways weighs|weather whether|wood would|principal principle|stationary stationery|led lead|passed past|allowed aloud|board bored|cell sell|cells sells|cent sent scent|coarse course|courses coarses|dear deer|dew due|die dye|' +
    'eight ate|eye i|feet feat|find fined|flea flee|hair hare|heal heel|higher hire|him hymn|key quay|keys quays|knight night|knights nights|lessen lesson|loan lone|made maid|main mane|mist missed|morning mourning|none nun|oar or ore|oars ores|pale pail|pane pain|peak pique|' +
    'peer pier|piers peers|plum plumb|pole poll|poles polls|pour pore poor|pray prey|profit prophet|rap wrap|ring wring|rings wrings|ceiling sealing|seam seem|serial cereal|sew so sow|shore sure|soar sore|sole soul|some sum|stake steak|straight strait|tax tacks|team teem|threw through|' +
    'throne thrown|toe tow|vain vane vein|vale veil|whale wail|wear ware where|which witch|yoke yolk|gate gait|gates gaits|bell belle|berth birth|bow bough|bread bred|chord cord|council counsel|current currant|currents currants|fort fought|forth fourth|foul fowl|freeze frees frieze|' +
    'guest guessed|groan grown|hall haul|heard herd|idle idol|knead need|leak leek|links lynx|medal meddle|metal mettle|miner minor|muscle mussel|muscles mussels|naval navel|pact packed|patients patience|pause paws|practise practice|presents presence|raise rays raze|real reel|' +
    'sauce source|scene seen|side sighed|sign sine|slay sleigh|stile style|storey story|tea tee|tern turn|terns turns|tire tyre|tires tyres|told tolled|warn worn|watt what|wine whine|world whirled|air heir|ascent assent|bail bale|ball bawl|beach beech|bean been|beat beet|' +
    'blew blue|border boarder|boulder bolder|boy buoy|boys buoys|choose chews|clause claws|core corps|creak creek|crews cruise|cue queue|days daze|discreet discrete|dough doe|earn urn|you ewe yew|faint feint|fate fete|fir fur|flair flare|flew flu flue|gilt guilt|heart hart|hoard horde|' +
    'hoarse horse|kernel colonel|lain lane|load lode|manner manor|mode mowed|moor more|pedal peddle|pi pie|prince prints|reed read|rest wrest|wrote rote|rough ruff|rung wrung|rye wry|saw sore soar|shoe shoo|sighs size|slight sleight|step steppe|surge serge|taught taut|throws throes|' +
    'timber timbre|troop troupe|wade weighed|war wore|wave waive|weed we\'d|wet whet|its it\'s|hold holed|bored board|rows rose|row roe|cast caste|tracks tracts|ports sports|gale gail|mass mace|chute shoot|cymbal symbol|dual duel|gamble gambol|lie lye|mare mayor|night knight|' +
    'pores pours|seat cete|sell cell|tents tense|time thyme|tolls tales|vial vile|weir we\'re|whirl whorl').split('|').forEach((g, i) => g.split(' ').forEach((w) => { (HOMO[w] = HOMO[w] || []).push(i); }));
  const homophone = (t, a) => { const x = HOMO[t], y = HOMO[a]; return !!(x && y && x.some((i) => y.indexOf(i) >= 0)); };

  // ---------- figures ----------
  const UNIT = { zero: 0, nought: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const BIG = { hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
  const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30 };
  const SPLIT = Object.keys(UNIT).concat(Object.keys(TENS), Object.keys(BIG), Object.keys(ORD)).sort((a, b) => b.length - a.length);
  // 'twentyfive' → ['twenty', 'five']; 'thirtytwobit' → ['thirty', 'two', 'bit']; '32bit' → ['32', 'bit']; null when it holds no number
  const partCache = new Map();
  function parts(w) {
    if (partCache.has(w)) return partCache.get(w);
    let out = null, m;
    if (/^\d+$/.test(w)) out = [w];
    else if ((m = /^(\d+)([a-z]+)$/.exec(w))) out = [m[1], m[2]];
    else if ((m = /^([a-z]+)(\d+)$/.exec(w))) out = [m[1], m[2]];
    else if (w in UNIT || w in TENS || w in BIG || w in ORD) out = [w];
    else {
      const head = (s) => SPLIT.find((x) => s.indexOf(x) === 0 && s.length > x.length) || null, h = head(w);
      if (h && (h in UNIT || h in TENS)) { const r = parts(w.slice(h.length)); if (r && (h in TENS || r.length)) out = [h].concat(r); else if (/^(bit|bits|spot|fold|way|year|point|halves|thirds|quarters|fifths|sixths|sevenths|eighths|ninths|tenths)$/.test(w.slice(h.length))) out = [h, w.slice(h.length)]; }
      else if ((m = /^([a-z]{3,})(zero|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)$/.exec(w)) && /^(non|carbon|uranium|route|platform|type)$/.test(m[1])) out = [m[1], m[2]];
    }
    if (partCache.size > 6000) partCache.clear();
    partCache.set(w, out);
    return out;
  }
  const NUMISH = (x) => /^\d+$/.test(x) || x in UNIT || x in TENS || x in BIG;
  // One scoring word that is a number by itself (digits, or number words run together)
  function isNum(w) { const p = parts(w); return !!p && p.every(NUMISH); }
  // A scoring word that holds a figure ("thirty", "twenty-five", "32-bit", "two-thirds"); "one" is mostly a pronoun
  function figure(w) { if (/\d/.test(w)) return true; if (w === 'one' || w === 'oh') return false; const p = parts(w); return !!p && p.some(NUMISH); }
  // Every value a run of number words or digits can mean: cardinal, a year said in pairs, digits one by one, a decimal
  function values(atoms) {
    const out = new Set(), n = atoms.length;
    if (!n) return out;
    if (n === 1 && /^\d+$/.test(atoms[0])) { out.add(+atoms[0]); return out; }
    const pt = atoms.indexOf('point');
    if (pt >= 0) {
      const a = pt ? Array.from(values(atoms.slice(0, pt))) : [0], tail = atoms.slice(pt + 1);
      if (tail.length && tail.every((x) => /^\d+$/.test(x) || (x in UNIT && UNIT[x] < 10))) { const d = tail.map((x) => (/^\d+$/.test(x) ? x : String(UNIT[x]))).join(''); for (const v of a) out.add(+(v + '.' + d)); }
      return out;
    }
    // cardinal: [below hundred] hundred [and] [below hundred] thousand …
    const c = cardinal(atoms); if (c != null) out.add(c);
    // pairs (years): nineteen seventy-four, nineteen oh three, ten twenty-one, four seventy-six
    if (atoms.indexOf('and') < 0 && !atoms.some((x) => x in BIG)) {
      for (let k = 1; k < n; k++) {
        const a = below(atoms.slice(0, k)), oh = atoms[k] === 'oh' || atoms[k] === 'zero', b = oh ? below(atoms.slice(k + 1)) : below(atoms.slice(k));
        if (a != null && a > 0 && b != null && (oh ? b < 10 && b > 0 : b >= 10)) out.add(a * 100 + b);
      }
      if (n >= 2 && atoms.every((x) => (x in UNIT && UNIT[x] < 10) || /^\d$/.test(x))) out.add(+atoms.map((x) => (x in UNIT ? UNIT[x] : x)).join(''));
    }
    return out;
  }
  function below(a) { // 1 to 99 in words or digits
    if (a.length === 1) return /^\d{1,2}$/.test(a[0]) ? +a[0] : a[0] in UNIT ? UNIT[a[0]] : a[0] in TENS ? TENS[a[0]] : null;
    if (a.length === 2 && a[0] in TENS && a[1] in UNIT && UNIT[a[1]] > 0 && UNIT[a[1]] < 10) return TENS[a[0]] + UNIT[a[1]];
    return null;
  }
  function cardinal(a) {
    let total = 0, cur = null, last = Infinity, i = 0;
    while (i < a.length) {
      const x = a[i];
      if (x === 'and') { if (cur == null && !total) return null; if (i === a.length - 1) return null; i++; continue; }
      if (x === 'a') { if (!(a[i + 1] in BIG) || cur != null) return null; cur = 1; i++; continue; }
      if (x === 'hundred') { if (cur == null || cur >= 100) return null; cur *= 100; i++; continue; }
      if (x in BIG && cur == null && i && a[i - 1] in BIG && BIG[x] > last && total < BIG[x]) { total *= BIG[x]; last = BIG[x]; i++; continue; } // "two thousand million"
      if (x in BIG) { if (cur == null || BIG[x] >= last) return null; total += cur * BIG[x]; last = BIG[x]; cur = null; i++; continue; }
      const two = below(a.slice(i, i + 2)), one = below(a.slice(i, i + 1));
      const v = two != null ? two : one != null ? one : /^\d+$/.test(x) ? +x : null;
      if (v == null) return null;
      if (cur != null && (cur < 100 || cur % 100 !== 0 || v >= 100)) return null;
      cur = (cur || 0) + v; i += two != null ? 2 : 1;
    }
    return total + (cur || 0);
  }
  // The number phrases of a run of scoring words: [{ s, e, vals:Set }] (longest first from the left). dec(i): the value of a
  // decimal written in digits that starts at word i ("99.8" is two scoring words), or null; such a phrase has dec: true.
  function phrases(ws, dec) {
    const out = [];
    for (let i = 0; i < ws.length;) {
      const d = dec ? dec(i) : null;
      if (d) { out.push({ s: i, e: i + d.n, vals: new Set([d.v]), dec: true }); i += d.n; continue; }
      let atoms = [], best = null, any = false;
      for (let k = i; k < Math.min(ws.length, i + 9); k++) {
        const w = ws[k], p = parts(w), ok = p && p.every(NUMISH);
        if (!ok && !((w === 'and' && any) || (w === 'a' && k === i) || (w === 'point' && any))) break;
        if (dec && dec(k)) break;
        atoms = atoms.concat(ok ? p : [w]);
        if (ok) any = true;
        if (!any || !ok) continue;
        const v = values(atoms);
        if (v.size) best = { s: i, e: k + 1, vals: v };
      }
      if (best) { out.push(best); i = best.e; } else i++;
    }
    return out;
  }
  const meetVals = (a, b) => { for (const v of a) if (b.has(v)) return true; return false; };
  // The answer's words with every figure that has the value of one of the line's figures written the way the line writes it.
  // T: the line's scoring words [{ n, d }], shown: its display words; A: the answer's words.
  function fitFigures(T, shown, A) {
    const Tn = T.map((t) => t.n);
    if (!Tn.some((w) => parts(w))) return A;
    const dec = (i) => { const t = T[i], m = shown && t.d != null && (i === 0 || T[i - 1].d !== t.d) ? /\d+[.]\d+/.exec(shown[t.d]) : null; return m && T[i + 1] && T[i + 1].d === t.d ? { v: +m[0], n: 2 } : null; };
    const G = phrases(Tn, dec).map((g) => Object.assign(g, { toks: Tn.slice(g.s, g.e) })), P = phrases(A, null), used = new Set();
    if (!G.length || !P.length) return tie(Tn, A);
    // pair them up in the order of the line (a wrong figure takes the place of the line's own), then the rest by value
    const put = [], D = [];
    for (let i = 0; i <= P.length; i++) { D.push([]); for (let j = 0; j <= G.length; j++) D[i].push(!i || !j ? i + j : Math.min(D[i - 1][j - 1] + (meetVals(G[j - 1].vals, P[i - 1].vals) ? 0 : 1), D[i - 1][j] + 1, D[i][j - 1] + 1)); }
    const pair = (i, k) => { used.add(k); put.push([P[i], G[k].toks]); };
    for (let i = P.length, j = G.length; i > 0 && j > 0;) { const eq = meetVals(G[j - 1].vals, P[i - 1].vals); if (D[i][j] === D[i - 1][j - 1] + (eq ? 0 : 1)) { if (eq) pair(i - 1, j - 1); i--; j--; } else if (D[i][j] === D[i - 1][j] + 1) i--; else j--; }
    P.forEach((p, i) => { if (!put.some((x) => x[0] === p)) { const k = G.findIndex((g, n) => !used.has(n) && meetVals(g.vals, p.vals)); if (k >= 0) pair(i, k); } });
    // a figure of another value becomes one word, so that it reads as one wrong figure beside the line's: always when the
    // line writes digits, and when the line's own number words are all in it ("two hundred" for "two", "5.02" for "5.2")
    const free = G.map((g, i) => i).filter((i) => !used.has(i)), within = (g, l) => { let k = 0; for (const w of l) if (w === g[k]) k++; return k === g.length; };
    for (const p of P) if (!put.some((x) => x[0] === p) && p.e - p.s > 1 && free.some((i) => G[i].dec || (G[i].toks.length === 1 && /^\d+$/.test(G[i].toks[0])) || within(G[i].toks, A.slice(p.s, p.e)))) { const v = Array.from(p.vals)[0]; put.push([p, [String(v)]]); }
    const out = [];
    for (let i = 0; i < A.length;) { const x = put.find((y) => y[0].s === i); if (x) { x[1].forEach((w) => out.push(w)); i = x[0].e; } else out.push(A[i++]); }
    return tie(Tn, out);
  }
  // Numbers inside a word: "32-bit" = "thirty-two bit", "carbon-14" = "carbon fourteen", "seven-spot" = "7-spot"
  const keyOf = (w) => { const p = parts(w); if (!p || p.every(NUMISH) || p.length < 2) return null; const num = p.filter(NUMISH), rest = p.filter((x) => !NUMISH(x)).join(''), v = Array.from(values(num)); return v.length ? (NUMISH(p[0]) ? v[0] + rest : rest + v[0]) : null; };
  function tie(Tn, A) {
    const want = {};
    Tn.forEach((w) => { const k = keyOf(w); if (k) want[k] = w; });
    if (!Object.keys(want).length) return A;
    const out = [];
    for (let i = 0; i < A.length; i++) {
      let hit = null;
      for (let n = Math.min(4, A.length - i); n >= 1 && !hit; n--) { const k = keyOf(A.slice(i, i + n).join('')); if (k && want[k] && !(/\d$/.test(k) && A[i + n] && isNum(A[i + n]))) hit = [want[k], n]; } // (the figure must end there)
      if (hit) { out.push(hit[0]); i += hit[1] - 1; } else out.push(A[i]);
    }
    return out;
  }
  // The place an ordinal names: "1st", "first" → 1, "29th", "twenty-ninth" → 29; null for any other word
  function ordVal(w) {
    const m = /^(\d+)(st|nd|rd|th)$/.exec(w); if (m) return +m[1];
    const p = parts(w), l = p && p[p.length - 1]; if (!l || !(l in ORD)) return null;
    return p.length === 1 ? ORD[l] : p.length === 2 && p[0] in TENS && ORD[l] < 10 ? TENS[p[0]] + ORD[l] : null;
  }
  // "29" in the line, "the twenty-ninth of May" or "29th" in the answer: the same figure
  const ordinal = (shownWord, t, a) => !!shownWord && /^\d+\D?$/.test(shownWord) && ordVal(a) === parseInt(shownWord, 10);
  // "Goedel" for "Gödel" (enNorm folds the accent itself: "Godel"); shownWord: the word as the line shows it
  const UML = { ä: 'ae', ö: 'oe', ü: 'ue', ø: 'oe', å: 'aa', ß: 'ss', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', Ø: 'Oe', Å: 'Aa' };
  const umlaut = (shownWord, a) => { const w = String(shownWord || '').normalize('NFC'); return /[äöüøåßÄÖÜØÅ]/.test(w) && M.wfwScore.enNorm(w.replace(/[äöüøåßÄÖÜØÅ]/g, (c) => UML[c])).indexOf(a) >= 0; };
  // Fractions typed in digits: "1/10" stays one word (frac1x10) until the line says how it names it
  const FRAC = { 2: ['half', 'halves'], 3: ['third', 'thirds'], 4: ['quarter', 'quarters'], 5: ['fifth', 'fifths'], 6: ['sixth', 'sixths'], 7: ['seventh', 'sevenths'], 8: ['eighth', 'eighths'], 9: ['ninth', 'ninths'], 10: ['tenth', 'tenths'],
    12: ['twelfth', 'twelfths'], 16: ['sixteenth', 'sixteenths'], 20: ['twentieth', 'twentieths'], 32: ['thirtysecond', 'thirtyseconds'], 100: ['hundredth', 'hundredths'], 1000: ['thousandth', 'thousandths'] };
  // → its words as the line has them: "a tenth", "one tenth", "two thirds", after a whole number "and a sixteenth"
  function fracWords(w, Tn, before) {
    const m = /^frac(\d+)x(\d+)$/.exec(w); if (!m) return null;
    const n = +m[1], f = FRAC[+m[2]], word = f[n > 1 ? 1 : 0], at = (l) => Tn.some((x, i) => l.every((y, k) => Tn[i + k] === y));
    const lead = n > 1 ? [Object.keys(UNIT).find((k) => UNIT[k] === n) || String(n)] : ['a', 'an', 'one'].filter((x) => at([x, word])).slice(0, 1);
    const l = (n > 1 || lead.length ? lead : at([word]) ? [] : [/^[aeiou]/.test(word) ? 'an' : 'a']).concat(word);
    return before && isNum(before) && at(['and'].concat(l)) ? ['and'].concat(l) : l;
  }
  // Raw text before it is cut into words: "5 700" → 5700 ("5,700" is enNorm's), "5.2" → 5 point 2, % and ° in words, fractions
  // marked. text: the line (what it writes itself stays as it is)
  function prep(raw, text) {
    const has = (m) => !!text && String(text).indexOf(m) >= 0;
    return String(raw == null ? '' : raw).replace(/[\u00bc-\u00be\u2150-\u215e]/g, (c) => ' ' + c.normalize('NFKC')).replace(/\u2044/g, '/').replace(/(\d)[\u202f\u00a0 ](?=\d{3}(?!\d))/g, '$1')
      .replace(/\b(\d+)\/(\d+)\b/g, (m, a, b) => (FRAC[+b] && +a > 0 && +a < +b && !has(m) ? ' frac' + a + 'x' + b + ' ' : m)).replace(/(\d)\.(\d+)/g, (m, a, b) => a + ' point ' + b.split('').join(' ') + ' ')
      .replace(/%/g, ' per cent ').replace(/\u00b0(?:\s*[cC]\b)?/g, ' degrees ').replace(/&/g, ' and ');
  }
  // Units typed short, by their American name
  const SHORT = { mm: 'millimeter', cm: 'centimeter', m: 'meter', km: 'kilometer', nm: 'nanometer', mg: 'milligram', g: 'gram', kg: 'kilogram', ml: 'milliliter', l: 'liter', ms: 'millisecond', s: 'second', sec: 'second', min: 'minute', h: 'hour', hr: 'hour', hrs: 'hour',
    in: 'inch', ft: 'foot', lb: 'pound', lbs: 'pound', oz: 'ounce' };
  const oneOf = (w) => (w === 'feet' ? 'foot' : w === 'inches' ? 'inch' : w.replace(/s$/, ''));
  const unit = (t, a) => a in SHORT && oneOf(us(t)) === SHORT[a];
  const bareWord = (w) => w.replace(/'/g, '');
  const oldEnd = (w) => (w.length > 4 ? w.replace(/'d$/, 'ed') : w); // "cloud-capp'd" is "cloud-capped" ("I'd" and "he'd" stay)
  // The same word in another spelling: → 'variant' (British or American, 1st, cm, ’d for ed), 'mark' (an apostrophe),
  // 'sound' (heard lines), or null
  function same(t, a, heard) {
    if (t === a) return null;
    if (isNum(t) || isNum(a)) return heard && homophone(t, a) && !/^\d/.test(t + a) ? 'sound' : null;
    if (/\d/.test(t + a)) { const o = ordVal(t); return o != null && o === ordVal(a) ? 'variant' : null; }
    if (bareWord(t) === bareWord(a)) return 'mark';
    if (bareWord(oldEnd(t)) === bareWord(oldEnd(a)) || unit(t, a)) return 'variant';
    if (us(t) === us(a)) return 'variant';
    return heard && homophone(t, a) ? 'sound' : null;
  }
  // contractions written without their apostrophe ("dont"), unless the line has that very word
  const NOAP = { dont: "don't", doesnt: "doesn't", didnt: "didn't", isnt: "isn't", arent: "aren't", wasnt: "wasn't", werent: "weren't", hasnt: "hasn't", havent: "haven't", hadnt: "hadn't", couldnt: "couldn't", wouldnt: "wouldn't", shouldnt: "shouldn't",
    mustnt: "mustn't", cant: "can't", wont: "won't", im: "i'm", ive: "i've", youre: "you're", youve: "you've", theyre: "they're", theyve: "they've", weve: "we've", thats: "that's", whats: "what's", theres: "there's" };

  M.wfwSpell = { us, homophone, parts, isNum, figure, values, phrases, fitFigures, ordinal, ordVal, umlaut, prep, fracWords, SHORT, same, NOAP };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
