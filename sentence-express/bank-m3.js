/* Sentence Express — Voices and Titles (8.10, 8.7, 8.1). SEED BANK: replaced by the full content bank. */
(function (root) {
  "use strict";
  var X = { kind: "extension", note: "standard rule" };
  var BANK = {
    id: "m3", seed: true,
    families: {
      "quo-last": { skill: "quotes", side: "need", hint: "Which words does the speaker say out loud?", why: "The comma goes inside the closing quotation mark." },
      "ttl-sort": { skill: "titles", side: null, hint: "Is it a long work you can hold, or a short piece inside one?", why: "Long works are underlined; short works get quotation marks." },
      "ttl-mark": { skill: "titles", side: "need", hint: "Long work or short work?", why: "A book title is underlined and its important words are capitalized." },
      "end-ask": { skill: "end-types", side: "need", hint: "Is it telling, asking, commanding or exclaiming?", why: "A question is interrogative and ends with a question mark." }
    },
    items: [
      { id: "quo-001", skill: "quotes", family: "quo-last", sec: "8.10", pool: "p", scout: true, type: "edit", prompt: "Add quotation marks, commas and end marks.", ans: "\"We fixed the robot,\" said Pixel.", strip: ["quote", "comma", "end"], source: X },
      { id: "ttl-001", skill: "titles", family: "ttl-sort", sec: "8.7", pool: "p", type: "sort", prompt: "Underline (italics if typed) or quotation marks?", bins: [{ id: "u", label: "Underline shelf" }, { id: "q", label: "Quotation envelope" }], cards: [{ t: "a book", bin: "u" }, { t: "a poem", bin: "q" }, { t: "a movie", bin: "u" }, { t: "a song", bin: "q" }], source: X },
      { id: "ttl-002", skill: "titles", family: "ttl-mark", sec: "8.7", pool: "p", scout: true, type: "edit", prompt: "This is a book title. Mark it and capitalize it.", ans: "I read _The Secret of the Tide Pool_ twice.", strip: ["underline", "caps"], source: X },
      { id: "end-001", skill: "end-types", family: "end-ask", sec: "8.1", pool: "p", scout: true, type: "edit", prompt: "Add the end mark and name the sentence.", ans: "Did you water the seeds?", strip: ["end"], ask: { label: "This sentence is", choices: ["declarative", "interrogative", "imperative", "exclamatory"], answer: 1 }, source: X }
    ]
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = BANK; } else { (root.SX_BANKS = root.SX_BANKS || []).push(BANK); }
})(typeof window !== "undefined" ? window : this);
