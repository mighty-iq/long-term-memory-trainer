# mammoth in Machi

- Source: mammoth 1.13.1 from npm (https://github.com/mwilliamson/mammoth.js), file `mammoth.browser.min.js`, unchanged.
- Licence: BSD-2-Clause (`LICENSE` in this folder).
- The browser file bundles: JSZip 3.7.1 (MIT, chosen from its MIT or GPL-3.0 dual licence) with pako (MIT and Zlib), underscore (MIT), lop, option and dingbat-to-unicode (BSD-2-Clause), @xmldom/xmldom (MIT), xmlbuilder (MIT), base64-js (MIT), buffer (MIT) with ieee754 (BSD-3-Clause) and isarray (MIT).
- Use: the Shelf's file import reads the text, headings and lists of a .docx file with it. Images and links in the file are ignored.
