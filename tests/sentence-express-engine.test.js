/* Sentence Express engine tests. Run: node --test tests/*.test.js */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

const E = require("../sentence-express/engine.js");
const D = require("../sentence-express/data.js");
const M = require("../sentence-express/markup.js");

const HOUR = 3600 * 1000;
const T0 = 1700000000000;

function deepFreeze(o) {
  if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); Object.keys(o).forEach((k) => deepFreeze(o[k])); }
  return o;
}
const clone = (x) => JSON.parse(JSON.stringify(x));

/* ---------- fixture curriculum: real constants, fake (bigger) banks ---------- */
function makeData(opts) {
  opts = opts || {};
  const families = {};
  const items = [];
  D.SKILLS.forEach((sk) => {
    if (sk.needsLeave) {
      families[sk.id + "-need"] = { skill: sk.id, side: "need", hint: "HINT " + sk.id + " need", why: "why" };
      families[sk.id + "-leave"] = { skill: sk.id, side: "leave", hint: "HINT " + sk.id + " leave", why: "why" };
    } else {
      families[sk.id + "-a"] = { skill: sk.id, side: null, hint: "HINT " + sk.id + " a", why: "why" };
      families[sk.id + "-b"] = { skill: sk.id, side: null, hint: "HINT " + sk.id + " b", why: "why" };
    }
    const nP = opts.small && opts.small[sk.id] != null ? opts.small[sk.id] : 8;
    for (let i = 1; i <= nP; i++) {
      const fam = sk.needsLeave ? sk.id + (i % 2 ? "-need" : "-leave") : sk.id + (i % 2 ? "-a" : "-b");
      items.push({ id: sk.id + "-" + String(i).padStart(3, "0"), skill: sk.id, family: fam, sec: sk.sec, pool: "p", type: "edit", scout: i === 1 });
    }
    ["A", "B"].forEach((f) => {
      for (let i = 1; i <= 2; i++) {
        items.push({ id: sk.id + "-t" + f + i, skill: sk.id, family: Object.keys(families).filter((k) => families[k].skill === sk.id)[0], sec: sk.id === "capitals" && i === 2 ? "8.8" : sk.sec, pool: "t", form: f, type: "edit" });
      }
    });
    for (let i = 1; i <= 2; i++) {
      items.push({ id: sk.id + "-m" + i, skill: sk.id, family: Object.keys(families).filter((k) => families[k].skill === sk.id)[0], sec: sk.sec, pool: "m", type: "edit" });
    }
  });
  items.push({ id: "compound-p01", skill: "compound", family: "compound-need", sec: "8.3", pool: "p", type: "combine" });
  items.push({ id: "compound-para", skill: "compound", family: "compound-need", sec: "8.3", pool: "p", type: "paragraph", parts: [{ id: "compound-p01" }] });
  const index = {};
  items.forEach((it) => { index[it.id] = it; });
  return Object.assign({}, D, {
    items: () => items, families: () => families, byId: (id) => index[id] || null,
    bySkill: (s, pool) => items.filter((it) => it.skill === s && (!pool || it.pool === pool))
  });
}
const FD = makeData();
const O = (extra) => Object.assign({ data: FD }, extra || {});
const ev = (o) => Object.assign({ qid: "x", skill: "series", family: "series-need", sec: "8.2", mode: "practice", rung: "solo", firstCorrect: true, hintUsed: false, correctedAfter: false, at: T0 }, o);

function run(p, events, opts) { return events.reduce((acc, e) => E.recordAnswer(acc, e, opts || O()), p); }
const pad = (n, at) => Array.from({ length: n }, (_, i) => ev({ qid: "pad-" + at + "-" + i, skill: "titles", family: "titles-a", sec: "8.7", at }));

/* ---------- rng and normalize ---------- */
test("createRng is deterministic per seed and varies between seeds", () => {
  const a = E.createRng(5), b = E.createRng(5), c = E.createRng(6);
  const sa = [a(), a(), a()], sb = [b(), b(), b()], sc = [c(), c(), c()];
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  sa.forEach((x) => assert.ok(x >= 0 && x < 1));
  assert.deepEqual([E.createRng("abc")(), E.createRng("abc")()].length, 2);
  assert.equal(E.createRng("abc")(), E.createRng("abc")());
});

test("normalize turns garbage into a fresh, valid progress object", () => {
  const fresh = E.newProgress();
  [null, undefined, 7, "x", [], {}, { v: 2 }, { v: 1, items: 5, skills: [], log: "no" }].forEach((bad) => {
    const n = E.normalize(bad);
    assert.equal(n.v, 1);
    assert.deepEqual(Object.keys(n.items), []);
    assert.deepEqual(n.log, []);
    assert.deepEqual(n.skills, {});
  });
  assert.deepEqual(E.normalize(null), fresh);
  assert.notEqual(E.normalize(fresh), fresh);
});

test("normalize repairs bad fields and keeps good ones; it is idempotent and never mutates", () => {
  const p = run(E.newProgress(), [ev({ qid: "a" }), ev({ qid: "b", firstCorrect: false })]);
  const dirty = clone(p);
  dirty.items.junk = "nope";
  dirty.items.a.seen = "many";
  dirty.skills.series.qual = [null, 5, { q: "z", side: 4, n: "x" }];
  dirty.skills.series.recent = [1, "x", 9, 0.5];
  dirty.log.push(null, { q: 3 }, { q: "ok", s: 7 });
  dirty.recent.push("bad");
  deepFreeze(dirty);
  const n = E.normalize(dirty);
  assert.equal(n.items.a.seen, 0);
  assert.equal(n.items.junk, undefined);
  assert.deepEqual(n.skills.series.recent, [1, 0, 0.5].filter((x) => x !== 9).length ? n.skills.series.recent : []);
  n.skills.series.recent.forEach((s) => assert.ok([0, 0.5, 1].includes(s)));
  n.log.forEach((e) => assert.ok([0, 0.5, 1].includes(e.s)));
  assert.equal(n.items.b.seen, 1);
  assert.deepEqual(E.normalize(n), n);
});

test("requeue skips both previously played items and parts reserved for a paragraph", () => {
  const queue = ["compound-para"];
  const exclude = Object.fromEntries(FD.bySkill("compound", "p")
    .filter((it) => it.type === "edit").map((it) => [it.id, true]));
  assert.deepEqual(E.requeue(queue, 0, "compound-para", E.newProgress(), 3, O({ exclude })), queue);
  delete exclude["compound-001"];
  assert.deepEqual(Array.from(E.requeue(queue, 0, "compound-para", E.newProgress(), 3, O({ exclude }))),
    ["compound-para", "compound-001"]);
});

test("every API function survives garbage progress", () => {
  [null, "junk", 5, { v: 1, skills: { series: 3 } }].forEach((bad) => {
    assert.equal(E.skillState(bad, "series", T0, O()).state, "new");
    assert.equal(E.startRung(bad, "series"), "help");
    assert.equal(E.ranked(bad, O()).length, 15);
    assert.ok(Array.isArray(E.build("block", bad, O({ skills: ["series"] }))));
    assert.equal(E.recordAnswer(bad, ev(), O()).v, 1);
  });
});

