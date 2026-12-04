// Town places as survey-style line drawings (viewBox 320×96): thin ink lines, sepia construction lines and ground.
// Original drawings for this app. Unknown place ids get the generic street-corner drawing.
(function (M) { 'use strict';
  // p: ink paths · r: ink rects [x,y,w,h] · c: ink circles [cx,cy,r] · s: sepia dashed paths
  var D = {
    station: { p: ['M34 40L95 22L156 40', 'M95 32V28M95 32H98', 'M170 78H312M170 90H312', 'M176 76v4M188 76v4M200 76v4M212 76v4M224 76v4M236 76v4M248 76v4M260 76v4M272 76v4M284 76v4M296 76v4M308 76v4', 'M240 84V54'],
      r: [[40, 40, 110, 44], [85, 60, 20, 24], [50, 52, 18, 14], [122, 52, 18, 14], [220, 42, 40, 12]], c: [[95, 32, 6]], s: ['M10 84H160'] },
    platform: { p: ['M14 30H306', 'M60 30V74M160 30V74M260 30V74', 'M8 74H312M8 79H312', 'M8 90H312', 'M100 66H132M104 66V74M128 66V74M100 60H132', 'M204 30V38M236 30V38'],
      r: [[194, 38, 52, 14]], c: [], s: ['M8 86H312'] },
    cafe: { p: ['M24 30H176L168 44H32Z', 'M32 44q8 8 16 0q8 8 16 0q8 8 16 0q8 8 16 0q8 8 16 0q8 8 16 0q8 8 16 0q8 8 16 0q8 8 8 0', 'M210 64H262M236 64V84M224 84H248', 'M216 56H228V62Q222 67 216 62Z', 'M228 58h3v3h-3', 'M220 52q2-4 0-8M224 52q2-4 0-8'],
      r: [[30, 30, 140, 54], [44, 54, 60, 24], [120, 52, 28, 32]], c: [[142, 68, 1.5]], s: ['M10 84H300'] },
    school: { p: ['M250 84V58M290 84V58M250 64H290M250 72H290', 'M130 21V18M130 21H133'],
      r: [[40, 28, 180, 56], [115, 12, 30, 16], [52, 36, 18, 12], [80, 36, 18, 12], [162, 36, 18, 12], [190, 36, 18, 12], [52, 58, 18, 12], [80, 58, 18, 12], [162, 58, 18, 12], [190, 58, 18, 12], [120, 62, 20, 22]], c: [[130, 21, 5]], s: ['M10 84H310'] },
    park: { p: ['M60 64V84', 'M110 66V84', 'M252 64V84', 'M170 70H210M174 70V78M206 70V78M170 64H210', 'M292 84V42M286 40H298'],
      r: [], c: [[60, 46, 18], [110, 52, 14], [252, 44, 20], [292, 45, 3]], s: ['M130 84Q190 66 236 84', 'M10 84H310'] },
    shop: { p: ['M44 48H206L198 58H52Z', 'M60 48l-6 10M80 48l-4 10M100 48l-2 10M120 48v10M140 48l2 10M160 48l4 10M180 48l6 10', 'M62 70H122M62 77H122', 'M68 70v-4h6v4M84 70v-5h8v5M100 77v-4h6v4', 'M222 72l26 12M248 72l-26 12'],
      r: [[50, 24, 150, 60], [70, 30, 110, 14], [62, 62, 60, 22], [140, 60, 26, 24], [220, 72, 30, 12]], c: [], s: ['M10 84H310'] },
    home: { p: ['M60 84V46H160V84', 'M50 48L110 18L170 48', 'M140 32V18H150V38', 'M80 54V70M70 62H90', 'M190 84V66M205 84V66M220 84V66M235 84V66M250 84V66M265 84V66M280 84V66M190 72H280M190 78H280'],
      r: [[98, 60, 20, 24], [70, 54, 20, 16], [130, 54, 20, 16]], c: [[114, 72, 1.5]], s: ['M10 84H310'] },
    street: { p: ['M120 90L178 40M300 90L222 40', 'M200 88v-6M200 74v-6M200 60v-5M200 49v-4', 'M150 90h20M146 86h20M142 82h20', 'M300 84V30', 'M178 40H222'],
      r: [[18, 34, 40, 50], [62, 46, 30, 38], [294, 22, 12, 26]], c: [[300, 28, 2.5], [300, 35, 2.5], [300, 42, 2.5]], s: ['M10 84H118M252 84H312'] },
    library: { p: ['M40 34L120 16L200 34Z', 'M44 34H196V40H44Z', 'M60 40V74M84 40V74M108 40V74M132 40V74M156 40V74M180 40V74', 'M38 74H202M32 79H208M26 84H214', 'M236 84H304', 'M242 84V62h6V84M250 84V58h7V84M259 84V64h5V84M266 84V56h8V84M276 84V62h6V84M284 84l6-22 5 2-5 20'],
      r: [], c: [[120, 27, 3]], s: ['M10 84H24M216 84H312'] },
    hospital: { p: ['M124 26h12v6h6v12h-6v6h-12v-6h-6v-12h6Z', 'M110 64H150L156 70H104Z'],
      r: [[60, 18, 140, 66], [72, 30, 20, 12], [168, 30, 20, 12], [72, 50, 20, 12], [168, 50, 20, 12], [120, 70, 20, 14]], c: [], s: ['M10 84H310', 'M230 84V66H280V84'] },
    restaurant: { p: ['M120 0V20', 'M106 30L120 20L134 30Z', 'M64 64H176M76 64V84M164 64V84', 'M96 56H124Q122 64 110 64Q98 64 96 56Z', 'M104 50q2-4 0-8M112 50q2-4 0-8', 'M130 52L156 60M130 55L156 62', 'M140 60h22', 'M236 70L230 84M264 70L270 84', 'M238 40H262M238 48H258M238 56H262'],
      r: [[230, 32, 40, 38]], c: [], s: ['M10 84H310'] },
    office: { p: ['M77 6V84M95 6V84M113 6V84M60 20H130M60 34H130M60 48H130M60 62H130', 'M157 30V84M175 30V84M140 44H200M140 58H200M140 72H200', 'M240 84V70M228 70H252L248 60H232Z'],
      r: [[60, 6, 70, 78], [140, 30, 60, 54], [86, 70, 18, 14]], c: [], s: ['M10 84H310'] },
    town: { p: ['M30 84V54L50 40L70 54V84', 'M90 84V46H130V84', 'M150 84V58L172 44L194 58V84', 'M216 84V36H246V84', 'M266 84V60L284 48L302 60V84'],
      r: [[44, 66, 12, 18], [102, 58, 16, 12], [166, 66, 12, 18], [224, 46, 14, 10], [224, 62, 14, 10]], c: [], s: ['M8 84H312'] }
  };
  var ALIAS = { 'café': 'cafe', coffee: 'cafe', kissaten: 'cafe', store: 'shop', supermarket: 'shop', konbini: 'shop', house: 'home',
    road: 'street', corner: 'street', 'train-platform': 'platform', clinic: 'hospital', diner: 'restaurant', 'izakaya': 'restaurant', company: 'office', work: 'office' };
  function key(id) { id = String(id || '').toLowerCase(); return D[id] ? id : (ALIAS[id] || 'town'); }

  // draw(placeId, { ref }) -> <svg>. ref: a grid reference label such as 'C2'.
  function draw(id, o) {
    o = o || {};
    var sv = M.ui.svg, d = D[key(id)];
    var root = sv('svg', { viewBox: '0 0 320 96', class: 'place', 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid meet' });
    var gs = sv('g', { class: 'pl-s' }); d.s.forEach(function (p) { gs.appendChild(sv('path', { d: p })); }); root.appendChild(gs);
    var gi = sv('g', { class: 'pl-i' });
    d.p.forEach(function (p) { gi.appendChild(sv('path', { d: p })); });
    d.r.forEach(function (r) { gi.appendChild(sv('rect', { x: r[0], y: r[1], width: r[2], height: r[3] })); });
    d.c.forEach(function (c) { gi.appendChild(sv('circle', { cx: c[0], cy: c[1], r: c[2] })); });
    root.appendChild(gi);
    if (o.ref) root.appendChild(sv('text', { x: 6, y: 13, class: 'pl-ref' }, o.ref));
    return root;
  }
  M.ui = M.ui || {};
  M.ui.places = { draw: draw, ids: Object.keys(D), key: key };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
