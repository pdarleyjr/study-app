/* Sentence Express shell fixes: missed-list logic, per-key run storage, resume wiring, rule-card text. */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const D = require("../sentence-express/data.js");
const S = D.shell;

function fakeItems() {
  const t = (id, fam) => ({ id, pool: "t", type: "edit", family: fam });
  const p = (id, fam) => ({ id, pool: "p", type: "edit", family: fam });
  const all = [p("p1", "fa"), p("p2", "fb"), t("t1", "fa"), t("t2", "fb"), { id: "para", pool: "t", type: "paragraph", family: "fa" }];
  return { all, look: (id) => all.filter((x) => x.id === id)[0] || null };
}

test("a re-miss moves to the newest end and the list is capped at 40", () => {
  let m = ["a", "b", "c"];
  m = S.missedAfter(m, { qid: "a", firstCorrect: false, mode: "practice" }, () => null);
  assert.deepEqual(m, ["b", "c", "a"]);
  const big = Array.from({ length: 45 }, (_, i) => "q" + i);
  assert.equal(S.missedAfter(big, { qid: "z", firstCorrect: false }, () => null).length, 40);
});

test("scout and test answers never clear a miss; clean practice answers do", () => {
  const f = fakeItems();
  assert.deepEqual(S.missedAfter(["p1"], { qid: "p1", firstCorrect: true, mode: "test" }, f.look), ["p1"]);
  assert.deepEqual(S.missedAfter(["p1"], { qid: "p1", firstCorrect: true, hintUsed: true, mode: "practice" }, f.look), ["p1"]);
  assert.deepEqual(S.missedAfter(["p1"], { qid: "p1", firstCorrect: true, mode: "practice" }, f.look), []);
  assert.deepEqual(S.missedAfter(["p1"], { qid: "p1", firstCorrect: false, mode: "scout" }, f.look), ["p1"]);
});

test("a clean Fix answer retires one Big Run or paragraph miss of the same family", () => {
  const f = fakeItems();
  let m = ["t1", "t2", "para", "p2"];
  m = S.missedAfter(m, { qid: "p1", family: "fa", firstCorrect: true, mode: "fix" }, f.look);
  assert.deepEqual(m, ["t2", "para", "p2"]);
  m = S.missedAfter(m, { qid: "p1", family: "fa", firstCorrect: true, mode: "fix" }, f.look);
  assert.deepEqual(m, ["t2", "p2"]);
  // practice mode does not retire pool t
  assert.deepEqual(S.missedAfter(["t1"], { qid: "p1", family: "fa", firstCorrect: true, mode: "practice" }, f.look), ["t1"]);
});

test("Big Run misses become the newest; Fix takes the newest 12", () => {
  const early = Array.from({ length: 14 }, (_, i) => "e" + i);
  const after = S.missedAfterRun(early, ["b1", "b2", "b3", "b4", "b5"]);
  const fix = after.slice(-12).reverse();
  ["b1", "b2", "b3", "b4", "b5"].forEach((id) => assert.ok(fix.indexOf(id) >= 0, id));
  assert.equal(after.filter((x) => x === "b1").length, 1);
});

test("morning list is newest first and swaps Big Run misses for a practice sibling", () => {
  const f = fakeItems();
  assert.deepEqual(S.morningMissed(["p2", "t1", "para"], f.look, f.all), ["p1", "p2"]); // para and t1 both map to p1
  assert.deepEqual(S.morningMissed(["p2", "t1"], f.look, f.all), ["p1", "p2"]);
  assert.deepEqual(S.morningMissed(["gone"], f.look, f.all), []);
});

test("runs are stored per key and an old single run migrates", () => {
  const runs = S.normRuns({ runs: { bigrun: { key: "bigrun", ids: ["a"], plan: "bigrun", obj: { pos: 3 } }, "car/series": { key: "car/series", ids: ["b"] }, bad: { key: "other", ids: [] } },
    run: { key: "night", ids: ["c"], mode: "night" } });
  assert.deepEqual(Object.keys(runs).sort(), ["bigrun", "car/series", "night"]);
  assert.equal(runs.bigrun.obj.pos, 3);
  assert.equal(runs.bigrun.plan, "bigrun");
  const migrated = S.normRuns({ run: { key: "bigrun", ids: ["x"] } });
  assert.deepEqual(migrated.bigrun.ids, ["x"]);
  assert.deepEqual(S.normRuns(null), {});
  assert.deepEqual(S.normRuns({ runs: "junk", run: 5 }), {});
});

const app = fs.readFileSync(path.join(__dirname, "../sentence-express/app.js"), "utf8");

test("the shell hands a saved run to the runner unchanged, so a finished run is not re-asked", () => {
  assert.match(app, /ids = run\.ids;\s+resume = run\.obj;/);
});

test("app.js wiring: save:true, per-key runs, no single run slot, Last results nesting", () => {
  assert.match(app, /save: true, resume:/);
  assert.doesNotMatch(app, /x\.run\b|get\(\)\.run\b/);
  assert.match(app, /bar\(bk, "Big Run results"\), resultsNode\(last,/);
  assert.match(app, /missed: get\(\)\.missed\.slice\(-12\)\.reverse\(\)/);
  assert.match(app, /missed: morningIds\(\)/);
});

test("rule text: compound subjects, family words, and graded labels", () => {
  assert.match(app, /Could BOTH sides of and, but, or or stand alone/);
  assert.doesNotMatch(app, /Could the words after and, but, or or stand alone/);
  assert.match(app, /Ask Mom\. Call Aunt Rosa/);
  assert.doesNotMatch(app, /And, but and or are|street, city or river|south, east and west|Do the comma or period sit|does BOTH sides/);
  ["declarative", "interrogative", "imperative", "exclamatory", "indirect object", "object of a preposition", "subject complement", "compound predicate", "coordinating conjunction", "subordinate conjunction"]
    .forEach((w) => assert.ok(app.toLowerCase().indexOf(w) >= 0, w));
});