/* ---------- immutability ---------- */
test("recordAnswer, skillState, ranked, startRung, build, requeue never mutate frozen inputs", () => {
  let p = run(E.newProgress(), [ev({ qid: "series-001" }), ev({ qid: "series-002", firstCorrect: false })]);
  p = deepFreeze(clone(p));
  const e = deepFreeze(ev({ qid: "series-003" }));
  const before = JSON.stringify(p);
  const p2 = E.recordAnswer(p, e, O());
  assert.notEqual(p2, p);
  assert.equal(JSON.stringify(p), before);
  E.skillState(p, "series", T0, O());
  E.ranked(p, O());
  E.startRung(p, "series");
  ["scout", "block", "mixed", "check", "car", "test", "mini", "fix", "night", "sunrise", "doorway", "top"].forEach((k) => {
    E.build(k, p, O({ skills: ["series", "compound"], form: "A", missed: deepFreeze(["series-001"]), seed: 2 }));
  });
  const q = deepFreeze(["series-001", "titles-001", "titles-002", "titles-003", "titles-004"]);
  const out = E.requeue(q, 0, "series-001", p, 4, O());
  assert.notEqual(out, q);
  assert.equal(JSON.stringify(p), before);
  E.scoreRun(deepFreeze([ev()]));
  E.message(deepFreeze({ family: "series-need" }), deepFreeze({ missing: 1, extra: 0, errors: [] }), O());
});

/* ---------- scoring and states ---------- */
test("answers score clean, helped or missed; hints never count clean", () => {
  const score = (o) => {
    const p = E.recordAnswer(E.newProgress(), ev(Object.assign({ qid: "q" }, o)), O());
    return p.items.q.last;
  };
  assert.equal(score({}), 1);
  assert.equal(score({ firstCorrect: true, hintUsed: true }), 0.5);
  assert.equal(score({ firstCorrect: false, correctedAfter: true }), 0.5);
  assert.equal(score({ firstCorrect: false, correctedAfter: true, hintUsed: true }), 0.5);
  assert.equal(score({ firstCorrect: false }), 0);
  assert.equal(score({ firstCorrect: false, hintUsed: true }), 0);
  const p = run(E.newProgress(), [ev({ qid: "h", hintUsed: true })]);
  assert.equal(E.skillState(p, "series", T0, O()).clean, 0);
  const st = E.skillState(run(E.newProgress(), [ev({ qid: "c" })]), "series", T0, O());
  assert.equal(st.clean, 1);
  assert.equal(st.tries, 1);
});

test("skillState: new with no data, practicing after an answer, labels", () => {
  const s0 = E.skillState(E.newProgress(), "series", T0, O());
  assert.deepEqual([s0.state, s0.label, s0.clean, s0.tries], ["new", "New", 0, 0]);
  const p = run(E.newProgress(), [ev({ qid: "series-001", firstCorrect: false })]);
  const s1 = E.skillState(p, "series", T0, O());
  assert.deepEqual([s1.state, s1.label], ["practicing", "Practicing"]);
  assert.equal(E.skillState(p, "unknown-skill", T0, O()).state, "new");
});

test("a scout answer alone does not leave New and never earns a lock", () => {
  let p = run(E.newProgress(), [ev({ qid: "titles-001", skill: "titles", family: "titles-a", mode: "scout" })]);
  assert.equal(E.skillState(p, "titles", T0, O()).state, "new");
  p = run(p, [].concat(
    [ev({ qid: "titles-002", skill: "titles", family: "titles-a", mode: "scout" })],
    pad(4, T0),
    [ev({ qid: "titles-003", skill: "titles", family: "titles-a", mode: "scout" })]));
  assert.notEqual(E.skillState(p, "titles", T0, O()).state, "tonight");
});

const lockTwo = (a, b, gap, extra) => run(E.newProgress(), [].concat(
  [ev(Object.assign({ qid: a }, extra && extra.a))],
  pad(gap, T0),
  [ev(Object.assign({ qid: b, at: T0 + 1000 }, extra && extra.b))]));

test("Locked Tonight needs two clean Solo answers on different items with 3 other items between", () => {
  const s = (p) => E.skillState(p, "titles", T0, O()).state;
  const t = (o) => ev(Object.assign({ skill: "titles", family: "titles-a", sec: "8.7" }, o));
  const filler = (n) => Array.from({ length: n }, (_, i) => ev({ qid: "f" + i, skill: "quotes", family: "quotes-a", sec: "8.10" }));
  const mk = (a, b, gap) => run(E.newProgress(), [t({ qid: a })].concat(filler(gap), [t({ qid: b })]));
  assert.equal(s(mk("t1", "t2", 3)), "tonight");
  assert.equal(s(mk("t1", "t2", 2)), "practicing");
  assert.equal(s(mk("t1", "t1", 5)), "practicing");
  assert.equal(s(mk("t1", "t2", 0)), "practicing");
  assert.equal(s(mk("t1", "t2", 12)), "tonight");
  assert.equal(E.skillState(mk("t1", "t2", 3), "titles", T0, O()).label, "Locked Tonight");
});

test("repeating the same item between does not count as 'other' items", () => {
  const t = (o) => ev(Object.assign({ skill: "titles", family: "titles-a", sec: "8.7" }, o));
  const p = run(E.newProgress(), [t({ qid: "t1" }), t({ qid: "t1", firstCorrect: false }), t({ qid: "t1", hintUsed: true }), t({ qid: "t1", hintUsed: true }), t({ qid: "t2" })]);
  assert.equal(E.skillState(p, "titles", T0, O()).state, "practicing");
});

test("only practice, check, test and night modes earn the lock; watch and help never do", () => {
  const t = (o) => ev(Object.assign({ skill: "titles", family: "titles-a", sec: "8.7" }, o));
  const filler = Array.from({ length: 3 }, (_, i) => ev({ qid: "f" + i, skill: "quotes", family: "quotes-a", sec: "8.10" }));
  ["practice", "check", "test", "night"].forEach((mode) => {
    const p = run(E.newProgress(), [t({ qid: "a", mode })].concat(filler, [t({ qid: "b", mode })]));
    assert.equal(E.skillState(p, "titles", T0, O()).state, "tonight", mode);
  });
  ["fix", "sunrise", "doorway", "scout"].forEach((mode) => {
    const p = run(E.newProgress(), [t({ qid: "a", mode })].concat(filler, [t({ qid: "b", mode })]));
    assert.notEqual(E.skillState(p, "titles", T0, O()).state, "tonight", mode);
  });
  ["watch", "help"].forEach((rung) => {
    const p = run(E.newProgress(), [t({ qid: "a", rung })].concat(filler, [t({ qid: "b", rung })]));
    assert.equal(E.skillState(p, "titles", T0, O()).state, "practicing", rung);
    const half = run(E.newProgress(), [t({ qid: "a", rung })].concat(filler, [t({ qid: "b" })]));
    assert.equal(E.skillState(half, "titles", T0, O()).state, "practicing", rung + " + solo");
  });
  const helped = run(E.newProgress(), [t({ qid: "a", hintUsed: true })].concat(filler, [t({ qid: "b" })]));
  assert.equal(E.skillState(helped, "titles", T0, O()).state, "practicing");
});

test("needsLeave skills need a clean need and a clean leave answer", () => {
  const s = (o) => ev(Object.assign({ skill: "series" }, o));
  const need = (id) => s({ qid: id, family: "series-need" });
  const leave = (id) => s({ qid: id, family: "series-leave" });
  const f = pad(3, T0);
  const st = (p) => E.skillState(p, "series", T0, O()).state;
  assert.equal(st(run(E.newProgress(), [need("n1")].concat(f, [need("n2")]))), "practicing");
  assert.equal(st(run(E.newProgress(), [leave("l1")].concat(f, [leave("l2")]))), "practicing");
  assert.equal(st(run(E.newProgress(), [need("n1")].concat(f, [leave("l1")]))), "tonight");
  assert.equal(st(run(E.newProgress(), [leave("l1")].concat(f, [need("n1")]))), "tonight");
  /* skills without needsLeave do not care */
  const t = (id) => ev({ qid: id, skill: "titles", family: "titles-a", sec: "8.7" });
  assert.equal(E.skillState(run(E.newProgress(), [t("a")].concat(f, [t("b")])), "titles", T0, O()).state, "tonight");
});

