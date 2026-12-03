const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");
const data = require("../vessels-and-vestments/data.js");

const { items, categories, worksheet, confused, bank, buildTest, buildPractice, buildPictureTest } = data;
const itemById = new Map(items.map(item => [item.id, item]));

test("preserves the page 39 definitions, categories, and worksheet order", () => {
  assert.deepEqual(items.map(item => [item.name, item.definition]), [
    ["Ciborium", "Covered container that holds the consecrated hosts in the tabernacle."],
    ["Paten", "Plate that holds the hosts."],
    ["Chalice", "Cup containing the wine."],
    ["Cruets", "Small pitchers that hold the water and wine."],
    ["Purificator", "White cloth used to dry the priest's fingers, the chalice, and the paten."],
    ["Corporal", "Square, white cloth unfolded and spread under the chalice, paten, and ciborium."],
    ["Pall", "Small, hard, linen square sometimes used to cover the chalice to protect the wine."],
    ["Alb", "Priest's long, white robe."],
    ["Chasuble", "Garment worn over the alb; its color changes with the seasons."],
    ["Stole", "Long, narrow scarf worn around the neck."],
  ]);
  assert.deepEqual(categories.map(category => category.name), [
    "Sacred vessels", "Liturgical linens", "Priest's vestments",
  ]);
  assert.deepEqual(items.map(item => item.category), [
    ...Array(4).fill(categories[0].id),
    ...Array(3).fill(categories[1].id),
    ...Array(3).fill(categories[2].id),
  ]);
  assert.ok(items.every(item => item.id === item.name.toLowerCase() && item.appearance.length > 0));
  assert.deepEqual(worksheet, ["stole", "alb", "chasuble", "chalice", "ciborium", "pall", "purificator", "cruets", "paten", "corporal"]);
  assert.deepEqual(confused, [
    ["chalice", "ciborium"], ["paten", "pall"], ["corporal", "purificator"], ["alb", "stole", "chasuble"],
  ]);
});

test("exposes the same content through the browser global", () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(require.resolve("../vessels-and-vestments/data.js"), "utf8"), context);
  assert.equal(JSON.stringify(context.window.VesselsData.items), JSON.stringify(items));
  assert.equal(context.window.VesselsData.buildTest(10).length, 10);
});

test("bank IDs are unique and generated tests balance terms and formats", () => {
  const descriptors = new Map(bank.map(entry => [entry.id, entry]));
  const kinds = new Set(bank.map(entry => entry.kind));
  assert.ok(bank.length >= 60);
  assert.equal(descriptors.size, bank.length);
  assert.equal(new Set(bank.map(entry => entry.itemId + "/" + entry.kind)).size, bank.length);

  for (const size of [10, 20, 30]) {
    for (let trial = 0; trial < 10; trial++) {
      const questions = buildTest(size);
      assert.equal(questions.length, size);
      assert.equal(new Set(questions.map(question => question.id)).size, size);
      assert.deepEqual(new Set(questions.map(question => question.kind)), kinds);
      assert.deepEqual(new Set(questions.map(question => question.type)), new Set(["mc", "short", "tf", "match"]));
      for (const item of items) {
        assert.equal(questions.filter(question => question.itemId === item.id).length, size / items.length);
      }
      for (const question of questions) {
        assert.deepEqual(descriptors.get(question.id), {
          id: question.id, itemId: question.itemId, kind: question.kind,
        });
        assert.ok(question.prompt && question.explain);
        const item = itemById.get(question.itemId);
        if (question.type === "short") assert.ok(question.check(item.name));
        if (question.type === "tf") assert.equal(question.prompt.endsWith(item.definition), question.answer);
        if (question.type === "match") assert.ok(question.pairs.some(([left]) => left === item.name));
      }
    }
  }
});

test("choice and sort practice use distinct options and score the correct slot", () => {
  const seenSlots = new Set();
  for (let trial = 0; trial < 10; trial++) {
    const questions = buildPractice("choice");
    assert.equal(questions.length, items.length);
    for (const question of questions) {
      const item = itemById.get(question.itemId);
      const group = confused.find(ids => ids.includes(item.id)) || [];
      assert.equal(question.type, "mc");
      assert.equal(question.choices.length, 4);
      assert.equal(new Set(question.choices).size, 4);
      assert.equal(question.choices[question.answer], item.name);
      assert.ok(question.choices.every(name => items.some(candidate => candidate.name === name)));
      assert.ok(group.every(id => question.choices.includes(itemById.get(id).name)));
      seenSlots.add(question.answer);
    }
  }
  assert.ok(seenSlots.size > 1);

  const sorting = buildPractice("sort");
  assert.equal(sorting.length, items.length);
  for (const question of sorting) {
    const correct = categories.find(category => category.id === itemById.get(question.itemId).category);
    assert.deepEqual(new Set(question.choices), new Set(categories.map(category => category.name)));
    assert.equal(question.choices[question.answer], correct.name);
  }
});

