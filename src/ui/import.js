// The Shelf's ways in (PLAN-v2 §4; CONTRACTS-4 §5; R10 Q6, A31): pasted text (and pasted web pages, cleaned with
// DOMPurify and read with Readability), .txt and .md files, PDF (pdf.js on the main thread: its worker file sets
// globalThis.pdfjsWorker) and DOCX (mammoth). The libraries load only when a file needs them: from the single file's
// inline copies (<script type="text/plain" data-vendor=…>), else from MACHI_BUILD.vendor paths, else from src/vendor.
// Text comes back as plain text with "# " headings, numbered or "- " list lines and blank lines between paragraphs,
// which src/engine/shelf-forms.js splits into parts and ideas. Nothing leaves the device; nothing from a file runs.
(function (M) { 'use strict';
  var VENDOR = {
    'pdf.worker.min': { path: 'src/vendor/pdfjs/pdf.worker.min.js', ready: function () { return !!(window.pdfjsWorker && window.pdfjsWorker.WorkerMessageHandler); } },
    'pdf.min': { path: 'src/vendor/pdfjs/pdf.min.js', ready: function () { return !!window.pdfjsLib; } },
    'mammoth.browser.min': { path: 'src/vendor/mammoth/mammoth.browser.min.js', ready: function () { return !!window.mammoth; } },
    Readability: { path: 'src/vendor/readability/Readability.js', ready: function () { return typeof window.Readability === 'function'; } },
    'purify.min': { path: 'src/vendor/dompurify/purify.min.js', ready: function () { return !!(window.DOMPurify && window.DOMPurify.sanitize); } },
    cmaps: { path: 'src/vendor/pdfjs/cmaps.js', ready: function () { return !!window.MachiPdfCMaps; } }
  };
  var loading = {};
  var params = { maxWords: 20000, maxBytes: 2000000, pageYieldMs: 0 };
  function copy() { return M.shelfCopy || {}; }
  function err(msg) { var e = new Error(msg); e.player = true; return e; }

  // ensure(name) → Promise: the library is ready (already there, inline copy run, or its file loaded)
  function ensure(name) {
    var v = VENDOR[name];
    if (!v) return Promise.reject(new Error('unknown library ' + name));
    if (v.ready()) return Promise.resolve(true);
    if (loading[name]) return loading[name];
    loading[name] = new Promise(function (resolve, reject) {
      // a path the build lists comes first (the web build; a private test file built with --vendor-files), then the
      // single file's inline copy, then the folder path (index.html from disk); the single file has no other way
      var B = window.MACHI_BUILD || {}, listed = B.vendor && B.vendor[name];
      var inline = listed ? null : document.querySelector('script[type="text/plain"][data-vendor="' + name + '"]');
      var s = document.createElement('script');
      if (inline) {
        s.textContent = inline.textContent;
        document.head.appendChild(s);
        if (v.ready()) resolve(true); else reject(new Error(name + ' did not start'));
        return;
      }
      if (B.single && !listed) { reject(err(copy().needWeb || 'needs the web version')); return; }
      s.src = listed || v.path;
      s.onload = function () { if (v.ready()) resolve(true); else reject(new Error(name + ' did not start')); };
      s.onerror = function () { reject(err(copy().needWeb || 'could not load ' + name)); };
      document.head.appendChild(s);
    });
    loading[name].catch(function () { delete loading[name]; });
    return loading[name];
  }

  // ---- HTML → text with structure ----
  var BLOCK = { P: 1, DIV: 1, SECTION: 1, ARTICLE: 1, BLOCKQUOTE: 1, PRE: 1, FIGCAPTION: 1, DD: 1, DT: 1, TR: 1, CAPTION: 1, ADDRESS: 1 };
  function htmlToText(root) {
    var out = [], para = [];
    function flush() { var t = para.join('').replace(/\s+/g, ' ').trim(); if (t) out.push(t); para = []; }
    function walk(node, listInfo) {
      for (var c = node.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) { para.push(c.nodeValue); continue; }
        if (c.nodeType !== 1) continue;
        var tag = c.tagName.toUpperCase();
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEMPLATE' || tag === 'NAV' || tag === 'FOOTER' || tag === 'FORM' || tag === 'BUTTON') continue;
        if (/^H[1-6]$/.test(tag)) { flush(); var ht = c.textContent.replace(/\s+/g, ' ').trim(); if (ht) { out.push(''); out.push('# ' + ht); } continue; }
        if (tag === 'BR') { flush(); continue; }
        if (tag === 'OL' || tag === 'UL') { flush(); out.push(''); walk(c, { ol: tag === 'OL', n: 0 }); flush(); out.push(''); continue; }
        if (tag === 'LI') {
          flush();
          var li = [];
          var save = para; para = li; walk(c, null); para = save;
          var t = li.join('').replace(/\s+/g, ' ').trim();
          if (t) { if (listInfo && listInfo.ol) { listInfo.n++; out.push(listInfo.n + '. ' + t); } else out.push('- ' + t); }
          continue;
        }
        if (tag === 'TD' || tag === 'TH') { walk(c, listInfo); para.push(' · '); continue; }
        if (BLOCK[tag]) { flush(); walk(c, listInfo); flush(); out.push(''); continue; }
        walk(c, listInfo);
      }
    }
    walk(root, null);
    flush();
    return out.join('\n').replace(/ · (\n|$)/g, '$1').replace(/\n{3,}/g, '\n\n').trim();
  }
  // fromHtml(html, { page }) → Promise<{ text, title }>: cleaned with DOMPurify; a whole page goes through Readability
  function fromHtml(html, o) {
    o = o || {};
    return ensure('purify.min').then(function () {
      var clean = window.DOMPurify.sanitize(String(html || ''), { WHOLE_DOCUMENT: true, FORBID_TAGS: ['img', 'svg', 'math', 'video', 'audio', 'iframe', 'object', 'embed', 'style', 'form'], FORBID_ATTR: ['style', 'src', 'srcset'] });
      var doc = new DOMParser().parseFromString(clean, 'text/html');
      var title = (doc.querySelector('title') && doc.querySelector('title').textContent.trim()) || '';
      var page = o.page || doc.querySelectorAll('p').length >= 8 || !!doc.querySelector('article, main, nav, header');
      if (!page) return { text: htmlToText(doc.body || doc), title: title };
      return ensure('Readability').then(function () {
        var art = null;
        try { art = new window.Readability(doc.cloneNode(true), { charThreshold: 200 }).parse(); } catch (e) { art = null; }
        if (!art || !art.content) return { text: htmlToText(doc.body || doc), title: title };
        var inner = new DOMParser().parseFromString(window.DOMPurify.sanitize(art.content), 'text/html');
        var body = htmlToText(inner.body), at = String(art.title || title || '').replace(/\s+/g, ' ').trim();
        // Readability lifts the page's main heading out of the article: it goes back on top as the first heading
        if (at && body.indexOf(at) !== 0 && body.indexOf('# ' + at) !== 0) body = '# ' + at + '\n\n' + body;
        return { text: body, title: at };
      }, function () { return { text: htmlToText(doc.body || doc), title: title }; });
    });
  }

  // ---- PDF: lines from text positions, paragraphs from gaps, one page at a time (the page stays responsive) ----
  function pdfLines(items) {
    var lines = [], cur = null;
    items.forEach(function (it) {
      if (!it || typeof it.str !== 'string') return;
      var y = it.transform ? Math.round(it.transform[5]) : 0, x = it.transform ? it.transform[4] : 0, hgt = Math.abs((it.transform && it.transform[3]) || it.height || 10);
      if (!cur || Math.abs(cur.y - y) > hgt * 0.5) { cur = { y: y, h: hgt, parts: [], x: x }; lines.push(cur); }
      cur.parts.push(it.str);
      if (it.hasEOL) cur = null;
    });
    var out = [], prevY = null, prevH = 10;
    lines.forEach(function (l) {
      var t = l.parts.join('').replace(/\s+/g, ' ').trim();
      if (!t) return;
      if (prevY != null && Math.abs(prevY - l.y) > Math.max(prevH, l.h) * 1.7) out.push('');
      // a short line set in a larger type than the body reads as a heading
      if (l.h >= 13 && t.length < 80 && !/[.!?。]$/.test(t)) { out.push(''); out.push('# ' + t); out.push(''); }
      else out.push(t);
      prevY = l.y; prevH = l.h;
    });
    return out.join('\n');
  }
  // join lines into paragraphs (a line that ends a sentence or is followed by a blank line ends a paragraph)
  function unwrap(text) {
    return text.split(/\n{2,}/).map(function (block) {
      if (/^# /.test(block)) return block;
      return block.split('\n').reduce(function (acc, line) {
        if (/^(?:\d{1,2}[.)]|[-•*])\s/.test(line) || !acc) return acc + (acc ? '\n' : '') + line;
        if (/-$/.test(acc) && /^[a-z]/.test(line)) return acc.slice(0, -1) + line; // a word broken at a line end
        return acc + ' ' + line;
      }, '');
    }).join('\n\n');
  }
  // pdf.js asks for a character map by name when a font has no Unicode map of its own (many Chinese, Japanese and Korean
  // PDFs): the maps come from the embedded copy (src/vendor/pdfjs/cmaps.js), loaded only then; nothing is fetched (file://
  // and the single file cannot fetch), and nothing else (fonts, wasm) is handed out
  function b64bytes(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function CMapData(o) { this.cMapUrl = (o && o.cMapUrl) || 'cmaps/'; this.standardFontDataUrl = null; this.wasmUrl = null; }
  CMapData.prototype.fetch = function (q) {
    if (!q || q.kind !== 'cMapUrl') return Promise.reject(new Error('not bundled: ' + (q && q.kind)));
    var name = String(q.filename || '').replace(/\.bcmap$/, '');
    return ensure('cmaps').then(function () {
      var b = window.MachiPdfCMaps && window.MachiPdfCMaps[name];
      if (!b) throw new Error('no character map ' + name);
      return b64bytes(b);
    });
  };
  function fromPdf(buf, onProgress) {
    return ensure('pdf.worker.min').then(function () { return ensure('pdf.min'); }).then(function () {
      var lib = window.pdfjsLib;
      var task = lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, disableAutoFetch: true, disableStream: true, stopAtErrors: false,
        cMapUrl: 'cmaps/', cMapPacked: true, useWorkerFetch: false, useWasm: false, BinaryDataFactory: CMapData });
      return task.promise.then(function (pdf) {
        var n = pdf.numPages, pages = [], k = 0;
        function nextPage() {
          if (k >= n) return Promise.resolve();
          k++;
          if (onProgress) onProgress(k, n);
          return pdf.getPage(k).then(function (p) { return p.getTextContent(); }).then(function (tc) {
            pages.push(pdfLines(tc.items || []));
            return new Promise(function (r) { setTimeout(r, params.pageYieldMs); }).then(nextPage);
          });
        }
        return nextPage().then(function () {
          return pdf.getMetadata().then(function (md) { return (md && md.info && md.info.Title) || ''; }, function () { return ''; }).then(function (title) {
            try { pdf.destroy(); } catch (e) { /* ignore */ }
            // NFKC fixes the Kangxi-radical code points some PDFs use for kanji (R10 A31)
            return { text: unwrap(pages.join('\n\n')).normalize('NFKC'), title: String(title || '').trim() };
          });
        });
      });
    });
  }
  function fromDocx(buf) {
    return ensure('mammoth.browser.min').then(function () {
      return window.mammoth.convertToHtml({ arrayBuffer: buf }, { ignoreEmptyParagraphs: true, convertImage: window.mammoth.images.imgElement(function () { return { src: '' }; }) });
    }).then(function (r) {
      var doc = new DOMParser().parseFromString('<!DOCTYPE html><body>' + (r && r.value ? r.value : '') + '</body>', 'text/html');
      return { text: htmlToText(doc.body), title: '' };
    });
  }
  function readAs(file, how) {
    if (how === 'text' && file.text) return file.text();
    if (how === 'buf' && file.arrayBuffer) return file.arrayBuffer();
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fr.error || new Error('read failed')); };
      if (how === 'text') fr.readAsText(file); else fr.readAsArrayBuffer(file);
    });
  }
  // fromFile(file, onProgress(k, n)) → Promise<{ text, title, src }>
  function fromFile(file, onProgress) {
    var name = String((file && file.name) || ''), ext = (/\.([a-z0-9]+)$/i.exec(name) || [])[1], type = String((file && file.type) || '');
    ext = ext ? ext.toLowerCase() : '';
    var base = name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim();
    if (file && file.size > 60 * 1048576) return Promise.reject(err(copy().fileFail));
    var p;
    if (ext === 'pdf' || type === 'application/pdf') p = readAs(file, 'buf').then(function (b) { return fromPdf(b, onProgress); }).then(function (r) { r.src = 'pdf'; return r; });
    else if (ext === 'docx' || /wordprocessingml/.test(type)) p = readAs(file, 'buf').then(fromDocx).then(function (r) { r.src = 'docx'; return r; });
    else if (ext === 'html' || ext === 'htm' || type === 'text/html') p = readAs(file, 'text').then(function (t) { return fromHtml(t, { page: true }); }).then(function (r) { r.src = 'paste'; return r; });
    else if (ext === 'txt' || ext === 'md' || ext === 'markdown' || ext === 'text' || /^text\//.test(type)) p = readAs(file, 'text').then(function (t) { return { text: String(t || ''), title: '', src: ext === 'md' || ext === 'markdown' ? 'txt' : 'txt' }; });
    else return Promise.reject(err(copy().fileKind));
    return p.then(function (r) {
      r.text = String(r.text || '').replace(/\u0000/g, '').trim();
      if (!r.title || /^(?:untitled|document\d*|microsoft word.*)$/i.test(r.title)) r.title = base;
      if (!r.text) throw err(copy().noFileText);
      return r;
    }, function (e) { if (e && e.player) throw e; if (M.errors) M.errors.add('shelf.import', (e && e.message) || String(e)); throw err(copy().fileFail); });
  }
  // Words in a text (Japanese and Chinese: characters / 2.5, the Shelf's own measure)
  function countWords(text) {
    var n = String(text || '').split(/\s+/).filter(Boolean).length;
    var ja = /[぀-ヿ㐀-鿿]/.test(text) ? Array.from(String(text).replace(/\s+/g, '')).length / 2.5 : 0;
    return Math.round(Math.max(n, ja));
  }
  // A text over maxWords comes as a series of parts of at most maxWords words each, cut at headings and paragraphs: the
  // player chooses where to start and the rest waits on the book's page (PLAN-v2 §4: long sources enter as a series).
  // volumes(text) → null when it fits, else { parts: [{ title, words, text, first }], words, cut } (cut: over the 2 MB a
  // source may hold on the device, so the end was left out)
  function volumes(text) {
    text = String(text || '');
    var n = countWords(text);
    if (n <= params.maxWords) return null;
    var size = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(text).length : text.length * 3, cut = false;
    if (size > params.maxBytes * 0.95) {
      var keep = text.slice(0, Math.floor(text.length * (params.maxBytes * 0.95) / size)), end = keep.lastIndexOf('\n\n');
      text = end > keep.length * 0.8 ? keep.slice(0, end) : keep; cut = true;
    }
    var blocks = text.split(/\n{2,}/), parts = [], cur = [], curN = 0;
    function flush() {
      if (!cur.length) return;
      var t = cur.join('\n\n').trim(), head = cur.filter(function (b) { return /^# /.test(b); })[0];
      parts.push({ title: head ? head.slice(2).trim().slice(0, 80) : null, words: countWords(t), text: t, first: t.replace(/^# .*\n+/, '').split(/\s+/).slice(0, 12).join(' ') });
      cur = []; curN = 0;
    }
    blocks.forEach(function (b) {
      var bn = countWords(b);
      // a part closes at a heading once it is half full, or before a block that would overflow it
      if (cur.length && (curN + bn > params.maxWords || (/^# /.test(b) && curN >= params.maxWords / 2))) flush();
      if (bn > params.maxWords) { // one huge paragraph: cut it at sentence ends
        var sents = b.match(/[^.!?。！？]+[.!?。！？]*\s*/g) || [b], chunk = [], cn = 0; // (no look-behind: older Safari)
        sents.forEach(function (x) { var xn = countWords(x); if (chunk.length && cn + xn > params.maxWords) { cur.push(chunk.join(' ')); curN += cn; flush(); chunk = []; cn = 0; } chunk.push(x); cn += xn; });
        if (chunk.length) { cur.push(chunk.join(' ')); curN += cn; }
        return;
      }
      cur.push(b); curN += bn;
    });
    flush();
    return parts.length > 1 ? { parts: parts, words: n, cut: cut } : null;
  }
  // A long text keeps its first maxWords words (the player adds the rest as another source).
  function cap(text) {
    var words = String(text || '').split(/\s+/).filter(Boolean), n = words.length;
    var ja = /[぀-ヿ㐀-鿿]/.test(text) ? Array.from(String(text).replace(/\s+/g, '')).length / 2.5 : 0;
    if (ja > n) n = Math.round(ja);
    var size = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(String(text)).length : String(text).length * 3;
    if (n <= params.maxWords && size <= params.maxBytes * 0.95) return { text: text, words: n, cut: false };
    // keep whole sentences within both limits (UTF-8 bytes: the document store refuses a text over 2 MB)
    var share = Math.min(params.maxWords / n, (params.maxBytes * 0.95) / size);
    var keep = String(text).slice(0, Math.floor(String(text).length * share));
    var end = Math.max(keep.lastIndexOf('\n\n'), keep.lastIndexOf('. '), keep.lastIndexOf('。'));
    return { text: end > keep.length * 0.8 ? keep.slice(0, end + 1) : keep, words: n, cut: true };
  }

  // A paste box that keeps the HTML of a rich paste (a web page or a document keeps its headings and lists that way).
  function pasteBox(o) {
    o = o || {};
    var h = M.ui.h, C = copy(), rich = null;
    var ta = h('textarea.sh-paste', { rows: 8, 'aria-label': C.pasteLabel || 'Your text', placeholder: C.pasteHint || '', spellcheck: 'false' });
    ta.addEventListener('paste', function (ev) {
      var dt = ev.clipboardData;
      if (!dt) return;
      var html = dt.getData && dt.getData('text/html'), plain = dt.getData && dt.getData('text/plain');
      rich = html && /<(h[1-6]|li|p|article|table)\b/i.test(html) && plain && plain.length > 40 ? { html: html, plain: plain } : null;
    });
    ta.addEventListener('input', function () { if (o.onInput) o.onInput(ta.value); });
    return {
      el: ta,
      // the text to add: the rich paste's structure when the box still holds exactly what was pasted
      read: function () {
        var v = ta.value;
        if (rich && v.replace(/\s+/g, ' ').trim() === rich.plain.replace(/\s+/g, ' ').trim()) {
          return fromHtml(rich.html).then(function (r) { return r.text && r.text.length >= v.trim().length * 0.5 ? r : { text: v, title: '' }; }, function () { return { text: v, title: '' }; });
        }
        return Promise.resolve({ text: v, title: '' });
      },
      clear: function () { ta.value = ''; rich = null; }
    };
  }

  M.importer = { params: params, VENDOR: VENDOR, ensure: ensure, htmlToText: htmlToText, fromHtml: fromHtml, fromPdf: fromPdf, fromDocx: fromDocx, fromFile: fromFile, CMapData: CMapData,
    pdfLines: pdfLines, unwrap: unwrap, cap: cap, pasteBox: pasteBox, volumes: volumes, countWords: countWords };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