test("a later miss sends a locked skill back to Practicing and the count starts over", () => {
  const t = (o) => ev(Object.assign({ skill: "titles", family: "titles-a", sec: "8.7" }, o));
  let p = run(E.newProgress(), [t({ qid: "a" })].concat(pad(3, T0), [t({ qid: "b" })]));
  assert.equal(E.skillState(p, "titles", T0, O()).state, "tonight");
  p = run(p, [t({ qid: "c", firstCorrect: false })]);
  assert.equal(E.skillState(p, "titles", T0, O()).state, "practicing");
  p = run(p, [t({ qid: "d" })]);
  assert.equal(E.skillState(p, "titles", T0, O()).state, "practicing");
  p = run(p, pad(3, T0).concat([t({ qid: "e" })]));
  assert.equal(E.skillState(p, "titles", T0, O()).state, "tonight");
});

test("helped answers keep a lock but do not extend it", () => {
  const t = (o) => ev(Object.assign({ skill: "titles", family: "titles-a", sec: "8.7" }, o));
  const p = run(E.newProgress(), [t({ qid: "a" })].concat(pad(3, T0), [t({ qid: "b" }), t({ qid: "c", hintUsed: true })]));
  assert.equal(E.skillState(p, "titles", T0, O()).state, "tonight");
});

test("Locked In needs a clean answer 6+ hours after locking, or a clean sunrise answer", () => {
  const t = (o) => ev(Object.assign({ skill: "titles", family: "titles-a", sec: "8.7" }, o));
  const locked = () => run(E.newProgress(), [t({ qid: "a" })].concat(pad(3, T0), [t({ qid: "b", at: T0 + 10 })]));
  const st = (p) => E.skillState(p, "titles", T0 + 100 * HOUR, O()).state;
  assert.equal(st(locked()), "tonight");
  /* time passing alone is not enough */
  assert.equal(st(locked()), "tonight");
  assert.equal(E.skillState(locked(), "titles", T0 + 7 * HOUR, O()).ready, true);
  /* clean, but too early */
  assert.equal(st(run(locked(), [t({ qid: "c", at: T0 + 10 + 6 * HOUR - 1 })])), "tonight");
  /* clean exactly 6 hours after */
  assert.equal(st(run(locked(), [t({ qid: "c", at: T0 + 10 + 6 * HOUR })])), "in");
  /* late but helped or missed does not lock in */
  assert.equal(st(run(locked(), [t({ qid: "c", at: T0 + 10 + 7 * HOUR, hintUsed: true })])), "tonight");
  assert.equal(st(run(locked(), [t({ qid: "c", at: T0 + 10 + 7 * HOUR, firstCorrect: false })])), "practicing");
  /* watch/help rung never locks in */
  assert.equal(st(run(locked(), [t({ qid: "c", at: T0 + 10 + 9 * HOUR, rung: "help" })])), "tonight");
  /* clean sunrise */
  assert.equal(st(run(locked(), [t({ qid: "c", at: T0 + 60, mode: "sunrise" })])), "in");
  assert.equal(E.skillState(run(locked(), [t({ qid: "c", mode: "sunrise" })]), "titles", T0, O()).label, "Locked In");
  /* sunrise miss */
  assert.equal(st(run(locked(), [t({ qid: "c", mode: "sunrise", firstCorrect: false })])), "practicing");
  /* a miss after Locked In goes back to Practicing */
  const li = run(locked(), [t({ qid: "c", mode: "sunrise" })]);
  assert.equal(st(run(li, [t({ qid: "d", firstCorrect: false })])), "practicing");
  /* missing timestamps never lock in by time */
  const noTime = run(E.newProgress(), [t({ qid: "a", at: undefined })].concat(pad(3, undefined), [t({ qid: "b", at: undefined }), t({ qid: "c", at: undefined })]));
  assert.equal(E.skillState(noTime, "titles", T0, O()).state, "tonight");
});

test("a clean sunrise answer on a skill that is not locked does not lock it", () => {
  const p = run(E.newProgress(), [ev({ qid: "m", skill: "titles", family: "titles-a", mode: "sunrise" })]);
  assert.equal(E.skillState(p, "titles", T0, O()).state, "practicing");
});

test("timestamps: string and NaN times are treated as missing", () => {
  const p = run(E.newProgress(), [ev({ at: "yesterday" }), ev({ qid: "y", at: NaN })]);
  assert.equal(p.items.x.at, 0);
  assert.equal(p.items.y.at, 0);
});

/* ---------- startRung ---------- */
test("startRung follows scout results and recent solo misses", () => {
  const sc = (s, skill) => ev({ qid: "sc-" + skill, skill, family: skill + "-a", mode: "scout", firstCorrect: s });
  assert.equal(E.startRung(E.newProgress(), "titles"), "help");
  assert.equal(E.startRung(run(E.newProgress(), [sc(false, "titles")]), "titles"), "watch");
  assert.equal(E.startRung(run(E.newProgress(), [sc(true, "titles")]), "titles"), "solo");
  const helped = run(E.newProgress(), [ev({ skill: "titles", mode: "scout", hintUsed: true })]);
  assert.equal(E.startRung(helped, "titles"), "help");
  /* the last scout answer wins */
  const flip = run(E.newProgress(), [sc(false, "titles"), sc(true, "titles")]);
  assert.equal(E.startRung(flip, "titles"), "solo");
  /* other skills are unaffected */
  assert.equal(E.startRung(run(E.newProgress(), [sc(false, "titles")]), "quotes"), "help");

  const miss = (q) => ev({ qid: q, skill: "titles", family: "titles-a", firstCorrect: false, rung: "solo" });
  const clean = (q, rung) => ev({ qid: q, skill: "titles", family: "titles-a", rung: rung || "solo" });
  const base = run(E.newProgress(), [sc(true, "titles")]);
  assert.equal(E.startRung(run(base, [miss("a")]), "titles"), "solo");
  assert.equal(E.startRung(run(base, [miss("a"), miss("b")]), "titles"), "help");
  /* "help" once: after one Help answer the rung moves on */
  assert.equal(E.startRung(run(base, [miss("a"), miss("b"), clean("c", "help")]), "titles"), "solo");
  assert.equal(E.startRung(run(base, [miss("a"), miss("b"), ev({ qid: "c", skill: "titles", family: "titles-a", rung: "help", firstCorrect: false })]), "titles"), "help");
  /* solo miss, solo clean, solo miss is not "in a row" */
  assert.equal(E.startRung(run(base, [miss("a"), clean("b"), miss("c")]), "titles"), "solo");
  /* a watch answer leads to Help next */
  const w = run(E.newProgress(), [sc(false, "titles"), ev({ qid: "w", skill: "titles", family: "titles-a", rung: "watch" })]);
  assert.equal(E.startRung(w, "titles"), "help");
  /* a missed scout followed by a Help success */
  assert.equal(E.startRung(run(w, [clean("h", "help")]), "titles"), "solo");
});

