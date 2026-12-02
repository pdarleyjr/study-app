/* Sentence Express: markup grader and content banks. Run: node --test tests/*.test.js
   Coverage minimums apply once no bank is marked seed. */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

const M = require("../sentence-express/markup.js");
const D = require("../sentence-express/data.js");

const banks = ["m1", "m2", "m3", "m4"].map((m) => require("../sentence-express/bank-" + m + ".js"));
const seeded = banks.some((b) => b.seed);
const items = D.items();

function solved(item) { return M.copy(M.puzzle(item).target); }

test("markup: puzzle strips only the listed marks and the answer grades right", () => {
  const item = { ans: "\"We fixed the robot,\" said Pixel.", strip: ["quote", "comma", "end"] };
  const p = M.puzzle(item);
  assert.equal(M.cleanText(p.start), "We fixed the robot said Pixel");
  assert.equal(M.grade(item, solved(item), D.ABBR).right, true);
  assert.equal(M.grade(item, p.start, D.ABBR).right, false);
});

test("markup: comma outside the closing quote is an order error, not a right answer", () => {
  const item = { ans: "\"We won,\" said Pixel.", strip: ["quote", "comma"] };
  const s = solved(item);
  s[1].post = [s[1].post[1], s[1].post[0]];
  const g = M.grade(item, s, D.ABBR);
  assert.equal(g.right, false);
  assert.deepEqual(g.errors.map((e) => e.type), ["order"]);
});

test("markup: apostrophe in the wrong spot, wrong end mark and extra comma are named", () => {
  const apo = { ans: "It isn't raining.", strip: ["apos"] };
  const s = solved(apo);
  s[1].apos = [2];
  assert.deepEqual(M.grade(apo, s, D.ABBR).errors.map((e) => e.type), ["apos-spot"]);
  const end = { ans: "Did you swim?", strip: ["end"] };
  const e = solved(end);
  e[2].post = [{ m: ".", lock: false }];
  assert.deepEqual(M.grade(end, e, D.ABBR).errors.map((x) => x.type), ["end-wrong"]);
  const leave = { ans: "Pixel ran and jumped.", strip: ["comma"] };
  assert.equal(M.puzzle(leave).needsNothing, true);
  const l = solved(leave);
  l[1].post = [{ m: ",", lock: false }];
  assert.deepEqual(M.grade(leave, l, D.ABBR).errors.map((x) => x.type), ["comma-extra"]);
});

test("markup: abbreviations accept listed variants only", () => {
  const item = { ans: "We start in {September>Sept.} this year.", strip: ["abbr"] };
  const s = solved(item);
  s[3].form.value = "Sep.";
  assert.equal(M.grade(item, s, D.ABBR).right, true);
  s[3].form.value = "sept.";
  assert.equal(M.grade(item, s, D.ABBR).right, false);
  s[3].form.value = null;
  assert.equal(M.grade(item, s, D.ABBR).right, false);
});

test("markup: underlined titles, capitals and the worked-example ladder", () => {
  const item = { ans: "I read _The Tide Pool_ twice.", strip: ["underline", "caps"] };
  const n = M.decisions(item).length;
  assert.ok(n >= 3);
  assert.equal(M.grade(item, M.stateAfter(item, n), D.ABBR).right, true);
  assert.equal(M.grade(item, M.stateAfter(item, 0), D.ABBR).right, false);
  assert.equal(M.cleanHtml(solved(item)).includes("<u>The Tide Pool</u>"), true);
});

test("markup: every ladder ends at the answer, for every edit item", () => {
  items.filter((i) => i.type === "edit" || i.type === "combine").forEach((it) => {
    const n = M.decisions(it).length;
    assert.equal(M.grade(it, M.stateAfter(it, n), D.ABBR).right, true, it.id + " full ladder is not the answer");
    if (n) { assert.equal(M.grade(it, M.stateAfter(it, 0), D.ABBR).right, false, it.id + " blank puzzle already right"); }
  });
});

