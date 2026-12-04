// Styles for V4's screens (memory checks, placement, Wayfinding, meters, pooling), added as one <style> element when the
// script loads, like src/ex/style.js. Survey-sheet look: ink lines, tide cyan for information, vermilion for actions.
// Nothing here animates; probe stimuli sit on a fixed paper tile so they look the same in both themes.
(function (M) { 'use strict';
  var CSS = [
    /* probe frame */
    '.pb .pb-tag { margin: 0; text-transform: uppercase; letter-spacing: 0.06em; font-weight: 600; color: var(--tide-ink); }',
    '.pb .pb-title { margin: 0; font-size: 22px; line-height: 1.2; }',
    '.pb .pb-blurb, .pb .pb-inst, .pb .pb-q { margin: 0; font-size: 16px; line-height: 1.4; }',
    '.pb .pb-q { font-weight: 600; }',
    '.pb .pb-why { margin: 0; color: var(--ink-3); }',
    '.pb .pb-prog { margin: 0; color: var(--ink-2); }',
    '.pb .pb-note { margin: 0; color: var(--ink-3); }',
    '.pb .pb-go { display: flex; }',
    '.pb .pb-go .btn { flex: 1; }',
    '.pb .pb-list { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 4px; }',
    '.pb .pb-done { margin: 0; padding-left: 20px; }',
    '.pb .pb-verdict { margin: 0; font-weight: 600; }',
    '.pb .pb-demo-ans { margin: 0; }',
    /* expectation rating */
    '.pb-rate { display: flex; flex-direction: column; gap: 8px; }',
    '.pb-rate-row { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }',
    '.btn.pb-rate-b { min-height: 58px; padding: 4px 2px; display: flex; flex-direction: column; align-items: center; justify-content: center; }',
    '.btn.pb-rate-b > span { display: flex; flex-direction: column; align-items: center; gap: 2px; }',
    '.btn.pb-rate-b b { font-size: 20px; line-height: 1; }',
    '.pb-rl { font-size: 11.5px; color: var(--ink-3); line-height: 1.1; }',
    '.btn.pb-later { align-self: flex-start; }',
    /* cards and words */
    '.pb-card { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 10px; border: 1.5px solid var(--ink); border-radius: var(--r); background: var(--paper); min-height: 150px; }',
    '.pb-word { display: flex; flex-direction: column; align-items: center; gap: 2px; }',
    '.pb-kana { font-family: var(--ja); font-size: 40px; line-height: 1.15; }',
    '.pb-roma { font-size: 16px; color: var(--ink-2); letter-spacing: 0.04em; }',
    '.pb-jp { font-family: var(--ja); font-size: 20px; color: var(--ink-2); }',
    '.pb-mean { margin: 0; font-size: 22px; font-weight: 600; }',
    '.pb-ans { display: flex; flex-direction: column; gap: 10px; }',
    '.btn.pb-hear { align-self: center; }',
    /* glyphs and objects */
    '.pb-glyph { display: block; }',
    '.pb-g-line { stroke: #1B2129; stroke-width: 6.5; stroke-linecap: round; }',
    '.pb-g-dot { fill: #1B2129; }',
    '.pb-g-ring { fill: #FFFFFF; stroke: #1B2129; stroke-width: 4; }',
    '.pb-g-big { width: 116px; height: 116px; background: #F7F3EA; border-radius: 10px; }',
    '.pb-g-pair { width: min(118px, 30vw, 30vh); height: min(118px, 30vw, 30vh); background: #F7F3EA; border-radius: 10px; }',
    '.pb-g-opt { width: 74px; height: 74px; }',
    '.pb-pair { flex-direction: row; gap: 14px; }',
    '.pb-obj { display: block; }',
    '.pb-obj-bg { fill: #F7F3EA; }',
    '.pb-objbox .pb-obj { width: min(190px, 52vw, 40vh); height: min(190px, 52vw, 40vh); }',
    '.pb-objbox { min-height: min(212px, 46vh); }',
    '.pb-osn, .pb-sd { display: grid; gap: 8px; grid-template-columns: repeat(3, minmax(0, 1fr)); }',
    '.pb-sd { grid-template-columns: repeat(2, minmax(0, 1fr)); }',
    '.btn.pb-osn-b, .btn.pb-sd-b { min-height: 60px; font-size: 18px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 4px; }',
    '.btn.pb-osn-b > span { display: flex; flex-direction: column; align-items: center; }',
    '.pb-sub { display: block; font-size: 12px; font-weight: 400; color: var(--ink-3); }',
    '.pb-gopts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }',
    '.btn.pb-gopt { min-height: 88px; display: flex; align-items: center; justify-content: center; background: #F7F3EA; }',
    '.btn.pb-gopt .pb-g-line { stroke: #1B2129; }',
    /* time bar */
    '.pb-bar { height: 6px; border-radius: 3px; background: var(--grid); overflow: hidden; }',
    '.pb-bar-fill { display: block; height: 100%; width: calc(var(--p, 0) * 100%); background: var(--tide); }',
    /* map grid */
    '.pb-map { display: grid; grid-template-columns: repeat(var(--cols, 5), minmax(0, 1fr)); grid-template-rows: repeat(var(--rows, 5), minmax(0, 1fr)); gap: 5px; height: auto; width: min(300px, 84vw, 58vh); aspect-ratio: 1; padding: 5px; margin: 0 auto; background: #D9D3C4; border-radius: 10px; }',
    '.pb-map.is-hidden { visibility: hidden; }',
    '.btn.pb-cell { min-height: 0; min-width: 0; padding: 0; border: 0; border-radius: 4px; background: #F7F3EA; position: relative; display: flex; align-items: center; justify-content: center; }',
    '.btn.pb-cell:disabled { opacity: 1; cursor: default; }',
    '.pb-mini { width: 92%; height: 92%; position: absolute; inset: 4%; }',
    '.pb-pin { position: absolute; width: 14px; height: 14px; border-radius: 50%; background: var(--verm); border: 2px solid #fff; }',
    '.pb-mapside { display: flex; flex-direction: column; gap: 8px; }',
    '.pb-ask { display: flex; justify-content: center; }',
    '.pb-askobj { width: min(96px, 24vh); height: min(96px, 24vh); }',
    '.pb-num { margin: 0; font-size: 44px; font-weight: 700; text-align: center; }',
    '@media (orientation: landscape) and (max-height: 520px) {',
    '  .pb-map { width: min(270px, 74vh); }',
    '  .pb-kana { font-size: 32px; }',
    '  .pb-card { min-height: 110px; }',
    '  .pb-g-big { width: 92px; height: 92px; }',
    '  .btn.pb-osn-b, .btn.pb-sd-b { min-height: 54px; }',
    '}'
  ];
  if (typeof document !== 'undefined') {
    var st = document.createElement('style');
    st.setAttribute('data-owner', 'v4');
    st.textContent = CSS.join('\n');
    (document.head || document.documentElement).appendChild(st);
  }
  M.v4css = { add: function (rules) { if (typeof document === 'undefined') return; var s = document.createElement('style'); s.setAttribute('data-owner', 'v4'); s.textContent = rules.join('\n'); (document.head || document.documentElement).appendChild(s); } };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