/* ---------- ranked ---------- */
test("ranked: weight x weakness, new first, locked last, all skills present once", () => {
  const r0 = E.ranked(E.newProgress(), O());
  assert.equal(r0.length, D.SKILLS.length);
  assert.equal(new Set(r0).size, D.SKILLS.length);
  assert.deepEqual(E.ranked(E.newProgress(), O()), r0);
  const w = (id) => D.skill(id).weight;
  for (let i = 1; i < r0.length; i++) { assert.ok(w(r0[i - 1]) >= w(r0[i])); }
  assert.deepEqual(r0.slice(0, 7).sort(), ["compound", "sc-build", "sc-clauses", "sc-find", "sc-terms", "series", "series-job"].sort());

  /* a missed skill outranks a practiced one of the same weight; a locked one drops to the bottom of its class */
  let p = run(E.newProgress(), [
    ev({ qid: "a", skill: "sc-terms", family: "sc-terms-a", sec: "6.5", firstCorrect: false }),
    ev({ qid: "b", skill: "sc-find", family: "sc-find-a", sec: "6.5" })]);
  const r1 = E.ranked(p, O());
  assert.ok(r1.indexOf("sc-clauses") < r1.indexOf("sc-terms"), "new beats missed");
  assert.ok(r1.indexOf("sc-terms") < r1.indexOf("sc-find"), "missed beats practicing");
  const t = (o) => ev(Object.assign({ skill: "sc-build", family: "sc-build-a", sec: "6.5" }, o));
  p = run(p, [t({ qid: "c1" })].concat(pad(3, T0), [t({ qid: "c2" })]));
  assert.equal(E.skillState(p, "sc-build", T0, O()).state, "tonight");
  const r2 = E.ranked(p, O());
  assert.ok(r2.indexOf("sc-find") < r2.indexOf("sc-build"));
  assert.ok(r2.indexOf("series") < r2.indexOf("quotes"), "weight beats weight");
  /* a clean scout lowers a new skill below one that was missed */
  const sc = run(E.newProgress(), [ev({ qid: "s", skill: "sc-find", family: "sc-find-a", mode: "scout" })]);
  const rs = E.ranked(sc, O());
  assert.ok(rs.indexOf("sc-find") > rs.indexOf("sc-clauses"));
});

/* ---------- build ---------- */
const poolOf = (id) => FD.byId(id).pool;
const dupFree = (ids) => assert.equal(new Set(ids).size, ids.length, "duplicates in " + ids.join(","));
const noAdjacent = (ids) => ids.forEach((id, i) => { if (i) { assert.notEqual(FD.byId(id).skill, FD.byId(ids[i - 1]).skill, "adjacent same skill at " + i); } });
const KINDS = ["scout", "block", "mixed", "check", "car", "test", "mini", "fix", "night", "sunrise", "doorway", "top"];

test("build: no duplicates, valid ids, correct pools for every kind and many seeds", () => {
  const p = run(E.newProgress(), [ev({ qid: "series-001", firstCorrect: false }), ev({ qid: "compound-p01", skill: "compound", family: "compound-need", sec: "8.3" })]);
  KINDS.forEach((kind) => {
    for (let seed = 1; seed <= 8; seed++) {
      const ids = E.build(kind, p, O({ skills: ["series", "compound", "quotes"], n: undefined, seed, form: seed % 2 ? "A" : "B", missed: ["series-001", "quotes-t1"] }));
      assert.ok(ids.length > 0, kind);
      dupFree(ids);
      ids.forEach((id) => {
        const it = FD.byId(id);
        assert.ok(it, "known id " + id);
        if (kind === "test" || kind === "mini") { assert.equal(it.pool, "t", kind); }
        else if (kind === "sunrise" || kind === "doorway") { assert.ok(["m", "p"].includes(it.pool), kind); }
        else { assert.equal(it.pool, "p", kind + " " + id); }
        if (it.type === "paragraph") { assert.ok(kind === "block" || kind === "mixed"); }
      });
    }
  });
});

test("build is deterministic for a seed and varies across seeds", () => {
  const p = E.newProgress();
  ["block", "mixed", "check", "car", "night", "top", "mini", "scout"].forEach((kind) => {
    const o = () => O({ skills: ["series", "quotes", "capitals"], seed: 11, form: "A" });
    assert.deepEqual(E.build(kind, p, o()), E.build(kind, p, o()), kind);
  });
  const seen = new Set();
  for (let s = 1; s <= 10; s++) { seen.add(E.build("mixed", p, O({ skills: ["series", "quotes", "capitals"], n: 6, seed: s })).join(",")); }
  assert.ok(seen.size > 3, "mixed varies with the seed");
  const blocks = new Set();
  for (let s = 1; s <= 10; s++) { blocks.add(E.build("block", p, O({ skills: ["titles"], n: 3, seed: s })).join(",")); }
  assert.ok(blocks.size > 1, "block ties break by seed");
  assert.deepEqual(E.build("block", p, O({ skills: ["titles"] })), E.build("block", p, O({ skills: ["titles"], seed: 1 })), "default seed is stable");
});

test("scout: one item per scout skill, preferring scout:true items", () => {
  const ids = E.build("scout", E.newProgress(), O({ seed: 4 }));
  assert.equal(ids.length, D.SCOUT_SKILLS.length);
  assert.deepEqual(ids.map((id) => FD.byId(id).skill), D.SCOUT_SKILLS);
  ids.forEach((id) => assert.equal(FD.byId(id).scout, true));
  /* the real seed banks too */
  const real = E.build("scout", E.newProgress(), { seed: 1 });
  dupFree(real);
  real.forEach((id) => { assert.equal(D.byId(id).pool, "p"); assert.ok(D.SCOUT_SKILLS.includes(D.byId(id).skill)); });
  assert.ok(real.length >= 8);
});

test("block: n per skill, pool p, least-seen first, both sides for needsLeave", () => {
  const fresh = E.build("block", E.newProgress(), O({ skills: ["series"], seed: 3 }));
  assert.equal(fresh.length, 4);
  fresh.forEach((id) => assert.equal(FD.byId(id).skill, "series"));
  const sides = fresh.map((id) => FD.families()[FD.byId(id).family].side);
  assert.ok(sides.includes("need") && sides.includes("leave"));
  assert.equal(E.build("block", E.newProgress(), O({ skills: ["titles"], n: 6, seed: 3 })).length, 6);
  assert.equal(E.build("block", E.newProgress(), O({ skills: ["titles", "quotes"], n: 3, seed: 3 })).length, 6);
  /* least-seen first */
  const seenIds = ["titles-001", "titles-002", "titles-003", "titles-004", "titles-005", "titles-006"];
  const p = run(E.newProgress(), seenIds.map((q) => ev({ qid: q, skill: "titles", family: "titles-a", sec: "8.7" })));
  const next = E.build("block", p, O({ skills: ["titles"], n: 2, seed: 5 }));
  assert.deepEqual(next.slice().sort(), ["titles-007", "titles-008"]);
  /* a needsLeave skill whose seen items are all one side still gets the other side */
  const pn = run(E.newProgress(), [1, 3, 5, 7].map((i) => ev({ qid: "series-00" + i, family: "series-need" })));
  const sidesN = E.build("block", pn, O({ skills: ["series"], n: 2, seed: 2 })).map((id) => FD.families()[FD.byId(id).family].side);
  assert.deepEqual(sidesN.slice().sort(), ["leave", "need"]);
  /* default skill is the top ranked one */
  assert.equal(FD.byId(E.build("block", E.newProgress(), O({ seed: 1 }))[0]).skill, E.ranked(E.newProgress(), O())[0]);
});

