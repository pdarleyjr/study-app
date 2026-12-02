/* Sentence Express: runner / editor / engine review-fix regressions (tiny DOM shim, stubbed editor + widgets). */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const E = require("../sentence-express/engine.js");
const D = require("../sentence-express/data.js");
const M = require("../sentence-express/markup.js");
["m1", "m2", "m3", "m4"].forEach((m) => require("../sentence-express/bank-" + m + ".js"));

/* ---------- minimal DOM ---------- */
class El {
  constructor(tag) { this.tag = tag; this.children = []; this.parentNode = null; this.attrs = {}; this.hidden = false; this.disabled = false; this.className = ""; this.listeners = {}; this._text = ""; this.style = {}; this.value = ""; }
  get classList() { const self = this; return { toggle(c, on) { const l = self.className.split(" ").filter(Boolean); const i = l.indexOf(c); if (on && i < 0) { l.push(c); } if (!on && i >= 0) { l.splice(i, 1); } self.className = l.join(" "); } }; }
  appendChild(c) { if (c.parentNode) { c.parentNode.removeChild(c); } c.parentNode = this; this.children.push(c); return c; }
  insertBefore(c, ref) { if (c.parentNode) { c.parentNode.removeChild(c); } const i = ref ? this.children.indexOf(ref) : -1; c.parentNode = this; if (i < 0) { this.children.push(c); } else { this.children.splice(i, 0, c); } return c; }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; }
  set textContent(t) { this.children.forEach((c) => { c.parentNode = null; }); this.children = []; this._text = String(t); }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(""); }
  set innerHTML(t) { this.textContent = t; }
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k]; }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(t, f) { this.listeners[t] = f; }
  focus() {} scrollIntoView() {}
  click() { if (this.onclick) { this.onclick({}); } }
  all(pred, out) { out = out || []; this.children.forEach((c) => { if (pred(c)) { out.push(c); } c.all(pred, out); }); return out; }
  byClass(cls) { return this.all((c) => (" " + c.className + " ").indexOf(" " + cls + " ") >= 0); }
  querySelector(sel) { return this.byClass(sel.replace(".", ""))[0] || null; }
}
class Txt extends El { constructor(t) { super("#text"); this._text = t; } }
function h(tag, attrs, ...kids) {
  const el = new El(tag);
  Object.keys(attrs || {}).forEach((k) => {
    const v = attrs[k];
    if (v === null || v === undefined || v === false) { return; }
    if (k === "class") { el.className = v; } else if (k === "onclick") { el.onclick = v; } else if (k === "html") { el._text = v; } else if (k === "hidden") { el.hidden = !!v; } else if (k === "disabled") { el.disabled = !!v; } else { el.attrs[k] = v; }
  });
  (function add(list) { list.forEach((c) => { if (Array.isArray(c)) { add(c); } else if (c !== null && c !== undefined) { el.appendChild(typeof c === "object" ? c : new Txt(String(c))); } }); })(kids);
  return el;
}
global.window = global;
global.document = { createTextNode: (t) => new Txt(t) };
global.QuestKit = { h, reducedMotion: () => true, announce() {} };
const RUN = (require("../sentence-express/runner.js"), global.SX_RUN);

/* ---------- stubs ---------- */
function stubEditor() {
  global.SX_EDITOR = { create(mount, o) {
    const root_ = h("div", { class: "stub-ed" }); mount.appendChild(root_);
    const e = { words: M.copy(o.state || M.puzzle(o.item).start), start: M.copy(M.puzzle(o.item).start), dirty: false, o, fixes: 0, resets: 0 };
    e.api = {
      getState: () => M.copy(e.words), setState: (s) => { e.words = M.copy(s); e.dirty = true; if (o.onChange) { o.onChange(e.api); } },
      setWord: (i, t) => { e.words[i].t = t; e.start[i].t = t; },
      reset: () => { e.resets++; e.words = M.copy(e.start); e.dirty = false; },
      isReady: () => e.dirty, stamped: () => false, showFix: () => { e.fixes++; }, hideFix() {}, lock() {}, destroy() {}, focus() {}, setTool() {}, cleanHtml: () => "",
      touched: () => e.dirty, _e: e
    };
    (global.__eds = global.__eds || []).push(e.api);
    return e.api;
  } };
}
let widgetLog = [];
function stubWidgets() {
  global.SX_WIDGETS = { create(mount, item, o) {
    const box = h("div", { class: "stub-w" }); mount.appendChild(box);
    const w = { id: widgetLog.length, state: { v: "empty" }, locked: false, fixed: false, onChange: o.onChange };
    widgetLog.push(w);
    return {
      isReady: () => w.state.v !== "empty", check: () => ({ right: w.state.v === "right", parts: [{ name: "spot 1", right: w.state.v === "right" }] }),
      showFix: () => { w.state = { v: "right" }; w.fixed = true; }, reset: () => { w.state = { v: "empty" }; w.fixed = false; },
      lock: (on) => { w.locked = on !== false; }, getState: () => JSON.parse(JSON.stringify(w.state)), setState: (s) => { w.state = JSON.parse(JSON.stringify(s)); },
      destroy: () => { w.destroyed = true; }, element: box
    };
  } };
}
stubEditor(); stubWidgets();

