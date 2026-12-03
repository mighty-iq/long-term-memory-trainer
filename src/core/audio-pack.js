// Audio pack sink. Generated packs (src/audio/pack-XX.js) call M.audioPack({ key: base64 mp3, ... }).
// Listed first in the manifest's core group so it exists before any pack loads. M.audio (src/ui/audio.js) decodes.
(function (M) { 'use strict';
  M.audioData = M.audioData || {};
  M.audioPack = function (obj) {
    if (!obj || typeof obj !== 'object') return 0;
    var n = 0;
    for (var k in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, k) && typeof obj[k] === 'string') { M.audioData[k] = obj[k]; n++; }
    }
    return n;
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
