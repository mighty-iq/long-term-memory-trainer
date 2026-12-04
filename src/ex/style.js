// Styles for the exercises and the placement screen, added as one <style> element when the script loads (the
// manifest's css list belongs to the shell; this keeps the exercises' styles inside src/ex). Survey-sheet look:
// ink lines, tide cyan for information, vermilion for actions. Nothing here animates.
(function (M) { 'use strict';
  var CSS = [
    /* captions, play buttons, practice rounds */
    '.ex-cap { margin: 0; font-size: 15px; line-height: 1.4; color: var(--ink-2); border-left: 3px solid var(--tide); padding: 2px 0 2px 10px; }',
    '.ex-plays { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }',
    '.btn.ex-play { border-color: var(--rule); color: var(--ink-2); font-weight: 600; }',
    '.trial.is-prac { border-top: 1.5px dashed var(--tide); }',
    '.ex-prac-head { display: flex; flex-direction: column; gap: 4px; }',
    '.ex-prac-tag { margin: 0; text-transform: uppercase; letter-spacing: 0.06em; font-weight: 600; color: var(--tide-ink); }',
    '.ex-prac-end { display: flex; flex-direction: column; gap: 10px; }',
    '.ex-prac-end p { margin: 0; }',
    '.ex-prac-verdict { font-weight: 600; }',
    '.ex-rule { border: 1.5px solid var(--ink); border-radius: var(--r); padding: 10px 12px; font-size: 15px; line-height: 1.45; }',
    '.ex-prac-next { color: var(--ink-2); }',
    '.choice.n3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }',
    '.ex-ask b { color: var(--ink); font-weight: 600; }',
    /* kana */
    '.kn-sub-note { font-size: 15px; color: var(--ink-3); }',
    '.kn-hear { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 4px 0; }',
    '.btn.kn-hearbtn { min-width: 132px; min-height: 72px; font-size: 20px; border-radius: 16px; }',
    '.aopts { display: grid; gap: 10px; grid-template-columns: repeat(2, minmax(0, 1fr)); }',
    '@media (min-width: 700px), (orientation: landscape) and (max-height: 520px) { .aopts.n6 { grid-template-columns: repeat(3, minmax(0, 1fr)); } }',
    '.aopt { position: relative; min-height: 56px; border: 1.5px solid var(--ink); border-radius: var(--r); background: var(--paper); color: var(--ink); font-size: 18px; font-weight: 600; cursor: pointer; touch-action: manipulation; display: flex; align-items: center; justify-content: center; gap: 8px; }',
    '.aopt .aopt-ic { font-size: 15px; color: var(--ink-3); }',
    '.aopt.is-picked { background: var(--ink); color: var(--paper); }',
    '.aopt.is-picked .aopt-ic { color: var(--paper); }',
    '.aopt.is-right { border-color: var(--tide-ink); box-shadow: inset 0 0 0 2px var(--tide-ink); }',
    '.aopt.is-wrong { border-color: var(--verm); box-shadow: inset 0 0 0 2px var(--verm); }',
    '.aopt[aria-disabled="true"] { cursor: default; }',
    '@media (hover: hover) and (pointer: fine) { .aopt:hover:not(.is-picked):not([aria-disabled="true"]) { background: var(--paper-2); } }',
    '.aopt-row { display: flex; gap: 10px; }',
    '.aopt-row .btn { flex: 1; }',
    /* first meeting */
    '.mt-word { display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; }',
    '.mt-lemma { font-size: clamp(32px, 9vw, 46px); font-weight: 600; line-height: 1.25; }',
    '.mt-lemma ruby rt { font-size: 0.4em; }',
    '.mt-gloss { font-size: 19px; font-weight: 600; }',
    '.mt-parts { font-size: 15px; color: var(--ink-2); display: flex; flex-wrap: wrap; gap: 4px 12px; justify-content: center; }',
    '.mt-part b { font-weight: 600; color: var(--ink); margin-right: 4px; }',
    '.mt-guessline { margin: 0; text-align: center; font-size: 15px; color: var(--ink-2); }',
    '.mt-say { margin: 0; text-align: center; font-size: 17px; }',
    '.mt-say [lang="ja"] { font-size: 22px; font-weight: 600; }',
    '.mt-self-q { margin: 0; text-align: center; font-size: 19px; font-weight: 600; line-height: 1.3; }',
    '.mt-small { display: flex; justify-content: center; align-items: baseline; gap: 10px; font-size: 18px; }',
    '.mt-small .mt-small-en { font-size: 15px; color: var(--ink-2); }',
    '.trial[data-ex="meet"] .scene .sent { font-size: clamp(19px, 5.2vw, 26px); line-height: 1.85; }',
    '.mt-act { display: flex; flex-direction: column; gap: 8px; }',
    '.kn-letters [lang="ja"], .kn-letters .tile { font-family: var(--font); }',
    '.rc-compact .scene-bg { display: none; }',
    '.trial .scene-cap .who { margin-left: auto; }',
    /* recall */
    '.rc-alone { display: flex; flex-direction: column; gap: 8px; }',
    '.rc-alone .scene .scene-bg { border-bottom: 0; }',
    '.rc-alone .stim-main ruby rt { font-size: 0.4em; }',
    '.rc-cue { margin: 0; text-align: center; font-size: clamp(24px, 7vw, 34px); font-weight: 600; line-height: 1.2; }',
    '.rc-listen { display: flex; flex-direction: column; align-items: center; gap: 8px; }',
    '.rc-listen .scene { width: 100%; }',
    /* placement */
    '.plc { max-width: 560px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; padding-top: 4px; }',
    '.plc-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: var(--tap); }',
    '.plc-prog { margin: 0; }',
    '.plc h1 { font-size: 24px; }',
    '.plc-q { margin: 0; font-size: 20px; font-weight: 600; line-height: 1.3; }',
    '.plc-q [lang="ja"] { font-weight: 400; color: var(--ink-2); }',
    '.plc p { margin: 0; }',
    '.plc-res { display: flex; flex-direction: column; gap: 12px; }',
    '.plc-score { font-size: 40px; font-weight: 600; line-height: 1; }',
    '.gate-bar { height: 4px; background: var(--rule); position: relative; }',
    '.gate-fill { position: absolute; left: 0; top: 0; bottom: 0; background: var(--ink); width: calc(var(--p, 0) * 100%); }',
    '.gate-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }',
    '.plc .choice .opt.ja { font-size: 30px; }',
    /* end of the first session */
    '.ex-first { border: 1.5px solid var(--tide); border-radius: var(--r); padding: 12px; display: flex; flex-direction: column; gap: 6px; }',
    '.ex-first p { margin: 0; }',
    /* sideways phones */
    '@media (orientation: landscape) and (max-height: 520px) {',
    '  .mt-lemma { font-size: 30px; }',
    '  .mt-gloss { font-size: 17px; }',
    '  .btn.kn-hearbtn { min-height: 56px; }',
    '  .rc-cue { font-size: 24px; }',
    '  .ex-rule { font-size: 14px; padding: 8px 10px; }',
    '  .ex-cap { font-size: 14px; }',
    '  .trial[data-ex="meet"] .scene .sent { font-size: 19px; line-height: 1.7; }',
    '  .trial[data-ex="meet"] .sent-en { padding-bottom: 6px; }',
    '  .plc { gap: 10px; }',
    '}'
  ].join('\n');
  function add() {
    if (typeof document === 'undefined' || document.getElementById('ex-style')) return;
    var s = document.createElement('style');
    s.id = 'ex-style';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  add();
  M.exStyle = { css: CSS, add: add };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