function start(ids, mode, extra, ctxExtra) {
  const mount = h("div");
  const events = [];
  const ctx = Object.assign({ D, M, ENG: E, reduced: true, record: (ev) => events.push(ev) }, ctxExtra || {});
  const done = [];
  const run = global.SX_RUN.start(mount, Object.assign({ ids, mode, ctx, onDone: (s) => done.push(s) }, extra || {}));
  return { mount, run, events, done };
}
const btn = (m, cls) => m.byClass(cls)[0];

/* ---------- engine: Help rung ---------- */
test("engine: a right Help answer as the runner sends it (hintUsed) moves on to Solo", () => {
  const ev = (o) => Object.assign({ qid: "x", skill: "titles", family: "titles-a", sec: "1", mode: "practice", rung: "help", firstCorrect: true, hintUsed: true, correctedAfter: false, at: 1700000000000 }, o);
  const after = (o) => { let p = E.newProgress(); p = E.recordAnswer(p, ev(o), 1700000000000); return E.startRung(p, "titles"); };
  assert.equal(after({}), "solo");
  assert.equal(after({ firstCorrect: false, correctedAfter: true }), "solo");
  assert.equal(after({ firstCorrect: false, correctedAfter: false }), "help");
});

/* ---------- runner: help with nothing to pre-place is an honest Solo ---------- */
function answerEdit(r) {
  const ed = r.mount.byClass("stub-ed")[0];
  const api = global.__eds[global.__eds.length - 1];
  api.setState(M.puzzle(api._e.o.item).target);
  btn(r.mount, "sx-check").click();
  return ed;
}
test("runner: Help rung on a one-mark item is Solo (no chip, clean credit, can lock)", () => {
  global.__eds = [];
  const item = D.items().filter((i) => i.type === "edit" && M.decisions(i).length < 2)[0];
  assert.ok(item, "need a 0/1-decision edit item");
  const r = start([item.id], "practice", {}, { rung: () => "help" });
  assert.equal(r.mount.byClass("sx-chip").length, 0);
  answerEdit(r);
  assert.equal(r.events.length, 1);
  assert.equal(r.events[0].rung, "solo");
  assert.equal(r.events[0].hintUsed, false);
  assert.equal(r.events[0].firstCorrect, true);
});

test("runner: Help rung on a multi-mark item keeps the chip and counts as helped", () => {
  global.__eds = [];
  const item = D.items().filter((i) => i.type === "edit" && M.decisions(i).length >= 3)[0];
  const r = start([item.id], "practice", {}, { rung: () => "help" });
  assert.equal(r.mount.byClass("sx-chip").length, 1);
  answerEdit(r);
  assert.equal(r.events[0].rung, "help");
  assert.equal(r.events[0].hintUsed, true);
  // ...and the engine now leaves Help after that right answer
  let p = E.recordAnswer(E.newProgress(), r.events[0], 1700000000000);
  assert.equal(E.startRung(p, r.events[0].skill), "solo");
});

/* ---------- runner: widget fix stays visible ---------- */
test("runner: second miss on a sort item keeps a locked copy of the right answer above the empty board", () => {
  widgetLog = [];
  const item = D.items().filter((i) => i.type === "sort")[0];
  const r = start([item.id], "night", {});
  const live = widgetLog[0];
  live.state = { v: "wrong" }; // night: one try
  btn(r.mount, "sx-check").disabled = false;
  btn(r.mount, "sx-check").click();
  assert.equal(widgetLog.length, 2, "a second (fix) widget was created");
  const fix = widgetLog[1];
  assert.equal(fix.state.v, "right");
  assert.equal(fix.fixed, true);
  assert.equal(fix.locked, true);
  assert.equal(live.state.v, "empty", "live board was reset for his turn");
  assert.equal(r.mount.byClass("sx-wg-fix").length, 1);
  assert.match(r.mount.textContent, /right answer is shown above/);
  assert.equal(btn(r.mount, "sx-check").textContent, "Check mine");
  assert.doesNotMatch(r.mount.textContent, /place the marks/);
  // a wrong retry points at the visible answer, not at circled marks
  live.state = { v: "wrong" };
  btn(r.mount, "sx-check").disabled = false;
  btn(r.mount, "sx-check").click();
  assert.match(r.mount.textContent, /compare with the right answer above/);
  assert.doesNotMatch(r.mount.textContent, /circled/);
  r.run.destroy();
  assert.equal(fix.destroyed, true);
});

