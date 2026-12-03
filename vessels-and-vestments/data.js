(function () {
  "use strict";

  const categories = [
    { id: "vessels", name: "Sacred vessels" },
    { id: "linens", name: "Liturgical linens" },
    { id: "vestments", name: "Priest's vestments" },
  ];

  const rows = [
    ["Ciborium", "Covered container that holds the consecrated hosts in the tabernacle.", "vessels", "A cup-shaped container with a lid.", "Inside the tabernacle, the consecrated hosts are kept in the ____."],
    ["Paten", "Plate that holds the hosts.", "vessels", "A round, shallow plate.", "The hosts rest on the ____."],
    ["Chalice", "Cup containing the wine.", "vessels", "An open cup with a stem and a wide base.", "The wine in the open cup is in the ____."],
    ["Cruets", "Small pitchers that hold the water and wine.", "vessels", "A pair of small pitchers with handles and spouts.", "The water and wine can be poured from the ____."],
    ["Purificator", "White cloth used to dry the priest's fingers, the chalice, and the paten.", "linens", "A soft, white cloth that can be folded into a narrow rectangle.", "The white cloth used to dry the paten is the ____."],
    ["Corporal", "Square, white cloth unfolded and spread under the chalice, paten, and ciborium.", "linens", "A flat, white square of cloth spread open.", "Before setting down the chalice, paten, and ciborium, the priest spreads out the ____."],
    ["Pall", "Small, hard, linen square sometimes used to cover the chalice to protect the wine.", "linens", "A small, stiff square that fits across the top of a cup.", "A stiff square placed across the top of the chalice is the ____."],
    ["Alb", "Priest's long, white robe.", "vestments", "A long, white robe with sleeves.", "The long white robe beneath the chasuble is the ____."],
    ["Chasuble", "Garment worn over the alb; its color changes with the seasons.", "vestments", "A loose outer garment draped over the shoulders.", "The garment worn over the alb that changes color with the seasons is the ____."],
    ["Stole", "Long, narrow scarf worn around the neck.", "vestments", "A narrow strip of fabric with two ends that hang down.", "The long narrow garment hanging from the priest's neck is the ____."],
  ];
  const items = rows.map(([name, definition, category, appearance]) => ({
    id: name.toLowerCase(), name, definition, category, appearance,
  }));

  const worksheet = ["stole", "alb", "chasuble", "chalice", "ciborium", "pall", "purificator", "cruets", "paten", "corporal"];
  const confused = [
    ["chalice", "ciborium"],
    ["paten", "pall"],
    ["corporal", "purificator"],
    ["alb", "stole", "chasuble"],
  ];

  const itemById = Object.fromEntries(items.map(item => [item.id, item]));
  const categoryNames = categories.map(category => category.name);
  const spellingFocus = new Set(["ciborium", "purificator", "chasuble", "corporal", "chalice"]);
  const contextById = Object.fromEntries(rows.map(([name, , , , context]) => [name.toLowerCase(), context]));
  const kinds = ["choice", "definition", "picture", "fill-in", "true-false", "match", "spelling", "sort"];
  const bank = items.flatMap(item => kinds.map(kind => ({
    id: item.id + "-" + kind, itemId: item.id, kind,
  })));
  const descriptorById = Object.fromEntries(bank.map(entry => [entry.id, entry]));

  function shuffle(values) {
    const result = values.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function describe(item) {
    return item.name + " — " + item.definition;
  }

  function related(item) {
    const group = confused.find(ids => ids.includes(item.id)) || [];
    const close = group.filter(id => id !== item.id).map(id => itemById[id]);
    const others = items.filter(other => other !== item && !close.includes(other));
    const peers = others.filter(other => other.category === item.category);
    const rest = others.filter(other => other.category !== item.category);
    return [...close, ...shuffle(peers), ...shuffle(rest)].slice(0, 3);
  }

  function multipleChoice(question, prompt, correct, distractors) {
    const choices = shuffle([correct, ...distractors]);
    return { ...question, type: "mc", prompt, choices, answer: choices.indexOf(correct) };
  }

  function shortAnswer(question, prompt, item) {
    return {
      ...question, type: "short", prompt, answerText: item.name,
      check: input => typeof input === "string" && input.trim().toLowerCase() === item.id,
    };
  }

  function matching(question, group, mode, art) {
    const pictures = mode !== "matching-words";
    const names = mode === "matching-picture-names";
    const pairs = shuffle(group).map(item => {
      const html = pictures && art?.(item.id, { answerHidden: true });
      // A browser still updating from the previous offline cache can render the clue as text.
      const left = html ? { html, text: item.appearance, toString() { return this.text; } } : pictures ? item.appearance : item.name;
      return [left, names ? item.name : item.definition];
    });
    const subject = pictures ? (art ? "picture or visual clue" : "visual clue") : "word";
    return {
      ...question, type: "match", pairs,
      prompt: "Match each " + subject + " to its " + (names ? "name." : "definition."),
      explain: group.map(describe).join("<br>"),
    };
  }

  function render(entry, art) {
    const item = itemById[entry.itemId];
    const question = { ...entry, explain: describe(item) };
    switch (entry.kind) {
      case "choice":
        return multipleChoice(question, "Which term matches this definition? " + item.definition,
          item.name, related(item).map(other => other.name));
      case "definition":
        return multipleChoice(question, "What is the definition of " + item.name + "?",
          item.definition, related(item).map(other => other.definition));
      case "picture": {
        const visualHtml = art?.(item.id, { answerHidden: true });
        return multipleChoice({ ...question, visualHtml },
          visualHtml ? "What is shown in this picture?" : "Which item looks like this? " + item.appearance,
          item.name, related(item).map(other => other.name));
      }
      case "fill-in":
        return shortAnswer(question, contextById[item.id], item);
      case "true-false": {
        const answer = Math.random() < 0.5;
        const clue = answer ? item : related(item)[0];
        return { ...question, type: "tf", answer, prompt: "Does “" + item.name + "” match this definition? " + clue.definition };
      }
      case "match":
        return matching(question, [item, ...related(item).slice(0, 2)], "matching-words");
      case "spelling":
        return shortAnswer(question, "Spell the term for this definition. " + item.definition, item);
      case "sort": {
        const category = categories.find(group => group.id === item.category);
        return multipleChoice({ ...question, explain: describe(item) + " Category — " + category.name + "." },
          "Which category does " + item.name + " belong to?", category.name,
          categoryNames.filter(name => name !== category.name));
      }
    }
  }

  function buildTest(count, art) {
    if (![10, 20, 30].includes(count)) return [];
    const order = shuffle(items);
    const formats = shuffle(kinds);
    const questions = [];
    // Each round covers every term. Rotating the formats gives each term a new
    // kind of question every round and guarantees every format in a short test.
    for (let round = 0; round < count / items.length; round++) {
      order.forEach((item, index) => {
        const kind = formats[(index + round) % formats.length];
        questions.push(render(descriptorById[item.id + "-" + kind], art));
      });
    }
    return shuffle(questions);
  }

  function buildPractice(mode, art) {
    switch (mode) {
      case "choice":
      case "sort":
        return shuffle(items).map(item => render(descriptorById[item.id + "-" + mode], art));
      case "spelling": {
        const ordered = shuffle(items).sort((a, b) =>
          Number(spellingFocus.has(b.id)) - Number(spellingFocus.has(a.id)));
        return ordered.map(item => {
          const question = render(descriptorById[item.id + "-spelling"], art);
          const visualHtml = art?.(item.id, { answerHidden: true });
          if (visualHtml) {
            question.visualHtml = visualHtml;
            question.prompt = "Spell the name of this item.";
          }
          if (spellingFocus.has(item.id)) {
            question.hint = "Starts with " + item.name[0] + " · " + item.name.length + " letters.";
          }
          return question;
        });
      }
      case "confused":
        return shuffle(confused).map(ids => matching({ id: "confused-" + ids[0] },
          ids.map(id => itemById[id]), "matching-picture-names", art));
      case "matching-words":
      case "matching-picture-names":
      case "matching-picture-definitions": {
        const order = shuffle(items);
        return [order.slice(0, 3), order.slice(3, 6), order.slice(6)].map((group, index) =>
          matching({ id: mode + "-" + (index + 1) }, group, mode, art));
      }
      default:
        return [];
    }
  }

  function buildPictureTest(drawTarget) {
    return shuffle(items).map(item => multipleChoice({
      id: "class-picture-" + item.id,
      itemId: item.id,
      visualHtml: drawTarget(item),
      explain: item.name + " · " + item.appearance,
    }, "Which item is marked in the picture?", item.name, related(item).map(other => other.name)));
  }

  const data = { items, categories, worksheet, confused, bank, buildTest, buildPractice, buildPictureTest };
  if (typeof module !== "undefined" && module.exports) module.exports = data;
  else window.VesselsData = data;
})();
