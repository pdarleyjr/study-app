(function () {
  "use strict";

  const hourWords = [
    "una", "dos", "tres", "cuatro", "cinco", "seis",
    "siete", "ocho", "nueve", "diez", "once", "doce"
  ];
  const hours = hourWords.map((_, index) => index + 1);
  const tails = [
    "en punto", "y cinco", "y diez", "y cuarto", "y veinte", "y veinticinco",
    "y media", "menos veinticinco", "menos veinte", "menos cuarto", "menos diez", "menos cinco"
  ];
  const minutes = Object.freeze(tails.map((_, index) => index * 5));

  function nextHour(hour) {
    return hour % 12 + 1;
  }

  function parts(hour, minute) {
    const spokenHour = minute > 30 ? nextHour(hour) : hour;
    const stem = spokenHour === 1 ? "Es la una" : "Son las " + hourWords[spokenHour - 1];
    return { stem, tail: tails[minute / 5], spokenHour };
  }

  function phrase(hour, minute) {
    const { stem, tail } = parts(hour, minute);
    return stem + " " + tail;
  }

  function digital(hour, minute) {
    return hour + ":" + String(minute).padStart(2, "0");
  }

  function explain(hour, minute) {
    const { tail, spokenHour } = parts(hour, minute);
    if (minute > 30) {
      return "Say the next hour (" + digital(spokenHour, 0) + "), then " + tail +
        " for " + (60 - minute) + " minutes before it.";
    }
    if (minute === 0) {
      return "Use en punto for exactly " + digital(hour, 0) +
        (hour === 1 ? ". Start with Es la una for one o’clock." : ".");
    }
    return "Say the hour, then " + tail + " for " + minute + " minutes past it.";
  }

  function shuffle(values, rng) {
    const result = values.slice();
    for (let index = result.length - 1; index > 0; index--) {
      const other = Math.floor(rng() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  function readChoices(hour, minute, marks, rng) {
    const otherHours = shuffle(hours.filter((value) => value !== hour), rng);
    const otherMarks = marks.filter((mark) => mark !== minute);
    const firstWrong = phrase(otherHours[0], minute);
    const secondWrong = otherMarks.length
      ? phrase(hour, shuffle(otherMarks, rng)[0])
      : phrase(otherHours[1], minute);
    return shuffle([phrase(hour, minute), firstWrong, secondWrong], rng);
  }

  function partsChoices(minute, rng) {
    // Contrast the same number of minutes before and after the hour when possible.
    const opposite = 60 - minute;
    const alternatives = shuffle(minutes.filter((mark) => mark !== minute && mark !== opposite), rng);
    const wrong = opposite < 60 && opposite !== minute
      ? [opposite, alternatives[0]]
      : alternatives.slice(0, 2);
    return shuffle([minute, ...wrong].map((mark) => tails[mark / 5]), rng);
  }

  function rounds(mode, level, rng = Math.random) {
    const marks = mode === "challenge" ? minutes : {
      hours: [0], landmarks: [0, 15, 30, 45], all: minutes
    }[level];
    let questions;
    if (mode === "challenge") {
      // Reserve both readings of one o’clock, including the wrap from twelve.
      const remainingHours = shuffle(hours.slice(1, -1), rng);
      const remainingTypes = shuffle([
        "read", "read", "set", "set", "set", "set", "parts", "parts", "parts", "parts"
      ], rng);
      const remainingQuestions = minutes.filter((minute) => minute !== 0 && minute !== 45)
        .map((minute, index) => ({
          type: remainingTypes[index], hour: remainingHours[index], minute
        }));
      questions = shuffle([
        { type: "read", hour: 1, minute: 0 },
        { type: "read", hour: 12, minute: 45 },
        ...remainingQuestions
      ], rng);
    } else {
      const shuffledMarks = shuffle(marks, rng);
      questions = shuffle(hours, rng).slice(0, 8).map((hour, index) => ({
        type: mode, hour, minute: shuffledMarks[index % shuffledMarks.length]
      }));
    }

    return questions.map(({ type, hour, minute }) => {
      const question = { id: type + "-" + hour + "-" + minute, type, hour, minute };
      if (type === "read") question.choices = readChoices(hour, minute, marks, rng);
      if (type === "parts") question.choices = partsChoices(minute, rng);
      return question;
    });
  }

  const api = { phrase, digital, explain, rounds, parts, minutes };
  if (typeof module === "object" && module.exports) module.exports = api;
  else if (typeof window !== "undefined") window.HoursData = api;
})();
