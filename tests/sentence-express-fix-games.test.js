/* Regression tests for the Sentence Express game fixes. Run: node --test tests/*.test.js */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SRC = fs.readFileSync(path.join(__dirname, "..", "sentence-express", "games.js"), "utf8");

function node() {
  const n = { children: [], style: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, dataset: {},
    appendChild(c) { n.children.push(c); return c; }, setAttribute() {}, removeChild() {}, addEventListener() {}, focus() {},
    querySelector() { return node(); }, querySelectorAll() { return []; }, insertBefore(c) { n.children.push(c); return c; } };
  return n;
}

function load(runStub) /* kept for future driving tests */ {
  const sandbox = { console, setTimeout: (f) => 0, clearTimeout() {}, Math, Object, Array, JSON, Number, String };
  sandbox.document = { createElement: node, createTextNode: () => node(), getElementById: () => null, activeElement: null };
  sandbox.window = sandbox;
  sandbox.SX_RUN = { start: runStub };
  sandbox.QuestKit = { h: (tag, attrs) => { const n = node(); if (attrs && attrs.onclick) { sandbox.__clicks.push({ label: attrs["aria-label"] || "", fn: attrs.onclick }); } return n; } };
  sandbox.__clicks = [];
  const D = require("../sentence-express/data.js");
  require("../sentence-express/bank-m1.js"); require("../sentence-express/bank-m2.js");
  require("../sentence-express/bank-m3.js"); require("../sentence-express/bank-m4.js");
  sandbox.SX_DATA = D; sandbox.SX_MARKUP = require("../sentence-express/markup.js"); sandbox.SX_ENGINE = require("../sentence-express/engine.js");
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox);
  return { G: sandbox.SX_GAMES, sandbox };
}

test("source guards: answered ids skipped, serial comma lists, headlights capital form, typecase hints", () => {
  assert.match(SRC, /!done\[id\]/);
  assert.match(SRC, /avoid: Object\.keys\(e\.used\)\.concat\(Object\.keys\(done\)\)/);
  assert.match(SRC, /, and " \+ list\[list\.length - 1\]/);
  assert.match(SRC, /up: M\.fullWord\(c\)/);
  assert.match(SRC, /This is a state code\./);
  assert.match(SRC, /fixes\.map\(shuffleChoices\)/);
  assert.doesNotMatch(SRC, /but or or"/);
  assert.doesNotMatch(SRC, /telling, asking or showing/);
  assert.match(SRC, /fam\.hint/);
});

test("headlights capital form of a quoted word starts with the capital letter", () => {
  const M = require("../sentence-express/markup.js");
  const D = require("../sentence-express/data.js");
  require("../sentence-express/bank-m4.js");
  const it = D.byId("cap-012");
  const w = M.parse(it.ans).filter((x) => x.cap);
  assert.ok(w.length);
  const quoted = w.map((x) => { const c = M.copy([x])[0]; c.cap = false; const low = M.fullWord(c); c.cap = true; return { low, up: M.fullWord(c) }; })
    .filter((p) => /^[“"]/.test(p.low));
  assert.ok(quoted.length, "cap-012 has a word that starts with a quotation mark");
  quoted.forEach((p) => assert.match(p.up, /^[“"][A-Z]/));
});