test("banks: every item is valid, ids are unique, sentences are not repeated", () => {
  const problems = items.flatMap((it) => D.validate(it));
  assert.deepEqual(problems, []);
  assert.equal(new Set(items.map((i) => i.id)).size, items.length, "duplicate ids");
  const seen = new Map();
  items.filter((i) => i.ans).forEach((i) => {
    const k = i.ans.toLowerCase().replace(/[^a-z0-9 ]/g, "");
    assert.ok(!seen.has(k) || seen.get(k) === i.type + "x", i.id + " repeats the sentence of " + seen.get(k));
    seen.set(k, i.id);
  });
});

test("banks: families are used and name real skills", () => {
  const fam = D.families();
  const used = new Set(items.map((i) => i.family));
  Object.keys(fam).forEach((k) => {
    assert.ok(D.skill(fam[k].skill), k + " has unknown skill");
    assert.ok(fam[k].hint && fam[k].why, k + " needs hint and why");
    assert.ok(used.has(k), k + " is never used");
  });
});

test("banks: practice sentences are original (no textbook subjects or names)", () => {
  const banned = /\b(jupiter|saturn|planets?|comets?|asteroids?|telescopes?|constellations?|meteors?|orion|galileo|hooke|europa|ganymede|callisto|laura|ingalls|wilder|pioneers?|prairie|wagons?|pancakes?|sleet|farmers?|yellowstone|geysers?|snakes?|planetarium|copernicus|darkroom|photographers?|snowflakes?|adler|ansel|lion king|ranger rick|sound of music|animals in danger|why i like cats|peachtree|rosenberg|cookson|briggs)\b/i;
  const blob = items.map((i) => JSON.stringify(i));
  blob.forEach((s, n) => assert.doesNotMatch(s, banned, items[n].id + " uses a textbook subject"));
});

test("banks: coverage minimums", { skip: seeded ? "seed banks present" : false }, () => {
  Object.keys(D.MIN_P).forEach((s) => assert.ok(D.bySkill(s, "p").length >= D.MIN_P[s], s + " has " + D.bySkill(s, "p").length + " practice items, needs " + D.MIN_P[s]));
  D.EXAM.forms.forEach((form) => {
    Object.keys(D.EXAM.counts).forEach((s) => {
      const n = items.filter((i) => i.pool === "t" && i.form === form && i.skill === s).length;
      assert.equal(n, D.EXAM.counts[s], "form " + form + " " + s + " needs " + D.EXAM.counts[s] + " test items, has " + n);
    });
    const f = items.filter((i) => i.pool === "t" && i.form === form);
    assert.equal(f.length, D.EXAM.total, "form " + form + " total");
    const fam = D.families();
    assert.ok(f.some((i) => i.skill === "compound" && fam[i.family].side === "leave"), form + " needs a compound item that needs no comma");
    assert.ok(f.some((i) => i.skill === "compound" && i.type === "combine"), form + " needs a combine item");
    assert.ok(f.some((i) => i.skill === "address-yesno" && i.tag === "mid"), form + " needs a name in the middle");
    assert.ok(f.some((i) => i.skill === "quotes" && i.tag === "split"), form + " needs a split quotation");
    assert.ok(f.filter((i) => i.skill === "series" && i.ask).length >= 2, form + " needs two series items that ask the job");
  });
  D.SKILLS.filter((s) => s.id !== "series-job").forEach((s) => assert.ok(D.bySkill(s.id, "m").length >= 1, s.id + " needs a morning item"));
  D.SCOUT_SKILLS.forEach((s) => {
    const scout = D.bySkill(s, "p").filter((i) => i.scout);
    assert.ok(scout.length >= 1, s + " needs a scout item");
    scout.filter((i) => i.type === "edit").forEach((i) => assert.ok(M.decisions(i).length <= 1, i.id + " scout item must be one decision"));
  });
  ["series", "compound", "address-yesno", "apostrophe"].forEach((s) => {
    const fam = D.families();
    const p = D.bySkill(s, "p");
    assert.ok(p.some((i) => fam[i.family].side === "leave") && p.some((i) => fam[i.family].side === "need"), s + " needs both need and leave items");
  });
  assert.ok(items.some((i) => i.type === "paragraph"), "one paragraph rewrite is required");
});
