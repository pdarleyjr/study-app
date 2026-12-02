/* Sentence Express — Clause Yard (6.5). SEED BANK: replaced by the full content bank. */
(function (root) {
  "use strict";
  var W = { kind: "workbook", pages: [128, 129] };
  var BANK = {
    id: "m1", seed: true,
    families: {
      "sc-define": { skill: "sc-terms", side: null, hint: "Which kind of clause can stand alone?", why: "An independent clause can stand alone. A dependent clause cannot." },
      "sc-nine": { skill: "sc-terms", side: null, hint: "Use the first letter. And, but, or are not on this list.", why: "These nine words can introduce a dependent clause." },
      "sc-hitch": { skill: "sc-find", side: null, hint: "Which word starts the part that cannot stand alone?", why: "The subordinate conjunction begins the dependent clause." },
      "sc-paint": { skill: "sc-clauses", side: null, hint: "Which part makes sense all by itself?", why: "The dependent clause begins with the subordinate conjunction." },
      "sc-finish": { skill: "sc-build", side: null, hint: "Which choice can stand alone as a sentence?", why: "You need a complete thought: an independent clause." },
      "sc-bonus": { skill: "sc-build", side: "need", hint: "Does the dependent clause come first?", why: "A comma follows a dependent clause that comes first." }
    },
    items: [
      { id: "sct-001", skill: "sc-terms", family: "sc-define", sec: "6.5", pool: "p", type: "pick", prompt: "Finish the definition.", template: "A subordinate conjunction connects a [0] clause to an [1] clause.", drops: [{ choices: ["dependent", "plural", "question"], answer: 0 }, { choices: ["independent", "describing", "exclamatory"], answer: 0 }], source: W },
      { id: "sct-002", skill: "sc-terms", family: "sc-nine", sec: "6.5", pool: "p", type: "tiles", prompt: "Build the hitch list: tap a word for each first letter.", slots: [{ first: "a", answer: "after" }, { first: "a", answer: "as" }, { first: "b", answer: "before" }], bank: ["after", "as", "before", "and", "but"], anyOrderWithinFirst: true, source: W },
      { id: "scf-001", skill: "sc-find", family: "sc-hitch", sec: "6.5", pool: "p", scout: true, type: "tap", prompt: "Tap the subordinate conjunction.", ans: "Nova hummed while she painted the fence.", targets: [2], source: W },
      { id: "scc-001", skill: "sc-clauses", family: "sc-paint", sec: "6.5", pool: "p", scout: true, type: "paint", prompt: "Paint the engine and the trailer.", ans: "The puppy barked until the mail truck left.", engine: [0, 2], trailer: [3, 7], hitch: 3, source: W },
      { id: "scb-001", skill: "sc-build", family: "sc-finish", sec: "6.5", pool: "p", type: "pick", prompt: "Finish the sentence: When the timer beeps, ___", choices: ["the muffins are ready.", "after the muffins cool.", "the warm muffins."], answer: 0, source: W },
      { id: "scb-002", skill: "sc-build", family: "sc-bonus", sec: "6.5", pool: "p", type: "edit", prompt: "Bonus pattern: add the comma if one is needed.", ans: "Before the team bus arrived, Nova packed her cleats.", strip: ["comma"], source: W }
    ]
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = BANK; } else { (root.SX_BANKS = root.SX_BANKS || []).push(BANK); }
})(typeof window !== "undefined" ? window : this);