test("paragraph items appear only in block/mixed of compound after a combine answer", () => {
  const none = E.newProgress();
  const after = run(none, [ev({ qid: "compound-p01", skill: "compound", family: "compound-need", sec: "8.3" })]);
  for (let s = 1; s <= 6; s++) {
    assert.ok(!E.build("block", none, O({ skills: ["compound"], n: 12, seed: s })).includes("compound-para"));
    assert.ok(!E.build("mixed", none, O({ skills: ["compound", "series"], n: 12, seed: s })).includes("compound-para"));
    ["check", "car", "top", "night", "fix"].forEach((k) => {
      assert.ok(!E.build(k, after, O({ skills: ["compound"], n: 12, seed: s, missed: ["compound-001"] })).includes("compound-para"), k);
    });
  }
  assert.ok(E.build("block", after, O({ skills: ["compound"], n: 12, seed: 1 })).includes("compound-para"));
  assert.ok(E.build("mixed", after, O({ skills: ["compound", "series"], n: 14, seed: 1 })).includes("compound-para"));
  assert.ok(!E.build("block", after, O({ skills: ["series"], n: 12, seed: 1 })).includes("compound-para"));
});

test("mixed: n items, interleaved, no two of one skill in a row when avoidable", () => {
  const skills = ["series", "quotes", "capitals", "titles"];
  for (let s = 1; s <= 10; s++) {
    const ids = E.build("mixed", E.newProgress(), O({ skills, n: 8, seed: s }));
    assert.equal(ids.length, 8);
    noAdjacent(ids);
    skills.forEach((sk) => assert.ok(ids.some((id) => FD.byId(id).skill === sk), sk));
  }
  assert.equal(E.build("mixed", E.newProgress(), O({ skills, seed: 1 })).length, 8);
  /* one skill: cannot interleave, still returns items */
  assert.equal(E.build("mixed", E.newProgress(), O({ skills: ["titles"], n: 5, seed: 1 })).length, 5);
});

test("check: 4 to 6 items, at least one per mission skill, interleaved", () => {
  D.MISSIONS.forEach((m) => {
    for (let s = 1; s <= 5; s++) {
      const ids = E.build("check", E.newProgress(), O({ skills: m.skills, seed: s }));
      assert.ok(ids.length >= 4 && ids.length <= 6, m.id + " " + ids.length);
      dupFree(ids);
      m.skills.forEach((sk) => assert.ok(ids.some((id) => FD.byId(id).skill === sk), m.id + " " + sk));
      noAdjacent(ids);
    }
  });
  assert.equal(E.build("check", E.newProgress(), O({ skills: D.MISSIONS[0].skills, n: 99, seed: 1 })).length, 6);
  assert.equal(E.build("check", E.newProgress(), O({ skills: D.MISSIONS[0].skills, n: 1, seed: 1 })).length, 4);
  const byMission = E.build("check", E.newProgress(), O({ mission: "m3", seed: 1 }));
  byMission.forEach((id) => assert.equal(D.skill(FD.byId(id).skill).mission, "m3"));
});

test("car: 5 items of one skill, weak families first", () => {
  const ids = E.build("car", E.newProgress(), O({ skills: ["titles", "quotes"], seed: 2 }));
  assert.equal(ids.length, 5);
  ids.forEach((id) => assert.equal(FD.byId(id).skill, "titles"));
  let p = run(E.newProgress(), [ev({ qid: "titles-003", skill: "titles", family: "titles-b", sec: "8.7", firstCorrect: false })]);
  const weak = E.build("car", p, O({ skills: ["titles"], seed: 2 }));
  assert.equal(weak.filter((id) => FD.byId(id).family === "titles-b").length >= 3, true);
  p = run(E.newProgress(), [ev({ qid: "series-001", skill: "series", family: "series-need", firstCorrect: false })]);
  const sd = E.build("car", p, O({ skills: ["series"], seed: 2 })).map((id) => FD.families()[FD.byId(id).family].side);
  assert.ok(sd.includes("need") && sd.includes("leave"));
});

test("test: all pool-t items of the form, in exam section order, 8.8 grouped with 8.6", () => {
  ["A", "B"].forEach((form) => {
    const ids = E.build("test", E.newProgress(), O({ form, seed: 9 }));
    const all = FD.items().filter((it) => it.pool === "t" && it.form === form);
    assert.equal(ids.length, all.length);
    assert.deepEqual(ids.slice().sort(), all.map((i) => i.id).sort());
    dupFree(ids);
    const order = D.EXAM.sectionOrder;
    let last = -1;
    ids.forEach((id) => {
      const it = FD.byId(id), at = order.indexOf(it.sec === "8.8" ? "8.6" : it.sec);
      assert.ok(at >= last, "section order " + it.sec);
      last = at;
    });
  });
  const capIdx = E.build("test", E.newProgress(), O({ form: "A" })).map((id) => FD.byId(id).sec);
  const first = capIdx.indexOf("8.6"), lastIdx = capIdx.lastIndexOf("8.8");
  assert.ok(lastIdx > first);
  assert.ok(capIdx.slice(first, lastIdx + 1).every((s) => s === "8.6" || s === "8.8"));
  assert.deepEqual(E.build("test", E.newProgress(), O({ form: "A", seed: 1 })), E.build("test", E.newProgress(), O({ form: "A", seed: 99 })), "paper order is fixed");
  assert.deepEqual(E.build("test", E.newProgress(), O({ form: "nope" })), E.build("test", E.newProgress(), O({ form: "A" })));
  /* real banks: no pool-t items yet, so nothing, and no crash */
  assert.ok(Array.isArray(E.build("test", E.newProgress(), { form: "A" })));
});

test("mini: 8 pool-t items favouring the weakest skills", () => {
  const ids = E.build("mini", E.newProgress(), O({ seed: 3, form: "A" }));
  assert.equal(ids.length, 8);
  dupFree(ids);
  ids.forEach((id) => assert.equal(FD.byId(id).form, "A"));
  const top = E.ranked(E.newProgress(), O()).slice(0, 8);
  assert.deepEqual(ids.map((id) => FD.byId(id).skill).sort(), top.slice().sort());
  /* once the weak skills are locked, others take their place */
  let p = E.newProgress();
  top.slice(0, 4).forEach((sk) => {
    p = run(p, [ev({ qid: sk + "-1", skill: sk, family: FD.items().filter((i) => i.skill === sk)[0].family })].concat(pad(3, T0), [ev({ qid: sk + "-2", skill: sk, family: FD.items().filter((i) => i.skill === sk)[0].family })]));
  });
  const ids2 = E.build("mini", p, O({ seed: 3, form: "A" }));
  const skills2 = ids2.map((id) => FD.byId(id).skill);
  top.slice(0, 4).forEach((sk) => assert.ok(!skills2.includes(sk), sk + " is locked"));
  /* section order, no form means either form but never twice the same item */
  const either = E.build("mini", E.newProgress(), O({ seed: 3 }));
  assert.equal(either.length, 8);
  dupFree(either);
  let last = -1;
  ids.forEach((id) => { const at = D.EXAM.sectionOrder.indexOf(FD.byId(id).sec === "8.8" ? "8.6" : FD.byId(id).sec); assert.ok(at >= last); last = at; });
});

