/* Sentence Express — fixed curriculum data, item loading and item validation (pure; loads in Node).
   Practice items live in bank-m1.js … bank-m4.js; they register themselves here.
   Source: "Voyages in English" Grade 5, sections 6.5 and 8.1–8.11 (original sentences only). */
(function (root) {
  "use strict";
  var isNode = typeof module !== "undefined" && module.exports;
  var M = isNode ? require("./markup.js") : root.SX_MARKUP;

  var META = {
    title: "Sentence Express",
    subtitle: "Punctuation, capitals, and conjunctions",
    testDate: "2026-12-03",
    testDay: "Thursday, Dec 3",
    note: "Practice, not your teacher's test.",
    sections: "Sections 6.5 and 8.1–8.11"
  };

  var SECTIONS = [
    { id: "6.5", title: "Subordinate conjunctions" },
    { id: "8.1", title: "End marks and sentence types" },
    { id: "8.2", title: "Commas in a series" },
    { id: "8.3", title: "Commas with and, but, or" },
    { id: "8.4", title: "Commas with names and yes/no" },
    { id: "8.5", title: "Apostrophes" },
    { id: "8.6", title: "Capital letters (8.6 and 8.8)" },
    { id: "8.7", title: "Titles" },
    { id: "8.9", title: "Abbreviations" },
    { id: "8.10", title: "Quotation marks" },
    { id: "8.11", title: "Letters and addresses" }
  ];

  /* weight = study priority (6.5, 8.2 and 8.3 are the lessons the teacher posted in full). */
  var SKILLS = [
    { id: "sc-terms", mission: "m1", sec: "6.5", label: "Clause words", car: "Definitions", weight: 3 },
    { id: "sc-find", mission: "m1", sec: "6.5", label: "Find the subordinate conjunction", car: "Hitches", weight: 3 },
    { id: "sc-clauses", mission: "m1", sec: "6.5", label: "Independent or dependent clause", car: "Clauses", weight: 3 },
    { id: "sc-build", mission: "m1", sec: "6.5", label: "Finish the sentence", car: "Builder", weight: 3 },
    { id: "series", mission: "m2", sec: "8.2", label: "Commas in a series", car: "Series", weight: 3, needsLeave: true },
    { id: "series-job", mission: "m2", sec: "8.2", label: "What job is the series doing?", car: "Series jobs", weight: 3 },
    { id: "compound", mission: "m2", sec: "8.3", label: "Commas with and, but, or", car: "Joiners", weight: 3, needsLeave: true },
    { id: "address-yesno", mission: "m2", sec: "8.4", label: "Names and yes/no", car: "Callouts", weight: 1, needsLeave: true },
    { id: "quotes", mission: "m3", sec: "8.10", label: "Quotation marks", car: "Quotes", weight: 2.5 },
    { id: "titles", mission: "m3", sec: "8.7", label: "Titles", car: "Titles", weight: 1 },
    { id: "end-types", mission: "m3", sec: "8.1", label: "End marks and sentence types", car: "End marks", weight: 1 },
    { id: "apostrophe", mission: "m4", sec: "8.5", label: "Apostrophes", car: "Apostrophes", weight: 1, needsLeave: true },
    { id: "capitals", mission: "m4", sec: "8.6", label: "Capital letters", car: "Capitals", weight: 1 },
    { id: "abbrev", mission: "m4", sec: "8.9", label: "Abbreviations", car: "Short forms", weight: 1 },
    { id: "letters", mission: "m4", sec: "8.11", label: "Letters and addresses", car: "Mail", weight: 1 }
  ];

  var MISSIONS = [
    { id: "m1", title: "Clause Yard", skills: ["sc-terms", "sc-find", "sc-clauses", "sc-build"], games: ["hitches", "coupler"], blurb: "Engines, trailers, and hitches: independent and dependent clauses." },
    { id: "m2", title: "Comma Junction", skills: ["series", "series-job", "compound", "address-yesno"], games: ["casefiles", "splice"], blurb: "Series, joined sentences, names, and yes or no." },
    { id: "m3", title: "Voices and Titles", skills: ["quotes", "titles", "end-types"], games: ["conductor", "shelf", "signal"], blurb: "Speech marks, titles, and end marks." },
    { id: "m4", title: "Mail Car", skills: ["apostrophe", "capitals", "abbrev", "letters"], games: ["patch", "headlights", "typecase"], blurb: "Apostrophes, capitals, abbreviations, and letters." }
  ];

  var GAMES = {
    scout: { title: "Scout Run", blurb: "12 quick checks to find your hidden powers." },
    hitches: { title: "Nine Hitches", blurb: "Rebuild the nine subordinate conjunctions." },
    coupler: { title: "Coupler Yard", blurb: "Find the hitch. Paint engines and trailers." },
    casefiles: { title: "Comma Case Files", blurb: "Name the comma case, then fix it." },
    splice: { title: "Splice Shop", blurb: "Join sentences with and, but, or or." },
    conductor: { title: "Quote Conductor", blurb: "Put every speech mark in its seat." },
    shelf: { title: "Shelf or Envelope", blurb: "Underline or quotation marks?" },
    signal: { title: "Signal Tower", blurb: "Pick the end mark and name the sentence." },
    patch: { title: "Patch Shop", blurb: "Apostrophes: contractions and owners." },
    headlights: { title: "Headlights", blurb: "Light up every capital that belongs." },
    typecase: { title: "Type Case and Letter Station", blurb: "Abbreviations and letter parts." }
  };

  /* Tonight's plan: 52 minutes with a real break. queue = [[route, arg], ...] */
  var PLAN = [
    { id: "scout", title: "Scout Run", minutes: 3, text: "Quick checks. No score, just clues.", queue: [["scout"]] },
    { id: "m1", title: "Clause Yard", minutes: 9, text: "Nine Hitches, then Coupler Yard, then a departure check.", queue: [["g", "hitches"], ["g", "coupler"], ["check", "m1"]] },
    { id: "m2", title: "Comma Junction", minutes: 9, text: "Case Files, Splice Shop, departure check.", queue: [["g", "casefiles"], ["g", "splice"], ["check", "m2"]] },
    { id: "break", title: "Real break", minutes: 5, text: "Screen down. Move, drink water. Your brain keeps working.", queue: [["break"]] },
    { id: "m3", title: "Voices and Titles", minutes: 6, text: "Quote Conductor, Shelf or Envelope, Signal Tower.", queue: [["g", "conductor"], ["g", "shelf"], ["g", "signal"], ["check", "m3"]] },
    { id: "m4", title: "Mail Car", minutes: 5, text: "Patch Shop, Headlights, Type Case.", queue: [["g", "patch"], ["g", "headlights"], ["g", "typecase"], ["check", "m4"]] },
    { id: "bigrun", title: "The Big Run + Fix My Misses", minutes: 10, text: "23 questions like a chapter review.", queue: [["bigrun"], ["fix"]] },
    { id: "pencil", title: "Pencil Round", minutes: 2, text: "Copy three sentences on real paper.", queue: [["pencil"]] },
    { id: "night", title: "Night Check", minutes: 3, text: "A last short look, then lights out.", queue: [["night"]] }
  ];
  var SHORT_PLAN = [
    { id: "s-scout", title: "Scout Run", minutes: 3, text: "Find your weak spots.", queue: [["scout"]] },
    { id: "s-top", title: "Top four skills", minutes: 14, text: "The four skills that matter most for you.", queue: [["top"]] },
    { id: "s-mini", title: "Mini Run", minutes: 5, text: "8 test-style questions.", queue: [["mini"]] },
    { id: "s-night", title: "Night Check", minutes: 3, text: "Then lights out.", queue: [["night"]] }
  ];

  /* The Big Run: 23 items per form, in chapter order. Items are the pool "t" items of that form. */
  var EXAM = {
    total: 23,
    counts: { "sc-terms": 1, "sc-find": 1, "sc-clauses": 1, "sc-build": 1, "end-types": 2, series: 3, compound: 3, "address-yesno": 2, apostrophe: 2, capitals: 2, titles: 1, abbrev: 1, quotes: 2, letters: 1 },
    sectionOrder: ["6.5", "8.1", "8.2", "8.3", "8.4", "8.5", "8.6", "8.7", "8.9", "8.10", "8.11"],
    forms: ["A", "B"]
  };

  /* Practice-pool minimums (checked by tests). */
  var MIN_P = { "sc-terms": 5, "sc-find": 9, "sc-clauses": 8, "sc-build": 6, series: 10, "series-job": 6, compound: 10, "address-yesno": 9, quotes: 10, titles: 8, "end-types": 8, apostrophe: 10, capitals: 9, abbrev: 7, letters: 6 };
  var SCOUT_SKILLS = ["sc-find", "sc-clauses", "series", "series-job", "compound", "address-yesno", "quotes", "titles", "end-types", "apostrophe", "capitals", "abbrev"];

  var CONJ = {
    subordinate: ["after", "as", "before", "once", "since", "when", "whenever", "while", "until"],
    coordinating: ["and", "but", "or"]
  };

  /* Abbreviations: short = the answer; accept = other correct forms (never offered as wrong choices). */
  function ab(short, distract, accept) { return { short: short, distract: distract, accept: accept || [] }; }
  var ABBR = {
    doctor: ab("Dr.", ["dr.", "Dr", "Doc.", "D.r."]),
    mister: ab("Mr.", ["mr.", "Mr", "Mis.", "M.r."]),
    junior: ab("Jr.", ["jr.", "Jr", "Jun.", "J.r."]),
    senior: ab("Sr.", ["sr.", "Sr", "Sen.", "S.r."]),
    street: ab("St.", ["st.", "St", "Str.", "S.t."]),
    avenue: ab("Ave.", ["ave.", "Ave", "Av.", "Aven."]),
    road: ab("Rd.", ["rd.", "Rd", "Ro.", "R.d."]),
    drive: ab("Dr.", ["dr.", "Dr", "Drv.", "D.r."]),
    boulevard: ab("Blvd.", ["blvd.", "Blvd", "Bvd.", "Boul."]),
    lane: ab("Ln.", ["ln.", "Ln", "La.", "L.n."]),
    court: ab("Ct.", ["ct.", "Ct", "Cou.", "C.t."]),
    january: ab("Jan.", ["jan.", "Jan", "Janu.", "Ja."]),
    february: ab("Feb.", ["feb.", "Feb", "Febr.", "Fb."]),
    march: ab("Mar.", ["mar.", "Mar", "Mch.", "Ma."]),
    april: ab("Apr.", ["apr.", "Apr", "Apl.", "Ap."]),
    august: ab("Aug.", ["aug.", "Aug", "Augu.", "Au."]),
    september: ab("Sept.", ["sept.", "Sept", "Spt.", "Se."], ["Sep."]),
    october: ab("Oct.", ["oct.", "Oct", "Octo.", "Oc."]),
    november: ab("Nov.", ["nov.", "Nov", "Novem.", "No."]),
    december: ab("Dec.", ["dec.", "Dec", "Decem.", "De."]),
    sunday: ab("Sun.", ["sun.", "Sun", "Sund.", "Su."]),
    monday: ab("Mon.", ["mon.", "Mon", "Mond.", "Mo."]),
    tuesday: ab("Tues.", ["tues.", "Tues", "Tu.", "Tuesd."], ["Tue."]),
    wednesday: ab("Wed.", ["wed.", "Wed", "Wedn.", "We."]),
    thursday: ab("Thurs.", ["thurs.", "Thurs", "Thr.", "Th."], ["Thu."]),
    friday: ab("Fri.", ["fri.", "Fri", "Frid.", "Fr."]),
    saturday: ab("Sat.", ["sat.", "Sat", "Satu.", "Sa."]),
    north: ab("N.", ["n.", "N", "No.", "Nor."]),
    south: ab("S.", ["s.", "S", "So.", "Sou."]),
    east: ab("E.", ["e.", "E", "Ea.", "Eas."]),
    west: ab("W.", ["w.", "W", "We.", "Wes."]),
    florida: ab("FL", ["Fl.", "F.L.", "fl", "FL."]),
    georgia: ab("GA", ["Ge.", "G.A.", "ga", "GA."]),
    texas: ab("TX", ["Tx.", "T.X.", "tx", "TX."]),
    ohio: ab("OH", ["Oh.", "O.H.", "oh", "OH."]),
    oregon: ab("OR", ["Or.", "O.R.", "or", "OR."]),
    illinois: ab("IL", ["Il.", "I.L.", "il", "IL."]),
    colorado: ab("CO", ["Co.", "C.O.", "co", "CO."]),
    california: ab("CA", ["Ca.", "C.A.", "ca", "CA."])
  };

  var TYPES = ["edit", "pick", "tap", "paint", "sort", "tiles", "combine", "paragraph"];

  /* ---------- banks ---------- */
  var cache = null;
  function banks() {
    if (!isNode) { return root.SX_BANKS || []; }
    var out = [];
    ["m1", "m2", "m3", "m4"].forEach(function (m) {
      try { out.push(require("./bank-" + m + ".js")); } catch (e) { if (!(e && e.code === "MODULE_NOT_FOUND")) { throw e; } }
    });
    return out;
  }
  function load() {
    if (cache) { return cache; }
    var items = [], families = {};
    banks().forEach(function (b) {
      (b.items || []).forEach(function (it) { items.push(it); });
      Object.keys(b.families || {}).forEach(function (k) { families[k] = b.families[k]; });
    });
    var index = {};
    items.forEach(function (it) { index[it.id] = it; });
    cache = { items: items, families: families, index: index };
    return cache;
  }
  function items() { return load().items; }
  function families() { return load().families; }
  function byId(id) { return load().index[id] || null; }
  function bySkill(skill, pool) { return items().filter(function (it) { return it.skill === skill && (!pool || it.pool === pool); }); }
  function skill(id) { return SKILLS.filter(function (s) { return s.id === id; })[0] || null; }
  function mission(id) { return MISSIONS.filter(function (s) { return s.id === id; })[0] || null; }
  function reset() { cache = null; }

  /* ---------- validation ---------- */
  function words(s) { return String(s).trim().split(/\s+/).filter(function (x) { return x !== "/"; }).length; }
  function uniq(list) { return list.filter(function (x, i) { return list.indexOf(x) === i; }).length === list.length; }
  function intIn(v, n) { return typeof v === "number" && v % 1 === 0 && v >= 0 && v < n; }
  function checkChoices(label, choices, answer, min, bad) {
    if (!choices || choices.length < min) { bad(label + " needs at least " + min + " choices"); return; }
    if (!uniq(choices)) { bad(label + " has duplicate choices"); }
    if (!intIn(answer, choices.length)) { bad(label + " answer index out of range"); }
  }
  function checkSentence(label, ans, bad) {
    if (typeof ans !== "string" || !ans.trim()) { bad(label + " is missing"); return null; }
    if (/[^\x20-\x7e]/.test(ans)) { bad(label + " must be plain ASCII (straight quotes and apostrophes)"); }
    try {
      var w = M.parse(ans), open = 0;
      w.forEach(function (x) {
        open += x.pre.length;
        x.post.forEach(function (p) { if (p.m === '"') { open -= 1; } });
        if (open < 0 || open > 1) { throw new Error("quotation marks do not pair up"); }
        if (x.form) {
          var row = ABBR[x.form.full];
          if (!row) { throw new Error("no abbreviation entry for " + x.form.full); }
          if (x.form.short !== row.short && row.accept.indexOf(x.form.short) < 0) { throw new Error("wrong abbreviation " + x.form.short + " for " + x.form.full); }
          if (x.post.some(function (p) { return p.m === "." && /\.$/.test(x.form.short); })) { throw new Error("double period after " + x.form.short); }
        }
      });
      if (open !== 0) { throw new Error("quotation marks do not pair up"); }
      return w;
    } catch (e) { bad(label + ": " + e.message); return null; }
  }

  /* Returns a list of problems (empty = good). */
  function validate(item) {
    var out = [];
    function bad(m) { out.push((item && item.id ? item.id : "?") + ": " + m); }
    if (!item || typeof item !== "object") { return ["item is not an object"]; }
    if (!/^[a-z0-9-]+-\d{3}$/.test(item.id || "")) { bad("id must look like skill-001"); }
    var sk = skill(item.skill);
    if (!sk) { bad("unknown skill " + item.skill); }
    var fam = families()[item.family];
    if (!fam) { bad("unknown family " + item.family); } else if (sk && fam.skill !== item.skill) { bad("family " + item.family + " belongs to " + fam.skill); }
    if (SECTIONS.every(function (s) { return s.id !== item.sec; }) && item.sec !== "8.8") { bad("unknown section " + item.sec); }
    if (["p", "t", "m"].indexOf(item.pool) < 0) { bad("pool must be p, t or m"); }
    if (item.pool === "t" && EXAM.forms.indexOf(item.form) < 0) { bad("test items need form A or B"); }
    if (TYPES.indexOf(item.type) < 0) { bad("unknown type " + item.type); return out; }
    if (typeof item.prompt !== "string" || !item.prompt.trim()) { bad("prompt missing"); }
    if (item.why && String(item.why).split(/\s+/).length > 22) { bad("why is too long (20 words)"); }
    if (!item.source || ["workbook", "extension"].indexOf(item.source.kind) < 0) { bad("source.kind must be workbook or extension"); }

    if (item.type === "edit") {
      var strip = item.strip || [];
      if (!strip.length) { bad("edit items need strip types"); }
      strip.forEach(function (s) { if (M.STRIP_TYPES.indexOf(s) < 0) { bad("unknown strip type " + s); } });
      var target = checkSentence("ans", item.ans, bad);
      if (target) {
        (item.alt || []).forEach(function (a) {
          var w = checkSentence("alt", a, bad);
          if (w && w.map(function (x) { return x.t; }).join(" ") !== target.map(function (x) { return x.t; }).join(" ")) { bad("alt must use the same words"); }
        });
        var p = M.puzzle(item);
        if (p.needsNothing && !(fam && fam.side === "leave")) { bad("nothing to fix, but the family is not a leave family"); }
        if (!p.needsNothing && fam && fam.side === "leave") { bad("leave family items must need no changes"); }
      }
      if (item.ask) { checkChoices("ask", item.ask.choices, item.ask.answer, 2, bad); if (!item.ask.label) { bad("ask.label missing"); } }
      if (item.twin) { checkSentence("twin", item.twin, bad); }
    }
    if (item.type === "combine") {
      if (!item.a || !item.b) { bad("combine needs a and b"); }
      if (CONJ.coordinating.indexOf(item.conj) < 0) { bad("conj must be and, but, or or"); }
      var cw = checkSentence("ans", item.ans, bad);
      if (cw && cw.map(function (x) { return x.t; }).indexOf(item.conj) < 0) { bad("ans does not contain " + item.conj); }
      if (!(item.strip || []).length) { bad("combine needs strip types"); }
    }
    if (item.type === "pick") {
      if (item.template) {
        if (!item.drops || !item.drops.length) { bad("template needs drops"); }
        else { item.drops.forEach(function (d, i) { checkChoices("drop " + i, d.choices, d.answer, 2, bad); if (item.template.indexOf("[" + i + "]") < 0) { bad("template lacks [" + i + "]"); } }); }
      } else { checkChoices("pick", item.choices, item.answer, 3, bad); }
    }
    if (item.type === "tap") {
      var tw = checkSentence("ans", item.ans, bad);
      if (tw && (!item.targets || !item.targets.length || !item.targets.every(function (i) { return intIn(i, tw.length); }))) { bad("tap targets out of range"); }
    }
    if (item.type === "paint") {
      var pw = checkSentence("ans", item.ans, bad);
      if (pw) {
        var e = item.engine, t = item.trailer;
        if (!e || !t || !intIn(e[0], pw.length) || !intIn(e[1], pw.length) || !intIn(t[0], pw.length) || !intIn(t[1], pw.length) || e[0] > e[1] || t[0] > t[1]) { bad("paint ranges invalid"); }
        else {
          var count = (e[1] - e[0] + 1) + (t[1] - t[0] + 1);
          if (count !== pw.length || (e[0] <= t[1] && t[0] <= e[1])) { bad("engine and trailer must cover every word once"); }
          if (item.hitch !== t[0]) { bad("hitch must be the first word of the trailer"); }
          if (CONJ.subordinate.indexOf(pw[t[0]].t) < 0) { bad("hitch word is not one of the nine: " + pw[t[0]].t); }
        }
      }
    }
    if (item.type === "sort") {
      if (!item.bins || item.bins.length < 2) { bad("sort needs bins"); }
      if (!item.cards || item.cards.length < 4) { bad("sort needs 4+ cards"); }
      (item.cards || []).forEach(function (c) { if (!(item.bins || []).some(function (b) { return b.id === c.bin; })) { bad("card " + c.t + " has unknown bin"); } });
    }
    if (item.type === "tiles") {
      if (!item.slots || !item.slots.length) { bad("tiles need slots"); }
      var bank = (item.bank || []).slice();
      (item.slots || []).forEach(function (s) {
        var at = bank.indexOf(s.answer);
        if (at < 0) { bad("bank lacks " + s.answer); } else { bank.splice(at, 1); }
      });
    }
    if (item.type === "paragraph") {
      if (!item.parts || !item.parts.length) { bad("paragraph needs parts"); }
      (item.parts || []).forEach(function (p) {
        if (p.id) { var c = byId(p.id); if (!c || c.type !== "combine") { bad("paragraph part " + p.id + " is not a combine item"); } }
        else if (!p.text) { bad("paragraph part needs text or id"); }
      });
    }
    return out;
  }

  /* ---------- shell storage helpers (pure; used by app.js and tested in Node) ---------- */
  function normRun(r) {
    if (!r || typeof r !== "object" || Array.isArray(r) || typeof r.key !== "string" || !Array.isArray(r.ids)) { return null; }
    return { key: r.key, ids: r.ids.filter(function (x) { return typeof x === "string"; }).slice(0, 60), mode: typeof r.mode === "string" ? r.mode : "",
      form: r.form === "B" ? "B" : (r.form === "A" ? "A" : null), plan: typeof r.plan === "string" ? r.plan : null, obj: r.obj && typeof r.obj === "object" ? r.obj : null };
  }
  /* d.runs is a map keyed by route key; an old single d.run is migrated into it. */
  function normRuns(d) {
    var out = {};
    if (d && d.runs && typeof d.runs === "object" && !Array.isArray(d.runs)) {
      Object.keys(d.runs).forEach(function (k) { var n = normRun(d.runs[k]); if (n && n.key === k && /^[A-Za-z0-9\/-]{1,40}$/.test(k)) { out[k] = n; } });
    }
    var old = normRun(d && d.run);
    if (old && !out[old.key] && /^[A-Za-z0-9\/-]{1,40}$/.test(old.key)) { out[old.key] = old; }
    return out;
  }
  /* Newest misses are at the END. A re-miss moves to the end; a clean answer clears that id; in Fix mode a clean
     answer also clears one Big Run (pool t) or paragraph miss of the same family, which can never be replayed. */
  function missedAfter(missed, e, lookup) {
    var list = (missed || []).slice();
    if (!e || typeof e.qid !== "string" || !e.qid || e.mode === "scout") { return list; }
    if (e.firstCorrect === false) {
      return list.filter(function (q) { return q !== e.qid; }).concat([e.qid]).slice(-40);
    }
    if (e.firstCorrect && !e.hintUsed && e.mode !== "test") {
      list = list.filter(function (q) { return q !== e.qid; });
      if (e.mode === "fix") {
        var cov = list.filter(function (q) { var it = lookup(q); return it && (it.pool === "t" || it.type === "paragraph") && it.family === e.family; })[0];
        if (cov) { list = list.filter(function (q) { return q !== cov; }); }
      }
    }
    return list;
  }
  /* A finished Big Run's misses become the newest ones (kept in the run's own order). */
  function missedAfterRun(missed, runMissed) {
    var rm = (runMissed || []).filter(function (x) { return typeof x === "string"; });
    return (missed || []).filter(function (id) { return rm.indexOf(id) < 0; }).concat(rm).slice(-40);
  }
  /* Ids to hand the morning runs: newest first, Big Run / paragraph misses swapped for a practice sibling of the
     same family (the engine skips pool t and paragraphs). */
  function morningMissed(missed, lookup, all) {
    var out = [];
    (missed || []).slice().reverse().forEach(function (id) {
      var it = lookup(id);
      if (!it) { return; }
      if (it.pool === "t" || it.type === "paragraph") {
        var sib = (all || []).filter(function (x) { return x.pool === "p" && x.type !== "paragraph" && x.family === it.family; })[0];
        if (!sib) { return; }
        id = sib.id;
      }
      if (out.indexOf(id) < 0) { out.push(id); }
    });
    return out;
  }

  var SX_DATA = {
    META: META, SECTIONS: SECTIONS, SKILLS: SKILLS, MISSIONS: MISSIONS, GAMES: GAMES, PLAN: PLAN, SHORT_PLAN: SHORT_PLAN,
    EXAM: EXAM, MIN_P: MIN_P, SCOUT_SKILLS: SCOUT_SKILLS, CONJ: CONJ, ABBR: ABBR, TYPES: TYPES,
    items: items, families: families, byId: byId, bySkill: bySkill, skill: skill, mission: mission, validate: validate,
    wordCount: words, reset: reset,
    shell: { normRun: normRun, normRuns: normRuns, missedAfter: missedAfter, missedAfterRun: missedAfterRun, morningMissed: morningMissed }
  };
  if (isNode) { module.exports = SX_DATA; } else { root.SX_DATA = SX_DATA; }
})(typeof window !== "undefined" ? window : this);
