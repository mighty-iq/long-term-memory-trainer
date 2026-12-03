#!/usr/bin/env node
// Minimal unit runner. Each tests/unit/*.test.js runs in its own vm context with:
//   load(relPath)  — runs a source file (classic script) in that context; globalThis.M is shared within the file
//   test(name, fn) — fn may be async; assert = node:assert/strict
// A file that throws while loading fails only its own tests. Usage: node tests/unit/run.mjs [filter]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const filter = process.argv[2] || '';
const files = fs.readdirSync(path.join(root, 'tests/unit')).filter((f) => f.endsWith('.test.js') && f.includes(filter)).sort();
let pass = 0, fail = 0;
for (const f of files) {
  const tests = [];
  const ctx = { console, assert, setTimeout, clearTimeout, Buffer, TextEncoder, TextDecoder, Intl, structuredClone };
  ctx.globalThis = ctx;
  ctx.test = (name, fn) => tests.push([name, fn]);
  ctx.load = (rel) => vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), ctx, { filename: rel });
  ctx.readJSON = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  vm.createContext(ctx);
  try { vm.runInContext(fs.readFileSync(path.join(root, 'tests/unit', f), 'utf8'), ctx, { filename: f }); }
  catch (e) { fail++; console.log(`FAIL ${f} (load): ${e.message}`); continue; }
  for (const [name, fn] of tests) {
    try { await fn(); pass++; }
    catch (e) { fail++; console.log(`FAIL ${f} › ${name}: ${e.message}`); }
  }
}
console.log(`${pass} passed, ${fail} failed (${files.length} files)`);
process.exit(fail ? 1 : 0);