test("spelling practice accepts case and surrounding whitespace while checking every letter", () => {
  const questions = buildPractice("spelling", () => "<svg></svg>");
  assert.equal(questions.length, items.length);
  assert.deepEqual(new Set(questions.slice(0, 5).map(question => question.itemId)),
    new Set(["ciborium", "purificator", "chasuble", "corporal", "chalice"]));
  assert.ok(questions.slice(0, 5).every(question => question.hint));
  assert.ok(questions.every(question => question.visualHtml === "<svg></svg>"));
  for (const question of questions) {
    const item = itemById.get(question.itemId);
    assert.equal(question.type, "short");
    assert.equal(question.answerText, item.name);
    assert.ok(question.check("  " + item.name.toUpperCase() + " "));
    assert.equal(question.check(item.name.slice(0, -1)), false);
    assert.equal(question.check(item.name + "."), false);
    assert.equal(question.check(""), false);
  }
});

test("matching rounds cover all terms with simultaneous pairs, including the confusion groups", () => {
  const art = (id, options) => {
    assert.ok(itemById.has(id));
    assert.deepEqual(options, { answerHidden: true });
    return "<svg></svg>";
  };
  const withArt = buildTest(10, art).filter(question => question.kind === "picture");
  assert.ok(withArt.length > 0 && withArt.every(question => question.visualHtml === "<svg></svg>"));

  for (const mode of ["matching-words", "matching-picture-names", "matching-picture-definitions"]) {
    const questions = buildPractice(mode, art);
    const seen = [];
    for (const question of questions) {
      assert.equal(question.type, "match");
      assert.ok(question.pairs.length >= 3);
      for (const [left, right] of question.pairs) {
        const item = items.find(candidate => right === (
          mode === "matching-picture-names" ? candidate.name : candidate.definition
        ));
        assert.ok(item);
        if (mode === "matching-words") assert.equal(left, item.name);
        else {
          assert.equal(left.html, "<svg></svg>");
          assert.equal(left.text, item.appearance);
          assert.equal(String(left), item.appearance);
        }
        seen.push(item.id);
      }
    }
    assert.deepEqual(seen.sort(), items.map(item => item.id).sort());
  }

  const fallback = buildPractice("matching-picture-names");
  for (const [left, right] of fallback.flatMap(question => question.pairs)) {
    assert.equal(left, items.find(item => item.name === right).appearance);
  }

  const confusionRounds = buildPractice("confused", art);
  assert.equal(confusionRounds.length, confused.length);
  for (const group of confused) {
    const expected = group.map(id => itemById.get(id).name).sort();
    assert.ok(confusionRounds.some(question =>
      question.pairs.every(([left]) => left.html === "<svg></svg>") &&
      question.pairs.map(([, name]) => name).sort().join() === expected.join()
    ));
  }
});

test("class picture test covers every term by sight with one correct name per item", () => {
  const names = new Map(items.map(item => [item.id, item.name]));
  const orders = new Set();
  for (let attempt = 0; attempt < 20; attempt++) {
    const questions = buildPictureTest(item => "<svg data-item='" + item.id + "'></svg>");
    assert.equal(questions.length, 10);
    assert.deepEqual(new Set(questions.map(question => question.itemId)), new Set(names.keys()));
    orders.add(questions.map(question => question.itemId).join(","));
    for (const question of questions) {
      const correct = names.get(question.itemId);
      assert.equal(question.type, "mc");
      assert.equal(question.prompt, "Which item is marked in the picture?");
      assert.match(question.visualHtml, new RegExp("data-item='" + question.itemId + "'"));
      assert.equal(question.choices[question.answer], correct);
      assert.equal(new Set(question.choices).size, 4);
      assert.ok(question.explain.startsWith(correct));
    }
  }
  assert.ok(orders.size > 1, "each attempt can use a different picture order");
});
