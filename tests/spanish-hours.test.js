"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const hours = require("../second-grade/spanish-hours/data.js");

const expectedTails = {
  0: "en punto",
  5: "y cinco",
  10: "y diez",
  15: "y cuarto",
  20: "y veinte",
  25: "y veinticinco",
  30: "y media",
  35: "menos veinticinco",
  40: "menos veinte",
  45: "menos cuarto",
  50: "menos diez",
  55: "menos cinco"
};
const marks = Object.keys(expectedTails).map(Number);
const stems = [
  "Es la una", "Son las dos", "Son las tres", "Son las cuatro",
  "Son las cinco", "Son las seis", "Son las siete", "Son las ocho",
  "Son las nueve", "Son las diez", "Son las once", "Son las doce"
];
const allPhrases = new Set(
  stems.flatMap((stem) => Object.values(expectedTails).map((tail) => stem + " " + tail))
);

function seededRng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

test("exports the same API in a browser and CommonJS", () => {
  const window = {};
  const source = fs.readFileSync(require.resolve("../second-grade/spanish-hours/data.js"), "utf8");
  vm.runInNewContext(source, { window });
  assert.deepEqual(Object.keys(window.HoursData).sort(), Object.keys(hours).sort());
  assert.equal(window.HoursData.phrase(12, 55), "Es la una menos cinco");
});

test("all 144 clock faces have the exact spelling, agreement, and minute grammar", () => {
  assert.deepEqual(hours.minutes, marks);
  for (let hour = 1; hour <= 12; hour++) {
    for (const minute of marks) {
      const spokenHour = minute <= 30 ? hour : hour === 12 ? 1 : hour + 1;
      const tail = expectedTails[minute];
      const stem = stems[spokenHour - 1];
      const display = hour + ":" + (minute < 10 ? "0" : "") + minute;
      assert.deepEqual(hours.parts(hour, minute), { stem, tail, spokenHour }, display);
      assert.equal(hours.phrase(hour, minute), stem + " " + tail, display);
      assert.equal(hours.digital(hour, minute), display);
      const tip = hours.explain(hour, minute);
      assert.ok(tip.includes(tail), display);
      if (minute > 30) {
        assert.match(tip, /next hour/i, display);
        assert.ok(tip.includes("(" + spokenHour + ":00)"), display);
      }
    }
  }
});

function checkQuestions(questions, allowedMarks) {
  assert.equal(new Set(questions.map(({ id }) => id)).size, questions.length);
  for (const { id, type, hour, minute, choices } of questions) {
    assert.equal(typeof id, "string");
    assert.ok(Number.isInteger(hour) && hour >= 1 && hour <= 12);
    assert.ok(allowedMarks.includes(minute));
    if (type === "set") {
      assert.equal(choices, undefined);
      continue;
    }

    assert.ok(type === "read" || type === "parts");
    assert.equal(choices.length, 3);
    assert.equal(new Set(choices).size, 3);
    if (type === "read") {
      assert.ok(choices.includes(hours.phrase(hour, minute)));
      assert.ok(choices.every((choice) => allPhrases.has(choice)));
    } else {
      assert.ok(choices.includes(expectedTails[minute]));
      assert.ok(choices.every((choice) => Object.values(expectedTails).includes(choice)));
    }
  }
}

test("read and set return eight questions at each level", () => {
  const levels = { hours: [0], landmarks: [0, 15, 30, 45], all: marks };
  for (const [level, allowedMarks] of Object.entries(levels)) {
    for (const mode of ["read", "set"]) {
      for (let seed = 1; seed <= 40; seed++) {
        const questions = hours.rounds(mode, level, seededRng(seed));
        assert.equal(questions.length, 8);
        assert.ok(questions.every(({ type }) => type === mode));
        assert.equal(new Set(questions.map(({ minute }) => minute)).size, Math.min(8, allowedMarks.length));
        checkQuestions(questions, allowedMarks);
      }
    }
  }
});

test("challenge covers every minute, all question types, and the next-hour boundary on every run", () => {
  const randomSources = [() => 0, () => 0.999999, ...Array.from({ length: 40 }, (_, i) => seededRng(i))];
  for (const rng of randomSources) {
    for (const level of ["hours", "landmarks", "all"]) {
      const questions = hours.rounds("challenge", level, rng);
      assert.equal(questions.length, 12);
      assert.deepEqual(questions.map(({ minute }) => minute).sort((a, b) => a - b), marks);
      assert.deepEqual(new Set(questions.map(({ type }) => type)), new Set(["read", "set", "parts"]));
      assert.ok(questions.some(({ hour, minute }) => hour === 1 && minute <= 30));
      assert.ok(questions.some(({ hour, minute }) => hour === 12 && minute > 30));
      checkQuestions(questions, marks);
    }
  }
});

test("injected randomness is repeatable and varies challenge questions", () => {
  const challenge = (seed) => hours.rounds("challenge", "all", seededRng(seed));
  assert.deepEqual(challenge(1), challenge(1));
  assert.notDeepEqual(challenge(1), challenge(2));
});
