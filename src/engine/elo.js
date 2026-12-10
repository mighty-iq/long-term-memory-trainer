// Elo / Pelanek-style ratings: learner theta per skill, item difficulty d. P = 1/k + (1 - 1/k) * sigmoid(theta - d).
(function (M) { 'use strict';
  const params = { alpha: 1, beta: 0.05 };
  const sig = (x) => 1 / (1 + Math.exp(-x));
  function p(theta, d, k) { const g = k > 1 ? 1 / k : 0; return g + (1 - g) * sig(theta - d); } // k: number of options (no guessing for k <= 1)
  // n = number of earlier updates (uncertainty function U(n) = alpha / (1 + beta n)). Returns new { theta, d, p }.
  // idk: an "I don't know" answer (CONTRACTS-3 §2; R7 §7.2) is a plain "not known", not a failed guess, so it is scored
  // without the guessing floor (k = 1); it is never correct.
  function update(theta, d, correct, n, k, idk) {
    if (idk) { correct = false; k = 1; }
    const P = p(theta, d, k), U = params.alpha / (1 + params.beta * (n || 0)), e = (correct ? 1 : 0) - P;
    return { theta: theta + U * e, d: d - U * e, p: P };
  }
  // Difficulty prior from item features (word length, kanji, loanword, rank, confusable twins).
  function prior(item) {
    if (!item) return 0;
    let d = -0.3;
    const len = (item.kana || item.ch || '').length;
    d += 0.15 * (len - 3);
    if (item.kanji && item.kanji.length) d += 0.3;
    if (item.loan) d -= 0.3;
    if (item.rank) d += 0.1 * (Math.log(item.rank + 1) - 4);
    if (item.twins && item.twins.length) d += 0.15 * Math.min(3, item.twins.length);
    return Math.max(-2, Math.min(2, d));
  }
  M.elo = { params, p, update, prior };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