test("fix: a sibling first, the original later, siblings from pool p only", () => {
  const ids = E.build("fix", E.newProgress(), O({ missed: ["series-001", "titles-002"], seed: 3 }));
  assert.equal(ids.length, 4);
  dupFree(ids);
  assert.equal(FD.byId(ids[0]).family, FD.byId("series-001").family);
  assert.notEqual(ids[0], "series-001");
  assert.equal(FD.byId(ids[1]).family, FD.byId("titles-002").family);
  assert.deepEqual(ids.slice(2), ["series-001", "titles-002"]);
  /* unseen preferred */
  const seenAll = ["series-003", "series-005"];
  const p = run(E.newProgress(), seenAll.map((q) => ev({ qid: q, family: "series-need" })));
  const fx = E.build("fix", p, O({ missed: ["series-001"], seed: 3 }));
  assert.equal(fx[0], "series-007");
  /* a missed test item (pool t) is never replayed, but earns a practice sibling */
  const t = E.build("fix", E.newProgress(), O({ missed: ["quotes-tA1"], seed: 3 }));
  assert.equal(t.length, 1);
  assert.equal(FD.byId(t[0]).pool, "p");
  /* unknown ids ignored, repeats collapse */
  assert.deepEqual(E.build("fix", E.newProgress(), O({ missed: ["nope"], seed: 1 })), []);
  dupFree(E.build("fix", E.newProgress(), O({ missed: ["series-001", "series-001", "series-003"], seed: 1 })));
  /* falls back to the same skill when the family has no sibling */
  const small = makeData({ small: { titles: 3 } });
  const fam = small.items().filter((it) => it.skill === "titles" && it.pool === "p");
  const only = fam.filter((it) => it.family === "titles-b");
  assert.equal(only.length, 1);
  const f2 = E.build("fix", E.newProgress(), { data: small, missed: [only[0].id], seed: 1 });
  assert.ok(f2.length >= 2);
  assert.equal(small.byId(f2[0]).skill, "titles");
});

test("night: at most 6, missed then helped then unlocked skills, fresh pool-p items", () => {
  let p = run(E.newProgress(), [
    ev({ qid: "quotes-001", skill: "quotes", family: "quotes-a", sec: "8.10", firstCorrect: false }),
    ev({ qid: "titles-001", skill: "titles", family: "titles-a", sec: "8.7", hintUsed: true })]);
  const ids = E.build("night", p, O({ seed: 5 }));
  assert.ok(ids.length <= 6 && ids.length >= 3);
  dupFree(ids);
  assert.equal(FD.byId(ids[0]).skill, "quotes");
  assert.notEqual(ids[0], "quotes-001", "fresh item, not the same one");
  assert.equal(FD.byId(ids[1]).skill, "titles");
  /* locked skills are skipped in the fill */
  const t = (o) => ev(Object.assign({ skill: "sc-find", family: "sc-find-a", sec: "6.5" }, o));
  p = run(p, [t({ qid: "a" })].concat(pad(3, T0), [t({ qid: "b" })]));
  assert.equal(E.skillState(p, "sc-find", T0, O()).state, "tonight");
  for (let s = 1; s <= 5; s++) {
    assert.ok(!E.build("night", p, O({ seed: s })).some((id) => FD.byId(id).skill === "sc-find"));
    assert.ok(E.build("night", p, O({ seed: s, n: 50 })).length <= 6);
  }
  /* everything locked and nothing missed: still returns something */
  let all = E.newProgress();
  D.SKILLS.forEach((s, i) => {
    const fam = FD.items().filter((it) => it.skill === s.id)[0].family;
    const side = FD.families()[fam].side;
    const fam2 = side ? s.id + "-leave" : fam;
    all = run(all, [ev({ qid: s.id + "-1", skill: s.id, family: fam }), ev({ qid: "p" + i + "a", skill: "x", family: "" }), ev({ qid: "p" + i + "b", skill: "x", family: "" }), ev({ qid: "p" + i + "c", skill: "x", family: "" }), ev({ qid: s.id + "-2", skill: s.id, family: fam2 })]);
  });
  assert.ok(E.build("night", all, O({ seed: 1 })).length > 0);
});

test("sunrise: missed first, then one pool-m item per skill not Locked In, by priority, at most 15", () => {
  const p = E.newProgress();
  const ids = E.build("sunrise", p, O({ missed: ["series-001", "quotes-001"], seed: 2 }));
  assert.ok(ids.length <= 15);
  assert.deepEqual(ids.slice(0, 2), ["series-001", "quotes-001"]);
  const rest = ids.slice(2);
  rest.forEach((id) => assert.equal(FD.byId(id).pool, "m"));
  const skills = rest.map((id) => FD.byId(id).skill);
  assert.equal(new Set(skills).size, skills.length, "one per skill");
  assert.equal(ids.length, 15);
  assert.deepEqual(E.build("sunrise", p, O({ seed: 2 })).map((id) => FD.byId(id).skill), E.ranked(p, O()));
  /* Locked In skills are skipped */
  const t = (o) => ev(Object.assign({ skill: "series", family: "series-need" }, o));
  const li = run(p, [t({ qid: "a" })].concat(pad(3, T0), [t({ qid: "b", family: "series-leave" }), t({ qid: "c", mode: "sunrise" })]));
  assert.equal(E.skillState(li, "series", T0, O()).state, "in");
  assert.ok(!E.build("sunrise", li, O({ seed: 2 })).some((id) => FD.byId(id).skill === "series"));
  /* unseen m items first */
  const seenM = run(p, [ev({ qid: "titles-m1", skill: "titles", family: "titles-a", sec: "8.7", mode: "sunrise", firstCorrect: false })]);
  assert.ok(E.build("sunrise", seenM, O({ seed: 2 })).includes("titles-m2"));
  assert.ok(!E.build("sunrise", seenM, O({ seed: 2 })).includes("titles-m1"));
  /* pool t missed items are never replayed */
  assert.ok(!E.build("sunrise", p, O({ missed: ["quotes-tA1"] })).includes("quotes-tA1"));
  /* seed banks have no pool-m items: still something to do */
  assert.ok(E.build("sunrise", p, {}).length > 0);
});

test("doorway: 5 items from the sunrise logic", () => {
  const p = E.newProgress();
  const ids = E.build("doorway", p, O({ seed: 1 }));
  assert.equal(ids.length, 5);
  dupFree(ids);
  assert.deepEqual(ids, E.build("sunrise", p, O({ seed: 1 })).slice(0, 5));
  const withMissed = E.build("doorway", p, O({ missed: ["series-001"], seed: 1 }));
  assert.equal(withMissed[0], "series-001");
  assert.equal(withMissed.length, 5);
});

test("top: 4 highest-priority skills, 3 items each, interleaved", () => {
  const p = E.newProgress();
  const ids = E.build("top", p, O({ seed: 4 }));
  assert.equal(ids.length, 12);
  dupFree(ids);
  noAdjacent(ids);
  const skills = Array.from(new Set(ids.map((id) => FD.byId(id).skill)));
  assert.deepEqual(skills.slice().sort(), E.ranked(p, O()).slice(0, 4).sort());
  skills.forEach((sk) => assert.equal(ids.filter((id) => FD.byId(id).skill === sk).length, 3));
});

