/* Sentence Express — Mail Car (8.5, 8.6/8.8, 8.9, 8.11). SEED BANK: replaced by the full content bank. */
(function (root) {
  "use strict";
  var X = { kind: "extension", note: "standard rule" };
  var BANK = {
    id: "m4", seed: true,
    families: {
      "apo-contract": { skill: "apostrophe", side: "need", hint: "Which letters were left out, or who owns something?", why: "The apostrophe goes where letters were removed." },
      "cap-proper": { skill: "capitals", side: "need", hint: "Which words name one special person, place or day?", why: "Names of particular people, places and days are capitalized." },
      "abb-word": { skill: "abbrev", side: "need", hint: "Short forms start with a capital and usually end with a period.", why: "Abbreviations keep the capital and end with a period." },
      "abb-build": { skill: "abbrev", side: null, hint: "Capital first, period last.", why: "Nov. is the abbreviation for November." },
      "let-address": { skill: "letters", side: "need", hint: "What goes between a city and a state?", why: "A comma goes between city and state, not before the ZIP." }
    },
    items: [
      { id: "apo-001", skill: "apostrophe", family: "apo-contract", sec: "8.5", pool: "p", scout: true, type: "edit", prompt: "Add the apostrophes.", ans: "Pixel's backpack isn't zipped.", strip: ["apos"], source: X },
      { id: "cap-001", skill: "capitals", family: "cap-proper", sec: "8.6", pool: "p", scout: true, type: "edit", prompt: "Add the capital letters.", ans: "Our class toured Maple Hill Museum in Denver on Friday.", strip: ["caps"], source: X },
      { id: "abb-001", skill: "abbrev", family: "abb-word", sec: "8.9", pool: "p", scout: true, type: "edit", prompt: "Shorten the title and the street word.", ans: "{Doctor>Dr.} Lin lives on Willow {Avenue>Ave.} by the school.", strip: ["abbr"], source: X },
      { id: "abb-002", skill: "abbrev", family: "abb-build", sec: "8.9", pool: "p", type: "tiles", prompt: "Build the abbreviation for November.", slots: [{ answer: "N" }, { answer: "o" }, { answer: "v" }, { answer: "." }], bank: ["N", "n", "o", "v", "e", "."], source: X },
      { id: "let-001", skill: "letters", family: "let-address", sec: "8.11", pool: "p", type: "edit", prompt: "Fix this address.", ans: "Nova Reed / 126 Seagrass {Lane>Ln.} / Portland, {Oregon>OR} 97205", strip: ["comma", "abbr", "caps"], source: X }
    ]
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = BANK; } else { (root.SX_BANKS = root.SX_BANKS || []).push(BANK); }
})(typeof window !== "undefined" ? window : this);
