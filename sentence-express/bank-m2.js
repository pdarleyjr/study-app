/* Sentence Express — Comma Junction (8.2, 8.3, 8.4). SEED BANK: replaced by the full content bank. */
(function (root) {
  "use strict";
  var W = { kind: "workbook", pages: [164, 165, 166, 167] };
  var X = { kind: "extension", note: "8.4 rule" };
  var BANK = {
    id: "m2", seed: true,
    families: {
      "series-need": { skill: "series", side: "need", hint: "How many things are in the list?", why: "Three or more items need commas, including before and." },
      "series-leave": { skill: "series", side: "leave", hint: "Count the items. Are there three or more?", why: "Two items joined by and need no comma." },
      "job-name": { skill: "series-job", side: null, hint: "What are the items doing in the sentence?", why: "Items that receive the action are direct objects." },
      "cmp-need": { skill: "compound", side: "need", hint: "Could the words after the conjunction stand alone?", why: "Two independent clauses need a comma before and, but or or." },
      "cmp-leave": { skill: "compound", side: "leave", hint: "Could the words after the conjunction stand alone?", why: "No new subject after and, so no comma." },
      "adr-need": { skill: "address-yesno", side: "need", hint: "Who is being spoken to?", why: "Commas set off the name of the person spoken to." }
    },
    items: [
      { id: "ser-001", skill: "series", family: "series-need", sec: "8.2", pool: "p", scout: true, type: "edit", prompt: "Add the commas.", ans: "Frogs, turtles, and ducks share the pond.", strip: ["comma"], ask: { label: "The series is made of", choices: ["nouns", "verbs", "adjectives"], answer: 0 }, source: W },
      { id: "ser-002", skill: "series", family: "series-leave", sec: "8.2", pool: "p", type: "edit", prompt: "Add commas only if needed.", ans: "Frogs and ducks share the pond.", strip: ["comma"], source: W },
      { id: "job-001", skill: "series-job", family: "job-name", sec: "8.2", pool: "p", scout: true, type: "pick", prompt: "Nova packed a map, a compass, and a snack. The series is made of:", choices: ["direct objects", "verbs", "adjectives", "adverbs"], answer: 0, source: W },
      { id: "cmp-001", skill: "compound", family: "cmp-need", sec: "8.3", pool: "p", scout: true, type: "edit", prompt: "Add a comma only if needed.", ans: "The library closed early, but we found a bench outside.", strip: ["comma"], source: W },
      { id: "cmp-002", skill: "compound", family: "cmp-leave", sec: "8.3", pool: "p", type: "edit", prompt: "Add a comma only if needed.", ans: "Juniper grabbed her kite and ran to the field.", strip: ["comma"], source: W },
      { id: "cmp-003", skill: "compound", family: "cmp-need", sec: "8.3", pool: "p", type: "combine", prompt: "Join the sentences.", a: "The tide came in.", b: "Our sand castle melted away.", conj: "and", ans: "The tide came in, and our sand castle melted away.", strip: ["comma"], source: W },
      { id: "cmp-004", skill: "compound", family: "cmp-need", sec: "8.3", pool: "p", type: "paragraph", prompt: "Fix the paragraph.", parts: [{ text: "We went to the beach." }, { id: "cmp-003" }], source: W },
      { id: "adr-001", skill: "address-yesno", family: "adr-need", sec: "8.4", pool: "p", scout: true, type: "edit", prompt: "Add the commas.", ans: "Juniper, did you feed the fish?", strip: ["comma"], source: X }
    ]
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = BANK; } else { (root.SX_BANKS = root.SX_BANKS || []).push(BANK); }
})(typeof window !== "undefined" ? window : this);