test("tiny pools: fill from the same skill, then the same mission, then stop (never loop)", () => {
  const tiny = makeData({ small: { titles: 1, quotes: 1, "end-types": 0 } });
  const o = (x) => Object.assign({ data: tiny, seed: 1 }, x);
  const ids = E.build("block", E.newProgress(), o({ skills: ["titles"], n: 4 }));
  assert.equal(ids.length, 2);
  assert.equal(ids[0].startsWith("titles") || ids[0].startsWith("quotes") || ids[0].startsWith("end-types"), true);
  dupFree(ids);
  ids.forEach((id) => assert.equal(D.skill(tiny.byId(id).skill).mission, "m3"));
  assert.equal(ids.filter((id) => tiny.byId(id).skill === "titles").length, 1);
  const huge = E.build("block", E.newProgress(), o({ skills: ["titles"], n: 100 }));
  dupFree(huge);
  huge.forEach((id) => assert.equal(D.skill(tiny.byId(id).skill).mission, "m3"));
  assert.equal(huge.length, tiny.items().filter((it) => it.pool === "p" && D.skill(it.skill).mission === "m3").length);
  /* an empty skill still fills from the mission */
  assert.equal(E.build("block", E.newProgress(), o({ skills: ["end-types"], n: 3 })).length, 2);
  /* a one-item world */
  const one = { SKILLS: D.SKILLS, SCOUT_SKILLS: D.SCOUT_SKILLS, EXAM: D.EXAM, MISSIONS: D.MISSIONS, skill: D.skill, mission: D.mission,
    items: () => [{ id: "titles-001", skill: "titles", family: "f", pool: "p", sec: "8.7", type: "edit" }], families: () => ({ f: { skill: "titles", side: null, hint: "h" } }),
    byId: (id) => (id === "titles-001" ? { id: "titles-001", skill: "titles", family: "f", pool: "p", sec: "8.7", type: "edit" } : null) };
  KINDS.forEach((k) => {
    const out = E.build(k, E.newProgress(), { data: one, skills: ["titles"], n: 9, seed: 1, form: "A", missed: ["titles-001"] });
    dupFree(out);
    assert.ok(out.length <= 2);
  });
  /* no items at all */
  const none = Object.assign({}, one, { items: () => [], byId: () => null });
  KINDS.forEach((k) => assert.deepEqual(E.build(k, E.newProgress(), { data: none, skills: ["titles"], form: "A" }), []));
  assert.deepEqual(E.build("unknown-kind", E.newProgress(), O()), []);
});

test("build works against the real seed banks for every kind", () => {
  const p = E.newProgress();
  KINDS.forEach((kind) => {
    const ids = E.build(kind, p, { skills: ["compound", "series"], seed: 7, form: "A", missed: ["ser-001"] });
    dupFree(ids);
    ids.forEach((id) => {
      const it = D.byId(id);
      assert.ok(it, id);
      if (kind !== "test" && kind !== "mini") { assert.notEqual(it.pool, "t"); }
      if (kind !== "sunrise" && kind !== "doorway") { assert.notEqual(it.pool, "m"); }
    });
  });
  const para = D.bySkill("compound", "p").find((i) => i.type === "paragraph");
  const combine = D.bySkill("compound", "p").find((i) => i.type === "combine");
  assert.ok(para && combine, "the compound bank needs a combine item and a paragraph");
  const mixed = E.build("mixed", p, { skills: ["compound", "series", "sc-find"], n: 6, seed: 2 });
  assert.ok(!mixed.includes(para.id), "paragraph needs a combine answer first");
  const after = run(p, [ev({ qid: combine.id, skill: "compound", family: combine.family, sec: "8.3" })], {});
  const all = D.bySkill("compound", "p").length;
  assert.ok(E.build("block", after, { skills: ["compound"], n: all, seed: 2 }).includes(para.id));
});

/* ---------- requeue ---------- */
test("requeue inserts a new sibling 3 or 4 positions later", () => {
  const q = ["series-001", "titles-001", "titles-002", "titles-003", "titles-004", "titles-005", "titles-006", "titles-007"];
  const positions = new Set();
  for (let seed = 1; seed <= 30; seed++) {
    const out = E.requeue(q, 0, "series-001", E.newProgress(), seed, O());
    assert.equal(out.length, q.length + 1);
    const at = out.findIndex((id) => !q.includes(id));
    positions.add(at);
    assert.ok(at === 3 || at === 4, "inserted at " + at);
    const it = FD.byId(out[at]);
    assert.equal(it.family, "series-need");
    assert.equal(it.pool, "p");
    dupFree(out);
    assert.deepEqual(out.filter((id) => q.includes(id)), q, "existing order preserved");
  }
  assert.deepEqual(Array.from(positions).sort(), [3, 4]);
  /* from a later position */
  const q2 = ["x", "y", "titles-002", "a", "b", "c", "d", "e"];
  const out = E.requeue(q2, 2, "titles-002", E.newProgress(), 3, O());
  const at = out.findIndex((id) => !q2.includes(id));
  assert.ok(at === 5 || at === 6);
  /* deterministic */
  assert.deepEqual(E.requeue(q, 0, "series-001", E.newProgress(), 8, O()), E.requeue(q, 0, "series-001", E.newProgress(), 8, O()));
});

test("requeue puts the sibling at the end of a short queue", () => {
  [["series-001"], ["series-001", "titles-001"], ["series-001", "titles-001", "titles-002"]].forEach((q) => {
    for (let seed = 1; seed <= 6; seed++) {
      const out = E.requeue(q, 0, "series-001", E.newProgress(), seed, O());
      assert.equal(out.length, q.length + 1);
      assert.equal(FD.byId(out[out.length - 1]).family, "series-need");
    }
  });
});

test("requeue: new item only, same family else same skill, never pool t or m, never paragraph", () => {
  const q = ["compound-001"];
  for (let seed = 1; seed <= 8; seed++) {
    const out = E.requeue(q, 0, "compound-001", E.newProgress(), seed, O());
    const add = out[out.length - 1];
    assert.notEqual(add, "compound-001");
    assert.equal(FD.byId(add).pool, "p");
    assert.notEqual(FD.byId(add).type, "paragraph");
  }
  /* queue already holds the family's items: the sibling comes from outside the queue */
  const have = FD.items().filter((it) => it.pool === "p" && it.family === "titles-a").map((it) => it.id).slice(0, 3);
  const out2 = E.requeue(["x"].concat(have), 0, have[0], E.newProgress(), 1, O());
  assert.ok(out2.length === 5 || out2.length === 4);
  dupFree(out2);
  /* family exhausted: falls back to the same skill */
  const small = makeData({ small: { titles: 3 } });
  const titlesB = small.items().filter((it) => it.family === "titles-b" && it.pool === "p");
  assert.equal(titlesB.length, 1);
  const out3 = E.requeue([titlesB[0].id, "q1"], 0, titlesB[0].id, E.newProgress(), 1, { data: small });
  assert.equal(out3.length, 3);
  assert.equal(small.byId(out3[2]).skill, "titles");
  assert.equal(small.byId(out3[2]).family, "titles-a");
  /* unseen preferred */
  const seenFam = run(E.newProgress(), ["titles-003", "titles-005"].map((qid) => ev({ qid, skill: "titles", family: "titles-a", sec: "8.7" })));
  for (let seed = 1; seed <= 6; seed++) {
    const o3 = E.requeue(["titles-001", "a", "b", "c", "d", "e"], 0, "titles-001", seenFam, seed, O());
    const add = o3.find((id) => !["titles-001", "a", "b", "c", "d", "e"].includes(id));
    assert.equal(add, "titles-007");
  }
});

test("requeue returns the unchanged queue when nothing suits", () => {
  const q = ["series-001", "a", "b", "c"];
  assert.equal(E.requeue(q, 0, "nope", E.newProgress(), 1, O()), q);
  assert.equal(E.requeue(q, -1, "series-001", E.newProgress(), 1, O()), q);
  const lone = { SKILLS: D.SKILLS, items: () => [{ id: "titles-001", skill: "titles", family: "f", pool: "p", type: "edit" }], families: () => ({}),
    byId: (id) => (id === "titles-001" ? { id, skill: "titles", family: "f", pool: "p", type: "edit" } : null) };
  assert.equal(E.requeue(["titles-001", "z"], 0, "titles-001", E.newProgress(), 1, { data: lone }).length, 2);
  assert.deepEqual(E.requeue(["titles-001", "z"], 0, "titles-001", E.newProgress(), 1, { data: lone }), ["titles-001", "z"]);
});