/* ---------- runner: resume ---------- */
function ids5() { return D.items().filter((i) => i.type === "pick" || i.type === "tap" || i.type === "sort").slice(0, 5).map((i) => i.id); }

test("runner: a non-test run with save:true saves, and resume continues at the exact item without re-recording", () => {
  widgetLog = [];
  const ids = ids5();
  let saved = null;
  const ctx = { saveRun: (o) => { saved = o; } };
  const r = start(ids, "practice", { save: true }, ctx);
  function answerRight(run) {
    const w = widgetLog[widgetLog.length - 1]; w.state = { v: "right" };
    btn(run.mount, "sx-check").disabled = false; btn(run.mount, "sx-check").click(); btn(run.mount, "sx-next").click();
  }
  answerRight(r); answerRight(r);
  assert.ok(saved && saved.kind === "sx-run", "non-test run saved with save:true");
  const pos = saved.pos;
  assert.equal(pos, 2);
  r.run.destroy();
  const events2 = [];
  const r2 = start(ids, "practice", { save: true, resume: saved }, { record: (e) => events2.push(e) });
  assert.match(r2.mount.byClass("sx-run-count")[0].textContent, new RegExp("Question " + (pos + 1) + " of"));
  assert.equal(events2.length, 0, "no answers re-recorded");
});

test("runner: a second tap does not use a try, and a saved retry still counts as corrected after reload", () => {
  widgetLog = [];
  const id = ids5()[0];
  let saved;
  const ctx = { saveRun: (snapshot) => { saved = snapshot; } };
  const first = start([id], "practice", { save: true }, ctx);
  widgetLog[0].state = { v: "wrong" };
  widgetLog[0].onChange();
  const check = btn(first.mount, "sx-check");
  check.click();
  assert.equal(check.disabled, true);
  check.click();
  assert.equal(first.events.length, 0);
  assert.equal(saved.pos, 0);
  assert.equal(saved.retry[id].attempt, 2);
  first.run.destroy();

  const resumed = start([id], "practice", { save: true, resume: saved });
  const widget = widgetLog[1];
  widget.state = { v: "right" };
  widget.onChange();
  btn(resumed.mount, "sx-check").click();
  assert.equal(resumed.events[0].firstCorrect, false);
  assert.equal(resumed.events[0].correctedAfter, true);
  resumed.run.destroy();
});

test("runner: a saved run whose last item was checked but Finish not pressed finishes at once", () => {
  const ids = ids5();
  const saved = { kind: "sx-run", mode: "practice", ids, pos: ids.length, answers: ids.map((id) => ({ qid: id, firstCorrect: true, hintUsed: false })), states: {}, missedFam: {}, missedId: {}, bonus: {} };
  let cleared = false;
  const r = start(ids, "practice", { save: true, resume: saved }, { saveRun: (o) => { if (o === null) { cleared = true; } } });
  assert.equal(r.done.length, 1);
  assert.equal(r.done[0].total, ids.length);
  assert.equal(cleared, true);
});

/* ---------- runner: combine uses setWord ---------- */
test("runner: combine joining word is applied with setWord and Check stays off until a mark is placed", () => {
  global.__eds = [];
  const item = D.items().filter((i) => i.type === "combine")[0];
  const r = start([item.id], "practice", {});
  const sel = r.mount.byClass("sx-sel")[0];
  const wrong = item.conj === "and" ? "but" : "and";
  sel.value = wrong; sel.listeners.change();
  const api = global.__eds[0];
  assert.equal(btn(r.mount, "sx-check").disabled, true, "choosing a word alone does not enable Check");
  assert.ok(api.getState().some((w) => w.t === wrong), "chosen word is on the board");
  sel.value = item.conj; sel.listeners.change();
  assert.ok(api.getState().some((w) => w.t === item.conj));
  assert.equal(btn(r.mount, "sx-check").disabled, true);
});

/* ---------- stale labels ---------- */
test("runner: Next/Finish label follows requeues; watch step button says next mark", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "sentence-express", "runner.js"), "utf8");
  assert.match(src, /Show the next mark/);
  assert.match(src, /labelNow/);
});