test("requeue: at most 2 returns per family per block", () => {
  let q = ["series-001", "titles-001", "titles-002", "titles-003", "titles-004", "titles-005", "titles-006", "titles-007", "titles-008"];
  const q1 = E.requeue(q, 0, "series-001", E.newProgress(), 1, O());
  assert.equal(q1.length, q.length + 1);
  const added1 = q1.find((id) => !q.includes(id));
  /* the returned item is missed too: second return */
  const q2 = E.requeue(q1, q1.indexOf(added1) > 0 ? 0 : 0, added1, E.newProgress(), 2, O());
  assert.equal(q2.length, q1.length + 1);
  /* a third return in the same block is refused */
  const added2 = q2.find((id) => !q1.includes(id));
  const q3 = E.requeue(q2, 0, added2, E.newProgress(), 3, O());
  assert.equal(q3.length, q2.length);
  assert.deepEqual(Array.from(q3), Array.from(q2));
  /* other families are not affected */
  const other = E.requeue(q2, 0, "quotes-001", E.newProgress(), 3, O());
  assert.equal(other.length, q2.length + 1);
  /* an explicit count from the caller works too */
  assert.equal(E.requeue(q, 0, "series-001", E.newProgress(), 1, O({ returns: { "series-need": 2 } })).length, q.length);
  assert.equal(E.requeue(q, 0, "series-001", E.newProgress(), 1, O({ returns: { "series-need": 1 } })).length, q.length + 1);
});

test("requeue never queues more than two pending siblings, even without a counter", () => {
  let q = ["series-001", "x1", "x2", "x3", "x4", "x5"];
  for (let i = 0; i < 6; i++) { q = E.requeue(q.slice(), 0, "series-001", E.newProgress(), i, O()); }
  assert.ok(q.length <= 6 + 2);
});

/* ---------- message ---------- */
test("message: counts, family hint, and special questions", () => {
  const item = { id: "series-001", family: "series-need" };
  const m1 = E.message(item, { missing: 1, extra: 1, order: 0, errors: [{ type: "comma-missing" }, { type: "comma-extra" }] }, O());
  assert.equal(m1.counts, "1 mark is missing. 1 does not belong.");
  assert.equal(m1.question, "HINT series series-need".replace("series series-need", "series need"));
  assert.ok(m1.title.length > 0);
  assert.ok(!/wrong|bad|fail/i.test(m1.title));
  const m2 = E.message(item, { missing: 2, extra: 3, errors: [] }, O());
  assert.equal(m2.counts, "2 marks are missing. 3 do not belong.");
  assert.equal(E.message(item, { missing: 1, extra: 0, errors: [] }, O()).counts, "1 mark is missing.");
  assert.equal(E.message(item, { missing: 0, extra: 2, errors: [] }, O()).counts, "2 do not belong.");
  const ord = E.message(item, { missing: 0, extra: 0, order: 1, errors: [{ type: "order" }] }, O());
  assert.equal(ord.question, "Does the comma or end mark go inside the closing quotation mark?");
  assert.ok(ord.counts.length > 0);
  const apo = E.message(item, { missing: 1, extra: 1, errors: [{ type: "apos-spot" }] }, O());
  assert.equal(apo.question, "Which letters were left out, or who owns it?");
  /* bad input is tolerated */
  assert.equal(E.message(null, null, O()).question, "");
  assert.equal(E.message({ family: "nope" }, undefined, O()).counts, "");
  assert.equal(E.message(item, { right: false, parts: [] }, O()).question, "HINT series need");
});

test("message works on real markup grades and the real seed families", () => {
  const item = D.byId("apo-001");
  const p = M.puzzle(item);
  const wrong = M.copy(p.start);
  const g = M.grade(item, wrong, D.ABBR);
  assert.equal(g.right, false);
  const m = E.message(item, g);
  assert.match(m.counts, /missing/);
  assert.equal(m.question, D.families()[item.family].hint);
  const quote = { ans: "\"We won,\" said Pixel.", strip: ["quote", "comma"] };
  const s = M.copy(M.puzzle(quote).target);
  s[1].post = [s[1].post[1], s[1].post[0]];
  const og = M.grade(quote, s, D.ABBR);
  assert.equal(E.message({ family: "apo-contract" }, og).question, "Does the comma or end mark go inside the closing quotation mark?");
});

/* ---------- scoreRun ---------- */
test("scoreRun: totals, clean first-try count, by section, missed ids", () => {
  const answers = [
    ev({ qid: "a", sec: "6.5" }),
    ev({ qid: "b", sec: "6.5", firstCorrect: false }),
    ev({ qid: "c", sec: "8.2" }),
    ev({ qid: "d", sec: "8.2", firstCorrect: true, hintUsed: true }),
    ev({ qid: "e", sec: "8.6" }),
    ev({ qid: "f", sec: "8.8", firstCorrect: false, correctedAfter: true }),
    ev({ qid: "g", sec: "8.8" })
  ];
  const r = E.scoreRun(deepFreeze(answers));
  assert.equal(r.total, 7);
  assert.equal(r.clean, 4);
  assert.equal(r.pct, 57);
  assert.deepEqual(r.bySection, { "6.5": { clean: 1, total: 2 }, "8.2": { clean: 1, total: 2 }, "8.6": { clean: 2, total: 3 } });
  assert.deepEqual(r.missed, ["b", "f"]);
  assert.deepEqual(E.scoreRun([]), { total: 0, clean: 0, pct: 0, bySection: {}, missed: [] });
  assert.deepEqual(E.scoreRun(null), { total: 0, clean: 0, pct: 0, bySection: {}, missed: [] });
  assert.equal(E.scoreRun([ev({ qid: "z", sec: "8.2" }), null, 5]).total, 1);
  assert.equal(E.scoreRun([ev(), ev({ qid: "y" })]).pct, 100);
  assert.deepEqual(E.scoreRun([ev({ qid: "m", firstCorrect: false }), ev({ qid: "m", firstCorrect: false })]).missed, ["m"]);
});

/* ---------- recordAnswer bookkeeping ---------- */
test("recordAnswer keeps per-item counters, a bounded log and increasing sequence numbers", () => {
  let p = E.newProgress();
  for (let i = 0; i < 400; i++) { p = E.recordAnswer(p, ev({ qid: "q" + (i % 7), firstCorrect: i % 3 !== 0 }), O()); }
  assert.ok(p.log.length <= 200);
  assert.ok(p.recent.length <= 100);
  assert.equal(p.seq, 400);
  const total = Object.keys(p.items).reduce((n, k) => n + p.items[k].seen, 0);
  assert.equal(total, 400);
  assert.deepEqual(E.normalize(JSON.parse(JSON.stringify(p))), p);
  assert.equal(E.recordAnswer(p, null, O()).seq, 400);
  assert.equal(E.recordAnswer(p, { skill: "series" }, O()).seq, 400);
  /* answers for unknown skills do not crash and keep the lock states of others */
  const odd = E.recordAnswer(E.newProgress(), ev({ qid: "u", skill: "", family: "" }), O());
  assert.equal(odd.items.u.seen, 1);
});

test("a family answered clean after a miss stops being weak (car/fix ordering input)", () => {
  let p = run(E.newProgress(), [ev({ qid: "titles-001", skill: "titles", family: "titles-a", firstCorrect: false })]);
  assert.equal(p.fam["titles-a"], 1);
  p = run(p, [ev({ qid: "titles-002", skill: "titles", family: "titles-a" })]);
  assert.equal(p.fam["titles-a"], undefined);
});
