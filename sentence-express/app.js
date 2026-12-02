/* Sentence Express — the shell: router, plan, train map, Big Run, night and sunrise, rule book.
   Engine (SX_ENGINE), editor/widgets/runner (SX_EDITOR, SX_WIDGETS, SX_RUN) and games (SX_GAMES) are built by other
   parts and are called exactly as docs/sentence-express-contract.md defines. If one is missing or throws, the shell shows
   a friendly "try again" panel and never crashes. */
(function () {
  "use strict";
  var QK = window.QuestKit, D = window.SX_DATA, M = window.SX_MARKUP;
  var appEl = document.getElementById("app");
  if (!QK || !D || !M || !appEl) { return; } // the static loading panel with its working links stays
  var h = QK.h;
  var ART = window.SX_ART || { hero: function () { return ""; }, car: function () { return ""; }, icon: function () { return ""; } };
  var KEY = "studyquest:sentence-express:v1";
  var store = QK.store(KEY);
  var BREAK_MS = 5 * 60 * 1000;
  var STATE_GLYPH = { "new": "○", practicing: "◐", tonight: "●", "in": "★" };
  var STATE_WORD = { "new": "New", practicing: "Practicing", tonight: "Locked Tonight", "in": "Locked In" };

  /* ---------- helpers ---------- */
  function isObj(x) { return x && typeof x === "object" && !Array.isArray(x); }
  function warn(e, what) { if (window.console && console.warn) { console.warn("Sentence Express:", what || "", e && e.message ? e.message : e); } }
  function setKids(el, nodes) {
    while (el.firstChild) { el.removeChild(el.firstChild); }
    [].concat(nodes).forEach(function (n) { if (n != null && n !== false) { el.appendChild(n); } });
  }
  function copyObj(o) { var c = {}; Object.keys(o || {}).forEach(function (k) { c[k] = o[k]; }); return c; }
  function uniq(list) { return list.filter(function (x, i) { return list.indexOf(x) === i; }); }
  function art(html, cls, label) { return h("span", { class: cls || "sx-ico", "aria-hidden": label ? null : "true", role: label ? "img" : null, "aria-label": label || null, html: html }); }
  function icon(name, cls) { return art(ART.icon(name), "sx-ico " + (cls || "")); }
  function fmtTime(ms) { try { return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } }
  function mmss(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60); }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function seedNow() { return Math.floor(Date.now() % 1000003); }

  /* ---------- engine access (never throws) ---------- */
  function ENG() { return window.SX_ENGINE || null; }
  function eng(name, args, fallback) {
    var E = ENG();
    if (!E || typeof E[name] !== "function") { return fallback; }
    try { var v = E[name].apply(E, args); return v === undefined ? fallback : v; } catch (e) { warn(e, "engine." + name); return fallback; }
  }

  /* ---------- storage (normalised on every load; tolerates anything) ---------- */
  function tickMap(m) {
    var o = {};
    if (isObj(m)) { Object.keys(m).forEach(function (k) { if (/^[A-Za-z0-9-]{1,24}(:\d{1,2})?$/.test(k) && typeof m[k] === "number" && m[k] > 0) { o[k] = m[k]; } }); }
    return o;
  }
  function normalize(d) {
    d = isObj(d) ? d : {};
    var o = { v: 1, progress: null, plan: tickMap(d.plan), short: tickMap(d.short), breakStart: null, runs: D.shell.normRuns(d), tests: [], points: Math.max(0, Math.floor(+d.points || 0)), missed: [], formNext: d.formNext === "B" ? "B" : "A" };
    var rawP = isObj(d.progress) ? d.progress : null;
    var np = eng("normalize", [rawP], null);
    o.progress = isObj(np) ? np : (rawP || eng("newProgress", [], null));
    if (typeof d.breakStart === "number" && d.breakStart > 0) { o.breakStart = d.breakStart; }
    if (Array.isArray(d.tests)) {
      o.tests = d.tests.filter(function (t) { return isObj(t) && isFinite(+t.pct) && isFinite(+t.total); }).slice(-12).map(function (t) {
        return { at: +t.at || 0, form: t.form === "B" ? "B" : "A", total: Math.max(0, Math.floor(+t.total)), clean: Math.max(0, Math.floor(+t.clean || 0)), pct: Math.max(0, Math.min(100, Math.round(+t.pct))),
          missed: Array.isArray(t.missed) ? t.missed.filter(function (x) { return typeof x === "string"; }).slice(0, 40) : [], bySection: isObj(t.bySection) ? t.bySection : {} };
      });
    }
    if (Array.isArray(d.missed)) { o.missed = uniq(d.missed.filter(function (x) { return typeof x === "string" && x; })).slice(-40); }
    return o;
  }
  function get() { return normalize(store.get()); }
  function save(fn) { var d = get(); fn(d); store.set(d); return d; }

  /* ---------- curriculum helpers ---------- */
  function skillInfo(id) {
    var s = eng("skillState", [get().progress, id, Date.now()], null);
    if (!isObj(s) || !STATE_WORD[s.state]) { s = { state: "new", label: STATE_WORD["new"], clean: 0, tries: 0 }; }
    if (!s.label) { s.label = STATE_WORD[s.state]; }
    return s;
  }
  function ranked() {
    var r = eng("ranked", [get().progress], null);
    if (Array.isArray(r) && r.length) { return r.filter(function (id) { return D.skill(id); }); }
    return D.SKILLS.slice().sort(function (a, b) { return b.weight - a.weight; }).map(function (s) { return s.id; });
  }
  function build(kind, opts) {
    opts = copyObj(opts); if (!opts.seed) { opts.seed = seedNow(); }
    var ids = eng("build", [kind, get().progress, opts], []);
    return Array.isArray(ids) ? uniq(ids.filter(function (x) { return typeof x === "string" && D.byId(x); })) : [];
  }
  function stepById(id) { return D.PLAN.concat(D.SHORT_PLAN).filter(function (s) { return s.id === id; })[0] || null; }
  function kindOf(step) { return D.SHORT_PLAN.indexOf(step) >= 0 ? "short" : "plan"; }
  function stepsOf(kind) { return kind === "short" ? D.SHORT_PLAN : D.PLAN; }
  function ticksOf(d, kind) { return kind === "short" ? d.short : d.plan; }
  function stepDone(step, d) { return !!ticksOf(d || get(), kindOf(step))[step.id]; }
  function nextStepOf(kind) { var d = get(); return stepsOf(kind).filter(function (s) { return !stepDone(s, d); })[0] || null; }
  function activeKind() { var d = get(); return (d.short.chosen || 0) > (d.plan.chosen || 0) ? "short" : "plan"; }
  function totalMinutes(steps) { return steps.reduce(function (a, s) { return a + s.minutes; }, 0); }
  function skippable(entry) { return entry[0] === "fix" && get().missed.length === 0; }

  function href(name, arg, planId) { return "#" + name + (arg ? "/" + arg : "") + (planId ? "?plan=" + planId : ""); }
  function stepHref(step) {
    var d = get(), ticks = ticksOf(d, kindOf(step)), q = step.queue, i;
    for (i = 0; i < q.length; i++) { if (!ticks[step.id + ":" + i] && !skippable(q[i])) { return href(q[i][0], q[i][1], step.id); } }
    return href(q[0][0], q[0][1], step.id);
  }
  function routeKey(r) { return r.name + (r.arg ? "/" + r.arg : ""); }
  function inPlan(r) {
    if (!r.plan) { return null; }
    var step = stepById(r.plan), q, k;
    if (!step) { return null; }
    q = step.queue;
    for (k = 0; k < q.length; k++) { if (q[k][0] === r.name && (q[k][1] || "") === (r.arg || "")) { return { step: step, kind: kindOf(step), idx: k, queue: q }; } }
    return null;
  }
  function titleFor(name, arg) {
    if (name === "g") { return D.GAMES[arg] ? D.GAMES[arg].title : "Game"; }
    if (name === "check") { var m = D.mission(arg); return m ? "Departure check: " + m.title : "Departure check"; }
    if (name === "car") { var s = D.skill(arg); return s ? s.car + " car" : "Skill car"; }
    return { home: "Sentence Express", plan: "Tonight's plan", scout: "Scout Run", bigrun: "The Big Run", fix: "Fix My Misses", top: "Top four skills", mini: "Mini Run", pencil: "Pencil Round",
      night: "Night Check", sunrise: "Sunrise Run", doorway: "The Doorway", "break": "Real break", rules: "Rule book" }[name] || "Sentence Express";
  }

  /* After a route finishes: tick it, tick the step when it was the last real route, and say what comes next. */
  function completeRoute(r) {
    var pl = inPlan(r);
    if (!pl) { return { pl: null, next: null, stepDone: false }; }
    var rest = pl.queue.slice(pl.idx + 1).map(function (e, i) { return { e: e, i: pl.idx + 1 + i }; }).filter(function (x) { return !skippable(x.e); });
    save(function (x) {
      var map = ticksOf(x, pl.kind), now = Date.now();
      map[pl.step.id + ":" + pl.idx] = map[pl.step.id + ":" + pl.idx] || now;
      if (!rest.length) { map[pl.step.id] = map[pl.step.id] || now; }
      map.chosen = Math.max(map.chosen || 0, now);
    });
    var next = null;
    if (rest.length) { next = { href: href(rest[0].e[0], rest[0].e[1], pl.step.id), label: titleFor(rest[0].e[0], rest[0].e[1]) }; }
    else { var nx = nextStepOf(pl.kind); if (nx) { next = { href: stepHref(nx), label: nx.title }; } }
    return { pl: pl, next: next, stepDone: !rest.length };
  }
  function backFor(r) {
    var pl = inPlan(r);
    return pl ? { href: pl.kind === "short" ? "#plan/short" : "#plan", label: "← Plan" } : { href: "#home", label: "← Train map" };
  }

  /* ---------- toasts, chips, points ---------- */
  var toastBox = h("div", { class: "sx-toasts", "aria-live": "polite", role: "status" });
  document.body.appendChild(toastBox);
  function toast(msg, pts) {
    var t = h("div", { class: "sx-toast" }, pts ? h("b", null, "+" + pts + " ") : null, msg);
    toastBox.appendChild(t);
    while (toastBox.children.length > 3) { toastBox.removeChild(toastBox.firstChild); }
    setTimeout(function () { if (t.parentNode) { t.parentNode.removeChild(t); } }, 2000);
  }
  function refreshChips() {
    var p = get().points;
    Array.prototype.forEach.call(document.querySelectorAll(".sx-chip-pts"), function (el) { el.textContent = p + " pts"; });
  }
  function award(points, label) {
    points = Math.round(+points || 0);
    if (points <= 0) { return get().points; }
    var d = save(function (x) { x.points += points; });
    toast(label || "points", points);
    refreshChips();
    return d.points;
  }
  function chipsEl() { return h("span", { class: "sx-chip" }, h("span", { "aria-hidden": "true" }, "★ "), h("b", { class: "sx-chip-pts" }, get().points + " pts")); }

  /* ---------- screen frame ---------- */
  var cur = null, timers = [], curScreen = "";
  function clearTimers() { timers.forEach(function (t) { clearInterval(t); clearTimeout(t); }); timers = []; }
  function teardown() {
    if (cur && cur.destroy) { try { cur.destroy(); } catch (e) { warn(e, "teardown"); } }
    cur = null; clearTimers();
  }
  function show(nodes, title, o) {
    o = o || {};
    setKids(appEl, nodes);
    document.title = title + " — Sentence Express — Study Quest";
    document.body.classList.toggle("sx-inner", o.screen !== "home");
    document.body.classList.toggle("sx-sunrise", o.theme === "sunrise");
    document.body.classList.toggle("sx-night", o.theme === "night");
    curScreen = o.screen || "";
    var hd = appEl.querySelector("h1[tabindex]");
    window.scrollTo(0, 0);
    if (hd) { try { hd.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
  function bar(back, title) {
    return h("div", { class: "sx-bar" }, h("a", { class: "sx-back", href: back.href }, back.label), h("h1", { tabindex: "-1" }, title), chipsEl());
  }
  function card(id, kids, cls) { return h("section", { class: "sx-card " + (cls || ""), "aria-labelledby": id }, kids); }
  function panelFallback(msg, title) {
    return h("section", { class: "sx-card sx-fallback", role: "status" }, h("h2", null, title || "This part is still warming up"),
      h("p", { class: "sx-muted" }, msg || "Give it a second, then tap Try again. Your progress is safe."),
      h("div", { class: "qk-row" }, h("button", { type: "button", class: "qk-btn qk-btn-primary", onclick: function () { route(); } }, "Try again"), h("a", { class: "qk-btn qk-btn-ghost", href: "#home" }, "Train map")));
  }

  /* ---------- rule book content (short, textbook-consistent, original examples) ---------- */
  var TAG = function (t) { return '<span class="sx-tag">' + t + "</span>"; };
  var RULES = {
    "sc-terms": { lines: ["An independent clause (the engine) can stand alone as a sentence. A dependent clause (the trailer) cannot.", "A subordinate conjunction (the hitch) begins a dependent clause. The nine: after, as, before, once, since, when, whenever, while, until.", "And, but, and or are couplers (coordinating conjunctions). They join two engines. They are not hitches (subordinate conjunctions)."], ex: [TAG("trailer") + " after the bell rang", TAG("engine") + " We lined up."] },
    "sc-find": { lines: ["Look for one of the nine hitch words. It is the first word of the trailer.", "Check that a subject and verb follow it. Some hitch words, like after, can also start a short phrase (after lunch)."], ex: ["Nova hummed <b>while</b> she painted the fence."] },
    "sc-clauses": { lines: ["Cover the trailer. The engine still makes sense alone.", "Cover the engine. The trailer leaves you waiting, so it cannot stand alone."], ex: [TAG("engine") + " We cheered " + TAG("trailer") + " when the team scored."] },
    "sc-build": { lines: ["A finished sentence needs an engine. A trailer alone is only a fragment.", "A dependent clause that comes first is followed by a comma. At the end, no comma."], ex: ["When the bell rang, we lined up.", "We lined up when the bell rang."] },
    series: { lines: ["Three or more items in a row: put a comma after each item except the last, including the one right before “and” or “or”.", "Only two items joined by “and” or “or”: no comma."], ex: ["We packed maps, snacks, and water.", "We packed maps and water."] },
    "series-job": { lines: ["Ask what job the items do. A series can be nouns, verbs, adjectives, or adverbs.", "Action verb + what? The items are direct objects.", "Who did it? Then the items are the subject.", "To whom or for whom, with no to or for written (Dad made Mia and Jo lunch)? Indirect objects.", "Right after a preposition such as in, of, or about? That is an object of a preposition.", "After is, are, or was, naming or describing the subject? Subject complement.", "Two or more verbs that share one subject? Compound predicate."], ex: ["Mia packed a map, a compass, and a snack. (packed what?)", "Mia, Leo, and Jo cleaned the shed. (who cleaned?)", "The dog ran, jumped, and splashed. (verbs)"] },
    compound: { lines: ["Ask: do BOTH sides of and, but, or or have their own subject and verb, so each could stand alone as a sentence? Then put a comma before the coupler.", "If one side cannot stand alone, do not add a comma. That includes two subjects (Sage and Juniper watered the plants) and two verbs (We went outside and played tag)."], ex: ["The rain stopped, and we went outside.", "We went outside and played tag.", "My cousin and I built a rocket."] },
    "address-yesno": { lines: ["Set off the name of the person you are speaking to with a comma (or two commas in the middle).", "A comma follows Yes or No when it starts a sentence as an answer."], ex: ["Maya, please close the door.", "Thanks for waiting, Sam.", "Yes, I can help."] },
    quotes: { lines: ["Quotation marks go around the speaker's exact words.", "Commas and periods go inside the closing quotation mark.", "A question mark or exclamation point goes inside only when it belongs to the quote.", "Speaker first: put a comma before the quote. If the second part of a split quote continues the same sentence, start it with a small letter (except I and names). A new sentence starts with a capital."], ex: ["“We can go,” said Dad.", "Dad said, “We can go.”", "“We can go,” said Dad, “after lunch.”"] },
    titles: { lines: ["Underline the title of a long work: book, magazine, newspaper, movie, play, TV series.", "Use quotation marks for a short work: article, story, poem, song, chapter, report.", "Capitalize the first word, the last word, and the important words in a title."], ex: ["Our class read the poem “Rain Song.”", "We borrowed <u>The Lantern Road</u> from the library."] },
    "end-types": { lines: ["A statement (declarative) tells something. It ends with a period.", "A question (interrogative) asks something. It ends with a question mark.", "An exclamation (exclamatory) shows strong feeling. It ends with an exclamation point.", "A command or request (imperative) ends with a period (or an exclamation point for strong feeling).", "Read the first words: What time…? asks. What a…! shouts."], ex: ["What time is it?", "What a great catch!", "Please sit down."] },
    apostrophe: { lines: ["A contraction uses an apostrophe where letters were left out: don’t, it’s, we’ll.", "One owner: add ’s (the dog’s bone). A plural owner ending in s takes only an apostrophe (the dogs’ bowls). Other plural owners take ’s (the men’s boots).", "A plain plural has no apostrophe (two dogs). Its (belonging to it) has none. It’s means it is or it has."], ex: ["She didn’t forget the tickets.", "The two girls’ coats hung by the door."] },
    capitals: { lines: ["Capitalize the first word of a sentence and the word I.", "Capitalize names of particular people, places, days, months, and holidays.", "Capitalize a family word used as a name or before a name (Ask Mom. Call Aunt Rosa). Keep it small after a word like my, your, or our when no name follows (my aunt, my mom).", "Capitalize the name of a region (Snow fell in the North). Directions stay lowercase (Walk north two blocks).", "Do not capitalize seasons or ordinary words like street, city, or river."], ex: ["On Friday, Aunt Rosa and I visited Tampa.", "My aunt lives on a quiet street."] },
    abbrev: { lines: ["Most abbreviations start with a capital letter and end with a period: Dr., Mr., Ave., Jan., Mon.", "State codes use two capital letters and no periods: FL, TX, OH.", "N., S., E., and W. stand for north, south, east, and west."], ex: ["Dr. Lee lives on Pine Ave. in Tampa, FL."] },
    letters: { lines: ["A letter has a heading, a greeting, a body, a closing, and a signature.", "Greeting: capitals, then a comma (Dear Aunt May,). Closing: only the first word is capital, then a comma (Your friend,).", "Use a comma between the city and the state code (Tampa, FL 33601) and between the day and the year (Dec. 3, 2026)."], ex: ["Dear Aunt May,", "Your friend,"] }
  };
  function ruleFor(skill) {
    var sk = D.skill(skill), r = RULES[skill];
    if (!sk || !r) { return null; }
    return { skill: skill, title: sk.label, section: sk.sec, lines: r.lines.slice(), examples: r.ex.slice() };
  }
  window.SX_RULES = { get: ruleFor, skills: Object.keys(RULES) };

  var TRAPS = {
    "sc-terms": "Is it one of the nine hitches, or is it and, but, or or?", "sc-find": "Which word starts the part that cannot stand alone?",
    "sc-clauses": "Which part leaves you waiting: the engine or the trailer?", "sc-build": "Does the trailer come first? Then add a comma after it.",
    series: "Are there three or more items? Then put a comma before “and” too.", "series-job": "Action verb + what? Those are direct objects.",
    compound: "Could BOTH sides of and, but, or or stand alone? Then add a comma.", "address-yesno": "Who is being spoken to? Does the sentence start with yes or no?",
    quotes: "Does the comma or period sit inside the closing quotation mark?", titles: "Is it long (underline) or short (quotation marks)?",
    "end-types": "Is it telling, asking, commanding, or shouting?", apostrophe: "Letters left out, or who owns it? Or is it just more than one?",
    capitals: "Is it the name of one special person, place, or day?", abbrev: "Capital and a period? State codes are two capitals.",
    letters: "Which comma belongs here: greeting, closing, or city and state?"
  };

  /* ---------- context given to runner and games ---------- */
  function normSummary(s) {
    s = isObj(s) ? s : {};
    var answers = Array.isArray(s.answers) ? s.answers.filter(isObj) : [];
    var missed = Array.isArray(s.missed) ? s.missed.filter(function (x) { return typeof x === "string"; }) : answers.filter(function (a) { return !a.firstCorrect; }).map(function (a) { return a.qid; });
    var clean = isFinite(+s.clean) ? +s.clean : answers.filter(function (a) { return a.firstCorrect && !a.hintUsed; }).length;
    var total = isFinite(+s.total) && +s.total > 0 ? +s.total : answers.length;
    return { answers: answers, missed: uniq(missed), clean: clean, total: total };
  }
  function makeCtx(key, state, bk) {
    return {
      D: D, M: M, ENG: ENG(), reduced: QK.reducedMotion(),
      progress: function () { return get().progress; },
      record: function (ev) {
        var e = copyObj(isObj(ev) ? ev : {});
        if (!e.at) { e.at = Date.now(); }
        save(function (x) {
          x.progress = eng("recordAnswer", [x.progress, e], x.progress);
          x.missed = D.shell.missedAfter(x.missed, e, D.byId);
          if (e.mode === "test" && !e.firstCorrect) { delete x.runs.fix; }
        });
      },
      award: function (points, label) { state.earned += Math.max(0, Math.round(+points || 0)); return award(points, label); },
      saveRun: function (obj) {
        save(function (x) {
          if (obj == null) { delete x.runs[key]; return; }
          var base = x.runs[key] || { key: key, ids: [], mode: "", form: null };
          base.obj = typeof obj === "object" ? obj : { _v: obj };
          x.runs[key] = base;
        });
      },
      loadRun: function () { var r = get().runs[key]; if (!r) { return null; } return r.obj && r.obj._v !== undefined && Object.keys(r.obj).length === 1 ? r.obj._v : r.obj; },
      rung: function (skill) { return eng("startRung", [get().progress, skill], "help"); },
      done: function (summary) { if (state.onGameDone) { state.onGameDone(summary); } },
      exit: function () { location.hash = bk.href.slice(1); },
      rule: ruleFor
    };
  }
  function morningIds() { return D.shell.morningMissed(get().missed, D.byId, D.items()); }
  function clearRun(key) { save(function (x) { delete x.runs[key]; }); }

  /* ---------- finish card ---------- */
  function departArt(stateName) {
    return h("div", { class: "sx-depart", "aria-hidden": "true" }, h("div", { class: "sx-depart-car", html: ART.car(stateName || "in") }), h("div", { class: "sx-depart-rail" }));
  }
  function suggestNext() {
    var r = ranked(), weak = null, i;
    for (i = 0; i < r.length; i++) { if (skillInfo(r[i]).state !== "in" && skillInfo(r[i]).state !== "tonight" && ("#car/" + r[i]) !== location.hash.split("?")[0]) { weak = r[i]; break; } }
    return weak ? { href: "#car/" + weak, label: "Practice the " + D.skill(weak).car + " car" } : { href: "#bigrun", label: "Try the Big Run" };
  }
  function finishNode(sum, r, comp, o) {
    o = o || {};
    var pts = Math.max(0, Math.round(+sum.points || 0)), btns = [], note = sum.note;
    var next = comp && comp.next;
    if (comp && comp.pl) {
      if (next) { btns.push(h("a", { class: "qk-btn qk-btn-primary", href: next.href }, "Next: " + next.label + " →")); }
      else { btns.push(h("a", { class: "qk-btn qk-btn-primary", href: "#plan" + (comp.pl.kind === "short" ? "/short" : "") }, "Tonight's plan is done ✓")); }
      btns.push(h("a", { class: "qk-btn qk-btn-ghost", href: comp.pl.kind === "short" ? "#plan/short" : "#plan" }, "Back to the plan"));
    } else if (!o.calm) {
      var sg = suggestNext();
      btns.push(h("a", { class: "qk-btn qk-btn-primary", href: sg.href }, "Next: " + sg.label + " →"));
      btns.push(h("a", { class: "qk-btn qk-btn-ghost", href: "#home" }, "Train map"));
    } else { btns.push(h("a", { class: "qk-btn qk-btn-ghost", href: "#home" }, "See the train map")); }
    if (!note) { note = sum.noScore ? "Nice work. Your train map is updated." : "Every try makes the yard stronger."; }
    var c = h("section", { class: "sx-card sx-finish" + (o.calm ? " is-calm" : ""), "aria-labelledby": "sx-fin-h" },
      o.calm ? h("div", { class: "sx-moon", "aria-hidden": "true", html: ART.icon("night") }) : departArt(o.carState),
      h("h2", { id: "sx-fin-h", tabindex: "-1" }, sum.title || "Car departs!"),
      !sum.noScore && sum.total ? h("p", { class: "sx-score" }, sum.correct + " of " + sum.total, h("small", null, " clean on the first try")) : null,
      pts ? h("p", { class: "sx-pts" }, h("b", null, "+" + pts + " points")) : null,
      h("p", { class: "sx-muted" }, note),
      sum.extra || null,
      h("div", { class: "qk-row sx-actions" }, btns));
    QK.announce((sum.title || "Finished") + ". " + note);
    return c;
  }
  function focusId(id) { var el = document.getElementById(id); if (el) { window.scrollTo(0, 0); try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } }

  /* ---------- games ---------- */
  function gameScreen(r) {
    var key = routeKey(r), pl = inPlan(r), bk = backFor(r), title = titleFor("g", r.arg), state = { earned: 0, finished: false, dead: false, onGameDone: null };
    var mount = h("div", { class: "sx-game-mount" }), game = null;
    var ctx = makeCtx(key, state, bk);
    state.onGameDone = function (summary) {
      if (state.finished || state.dead) { return; }
      state.finished = true;
      try { if (game && game.destroy) { game.destroy(); } } catch (e) { warn(e, "game destroy"); }
      game = null;
      summary = isObj(summary) ? summary : {};
      var extra = Math.round(+summary.points || 0) - state.earned;
      if (extra > 0) { award(extra, "round finished"); state.earned += extra; }
      clearRun(key);
      var comp = completeRoute(r);
      setKids(mount, finishNode({ title: summary.title || "Car departs!", correct: +summary.correct || 0, total: +summary.total || 0, points: state.earned, note: summary.note }, r, comp));
      focusId("sx-fin-h"); refreshChips();
    };
    show([h("div", { class: "sx-frame" }, bar(bk, title), mount)], title, { screen: "game" });
    var fn = window.SX_GAMES && window.SX_GAMES[r.arg];
    if (typeof fn === "function") {
      try { game = fn(mount, ctx, {}) || null; } catch (e) { warn(e, "game " + r.arg); game = null; setKids(mount, panelFallback()); }
    } else { setKids(mount, panelFallback()); }
    cur = { destroy: function () { state.dead = true; try { if (game && game.destroy) { game.destroy(); } } catch (e) { warn(e, "game destroy"); } game = null; } };
  }

  /* ---------- runner screens (scout, check, car, bigrun, fix, top, mini, night, sunrise, doorway) ---------- */
  function startRunner(mount, cfg, ctx, ids, resume, onDone) {
    var RUN = window.SX_RUN;
    if (!RUN || typeof RUN.start !== "function") { setKids(mount, panelFallback()); return null; }
    function go(res) { return RUN.start(mount, { ids: ids, mode: cfg.mode, ctx: ctx, title: cfg.title, save: true, resume: res || undefined, onDone: onDone }); }
    try { return go(resume); }
    catch (e) {
      warn(e, "runner");
      if (resume) { // a stale saved run must not lock him out: start the same questions again
        setKids(mount, []);
        try { ctx.saveRun(null); return go(null); } catch (e2) { warn(e2, "runner retry"); }
      }
      setKids(mount, panelFallback());
      return null;
    }
  }
  function runScreen(r, cfg) {
    var key = routeKey(r), existing = get().runs[key], plan = inPlan(r);
    if (!plan && existing && existing.plan) {
      var resumedRoute = { name: r.name, arg: r.arg, plan: existing.plan };
      if (inPlan(resumedRoute)) { r = resumedRoute; }
    }
    var bk = backFor(r), state = { earned: 0, finished: false, dead: false };
    var ctx = makeCtx(key, state, bk), mount = h("div", { class: "sx-run" }), banner = h("div", { class: "sx-resume", hidden: true });
    var runner = null;
    show([h("div", { class: "sx-frame" + (cfg.theme ? " is-" + cfg.theme : "") }, bar(bk, cfg.title), banner, mount)], cfg.title, { screen: r.name, theme: cfg.theme });
    cur = { destroy: function () { state.dead = true; try { if (runner && runner.destroy) { runner.destroy(); } } catch (e) { warn(e, "runner destroy"); } runner = null; } };

    function finished(summary) {
      if (state.finished || state.dead) { return; }
      state.finished = true;
      var s = normSummary(summary), run = get().runs[key], form = run ? run.form : null;
      clearRun(key);
      var nodes;
      try { nodes = cfg.after(s, { r: r, ctx: ctx, state: state, form: form }); }
      catch (e) { warn(e, "after"); nodes = [panelFallback("Your answers are saved.", "Nice work")]; }
      setKids(mount, nodes); setKids(banner, []); banner.hidden = true;
      focusId("sx-fin-h"); focusId("sx-res-h"); refreshChips();
    }
    function begin(fresh) {
      var run = get().runs[key], ids, resume = null;
      if (!fresh && run && run.ids.length) {
        ids = run.ids;
        resume = run.obj;
        if (plan && run.plan !== r.plan) { save(function (x) { x.runs[key].plan = r.plan; }); }
      }
      else {
        var made = cfg.build();
        ids = made.ids;
        if (!ids.length) { setKids(mount, h("section", { class: "sx-card sx-fallback", role: "status" }, h("h2", null, cfg.emptyTitle || "Nothing to practice here yet"), h("p", { class: "sx-muted" }, cfg.emptyText || "Try another part of the train. Your progress is safe."),
          h("div", { class: "qk-row" }, h("a", { class: "qk-btn qk-btn-primary", href: cfg.emptyHref || "#home" }, cfg.emptyLabel || "Train map")))); return; }
        save(function (x) { x.runs[key] = { key: key, ids: ids, mode: cfg.mode, form: made.form || null, plan: r.plan, obj: null }; });
      }
      if (resume) {
        setKids(banner, [h("p", null, "Welcome back. Picking up right where you left off."), h("button", { type: "button", class: "qk-btn qk-btn-ghost", onclick: function () {
          clearRun(key);
          var target = href(r.name, r.arg, r.plan);
          if (location.hash !== target) { location.hash = target; } else { route(); }
        } }, "Start over")]);
        banner.hidden = false;
      }
      setKids(mount, []);
      runner = startRunner(mount, cfg, ctx, ids, resume, finished);
    }
    if (cfg.intro && !(existing && existing.ids.length)) {
      setKids(mount, cfg.intro(function () { begin(true); }));
    } else { begin(false); }
  }
  function simpleSummary(s, state, title, note, o) {
    return finishNode({ title: title, correct: s.clean, total: s.total, points: state.earned, note: note, noScore: o && o.noScore, extra: o && o.extra }, o && o.r, o && o.comp, o);
  }

  /* skill state list shown after a check or a car replay */
  function statesList(skills) {
    return h("ul", { class: "sx-states", "aria-label": "Car states" }, skills.map(function (id) {
      var s = skillInfo(id), sk = D.skill(id);
      return h("li", { class: "is-" + s.state }, h("span", { class: "sx-state-glyph", "aria-hidden": "true" }, STATE_GLYPH[s.state]), h("span", null, sk.car + ": "), h("b", null, s.label));
    }));
  }

  /* ---------- Big Run: results with every miss and its circled fix ---------- */
  function plainAnswerHtml(item) {
    var esc = QK.escapeHtml;
    try {
      if (item.ans && typeof item.ans === "string" && item.type !== "paragraph") { return M.cleanHtml(M.parse(item.ans)); }
      if (item.type === "pick") {
        if (item.template) { return esc(item.template.replace(/\[(\d+)\]/g, function (m0, i) { var d = item.drops[+i]; return d ? d.choices[d.answer] : ""; })); }
        return esc(item.choices[item.answer]);
      }
      if (item.type === "sort") { return item.bins.map(function (b) { return "<b>" + esc(b.label || b.id) + ":</b> " + esc(item.cards.filter(function (c) { return c.bin === b.id; }).map(function (c) { return c.t; }).join(", ")); }).join("<br>"); }
      if (item.type === "tiles") { return esc(item.slots.map(function (s) { return s.answer; }).join(" ")); }
      if (item.type === "paragraph") {
        return item.parts.map(function (p) { if (p.id) { var c = D.byId(p.id); return c ? M.cleanHtml(M.parse(c.ans)) : ""; } return esc(p.text || ""); }).join(" ");
      }
    } catch (e) { warn(e, "answer text"); }
    return "";
  }
  function fixView(item) {
    var wrap = h("div", { class: "sx-fix" }), html = plainAnswerHtml(item), shown = false;
    if (html) { wrap.appendChild(h("p", { class: "sx-clean" }, h("span", { class: "sx-clean-lab" }, "Correct: "), h("span", { class: "sx-clean-txt", html: html }))); }
    var m = h("div", { class: "sx-fix-ed" });
    try {
      if ((item.type === "edit" || item.type === "combine") && window.SX_EDITOR && typeof window.SX_EDITOR.create === "function") {
        wrap.appendChild(m);
        var ed = window.SX_EDITOR.create(m, { item: item, tools: "full", onChange: function () {} });
        ed.showFix(M.puzzle(item).target);
        if (ed.lock) { ed.lock(); }
        shown = true;
      } else if (item.type !== "edit" && item.type !== "combine" && window.SX_WIDGETS && typeof window.SX_WIDGETS.create === "function") {
        wrap.appendChild(m);
        var w = window.SX_WIDGETS.create(m, item, { onChange: function () {} });
        w.showFix(); if (w.lock) { w.lock(); }
        shown = true;
      }
    } catch (e) { warn(e, "showFix"); }
    if (!shown && m.parentNode) { wrap.removeChild(m); }
    return wrap;
  }
  function bySecOf(answers) {
    var o = {};
    answers.forEach(function (a) { var sec = a.sec === "8.8" ? "8.6" : a.sec; if (!sec) { return; } o[sec] = o[sec] || { clean: 0, total: 0 }; o[sec].total += 1; if (a.firstCorrect) { o[sec].clean += 1; } });
    return o;
  }
  function mergeSections(by) {
    var o = {};
    Object.keys(isObj(by) ? by : {}).forEach(function (k) {
      var sec = k === "8.8" ? "8.6" : k, v = by[k] || {};
      o[sec] = o[sec] || { clean: 0, total: 0 };
      o[sec].clean += +v.clean || 0; o[sec].total += +v.total || 0;
    });
    return o;
  }
  function resultsNode(entry, o) {
    o = o || {};
    var by = mergeSections(entry.bySection), missedItems = entry.missed.map(function (id) { return D.byId(id); }).filter(Boolean);
    var secs = D.SECTIONS.filter(function (s) { return by[s.id] && by[s.id].total > 0; });
    var list = h("ul", { class: "sx-secs" }, secs.map(function (s) {
      var v = by[s.id], okAll = v.clean === v.total, pct = Math.round(v.clean / v.total * 100);
      return h("li", { class: "sx-sec" + (okAll ? " is-all" : "") },
        h("div", { class: "sx-sec-head" }, h("span", { class: "sx-sec-mark", "aria-hidden": "true" }, okAll ? "✓" : "◐"), h("b", null, s.id + " " + s.title), h("span", { class: "sx-sec-score" }, v.clean + " of " + v.total + (okAll ? " · all clean" : " · look again"))),
        h("div", { class: "sx-meter", "aria-hidden": "true" }, h("span", { style: "width:" + pct + "%" })));
    }));
    var misses = missedItems.map(function (it) {
      var fam = D.families()[it.family] || {}, why = it.why || fam.why || "";
      return h("li", { class: "sx-miss" },
        h("div", { class: "sx-miss-head" }, h("span", { class: "sx-tag" }, "Section " + (it.sec === "8.8" ? "8.6" : it.sec)), h("span", { class: "sx-miss-skill" }, (D.skill(it.skill) || {}).label || "")),
        h("p", { class: "sx-miss-q" }, it.prompt || ""), fixView(it),
        it.ask && it.ask.choices && it.ask.choices[it.ask.answer] != null ? h("p", { class: "sx-clean sx-ask-ans" }, h("span", { class: "sx-clean-lab" }, (it.ask.label || "Answer") + ": "), h("b", null, String(it.ask.choices[it.ask.answer]))) : null, why ? h("p", { class: "sx-why" }, h("b", null, "Why: "), why) : null);
    });
    return [h("section", { class: "sx-card sx-results", "aria-labelledby": "sx-res-h" },
      h("h2", { id: "sx-res-h", tabindex: "-1" }, o.title || "Big Run results"),
      h("p", { class: "sx-big" }, entry.clean + " of " + entry.total, h("small", null, " right on the first try (" + entry.pct + "%)")),
      h("p", { class: "sx-muted" }, "Practice, not your teacher's test. This number is just for you."),
      h("div", { class: "sx-meter sx-meter-lg", role: "img", "aria-label": entry.pct + " percent right on the first try" }, h("span", { style: "width:" + entry.pct + "%" })),
      o.actions || null),
      secs.length ? h("section", { class: "sx-card", "aria-labelledby": "sx-secs-h" }, h("h2", { id: "sx-secs-h" }, "By section"), list) : null,
      missedItems.length ? h("section", { class: "sx-card", "aria-labelledby": "sx-miss-h" }, h("h2", { id: "sx-miss-h" }, plural(missedItems.length, "question to fix", "questions to fix")),
        h("p", { class: "sx-muted" }, "Here is each one with the marks that were needed, circled."), h("ol", { class: "sx-misses" }, misses))
        : h("section", { class: "sx-card sx-center" }, h("h2", null, "Nothing to fix"), h("p", { class: "sx-muted" }, "Every question was right on the first try."))];
  }
  function recordRun(entry) {
    save(function (x) {
      x.tests = x.tests.concat([entry]).slice(-12);
      x.missed = D.shell.missedAfterRun(x.missed, entry.missed);
      if (entry.missed.length) { delete x.runs.fix; }
      x.formNext = entry.form === "A" ? "B" : "A";
    });
  }
  function testEntry(s, form) {
    var sr = eng("scoreRun", [s.answers], null);
    var first = s.answers.filter(function (a) { return a.firstCorrect; }).length;
    var total = s.answers.length || s.total;
    var by = isObj(sr) && isObj(sr.bySection) ? sr.bySection : bySecOf(s.answers);
    return { at: Date.now(), form: form === "B" ? "B" : "A", total: total, clean: first, pct: total ? Math.round(first / total * 100) : 0, missed: s.missed.slice(0, 40), bySection: by };
  }
  function resultsActions(entry, comp, r) {
    var btns = [], next = comp && comp.next;
    if (entry.missed.length) {
      var planned = comp && comp.pl && next && next.href.indexOf("#fix") === 0;
      btns.push(h("a", { class: "qk-btn qk-btn-primary", href: planned ? next.href : "#fix" }, "Fix My Misses →"));
    } else if (next) { btns.push(h("a", { class: "qk-btn qk-btn-primary", href: next.href }, "Next: " + next.label + " →")); }
    else { btns.push(h("a", { class: "qk-btn qk-btn-primary", href: suggestNext().href }, "Next: " + suggestNext().label + " →")); }
    btns.push(h("a", { class: "qk-btn qk-btn-ghost", href: comp && comp.pl ? (comp.pl.kind === "short" ? "#plan/short" : "#plan") : "#home" }, comp && comp.pl ? "Back to the plan" : "Train map"));
    return h("div", { class: "qk-row sx-actions" }, btns);
  }

  function bigrunScreen(r) {
    var d = get();
    if (r.arg === "results") {
      var last = d.tests[d.tests.length - 1];
      if (last) {
        var bk = { href: "#bigrun", label: "← Big Run" };
        show([h("div", { class: "sx-frame" }, bar(bk, "Big Run results"), resultsNode(last, { title: "Last Big Run (Form " + last.form + ")", actions: h("div", { class: "qk-row sx-actions" }, h("a", { class: "qk-btn qk-btn-primary", href: last.missed.length ? "#fix" : "#bigrun" }, last.missed.length ? "Fix My Misses →" : "Back to the Big Run")) }))], "Big Run results", { screen: "bigrun" });
        return;
      }
    }
    var form = d.formNext;
    runScreen(r, {
      title: "The Big Run", mode: "test",
      build: function () { var f = get().formNext; return { ids: build("test", { form: f }), form: f }; },
      emptyTitle: "The Big Run is still being packed", emptyText: "Try the Mini Run for now. It uses test-style questions too.", emptyHref: "#mini", emptyLabel: "Try the Mini Run",
      intro: function (start) {
        var t = get().tests, bestPct = t.reduce(function (a, x) { return Math.max(a, x.pct); }, 0), lastT = t[t.length - 1];
        return [card("sx-bigrun-h", [
          h("div", { class: "sx-card-head" }, icon("bigrun", "sx-ico-lg"), h("h2", { id: "sx-bigrun-h" }, "The Big Run · Form " + form)),
          h("p", null, D.EXAM.total + " questions in chapter order, like a chapter review. One pass. You can change an answer until you tap Next."),
          h("ul", { class: "sx-bullets" }, h("li", null, "No hints and no feedback until the end."), h("li", null, "Then you see every miss with the fix circled."), h("li", null, "Your score is just for you. Practice, not your teacher's test.")),
          t.length ? h("p", { class: "sx-stats" }, h("span", null, "Best ", h("b", null, bestPct + "%")), h("span", null, "Last ", h("b", null, lastT.pct + "%")), h("span", null, "Runs ", h("b", null, String(t.length)))) : null,
          h("div", { class: "qk-row" }, h("button", { type: "button", class: "qk-btn qk-btn-primary sx-start", onclick: start }, "Start the Big Run →"),
            t.length ? h("a", { class: "qk-btn qk-btn-ghost", href: "#bigrun/results" }, "See my last results") : null)])];
      },
      after: function (s, c) {
        var entry = testEntry(s, c.form || form);
        recordRun(entry);
        try { if (window.StudyQuest && window.StudyQuest.record) { window.StudyQuest.record("sentence-express", entry.pct); } } catch (e) { warn(e, "record"); }
        var comp = completeRoute(c.r);
        return resultsNode(entry, { actions: resultsActions(entry, comp, c.r) });
      }
    });
  }

  function miniAfter(s, c) {
    var entry = testEntry(s, "A"), comp = completeRoute(c.r);
    return resultsNode(entry, { title: "Mini Run results", actions: resultsActions(entry, comp, c.r) });
  }

  /* ---------- the other run routes ---------- */
  function runRoute(r) {
    var name = r.name, plan = inPlan(r);
    var skills = ranked().slice(0, 4);
    if (name === "scout") {
      return runScreen(r, { title: "Scout Run", mode: "scout", build: function () { return { ids: build("scout", {}) }; },
        after: function (s, c) {
          var top = ranked().slice(0, 2).map(function (id) { return D.skill(id).car; });
          var note = "No score. These are clues. Your first stops: " + (top.length ? top.join(" and ") : "the Clause Yard") + ".";
          return [finishNode({ title: "Scout done. The map is ready.", noScore: true, points: c.state.earned, note: note }, c.r, completeRoute(c.r))];
        } });
    }
    if (name === "check") {
      var m = D.mission(r.arg);
      return runScreen(r, { title: titleFor("check", r.arg), mode: "check", build: function () { return { ids: build("check", { skills: m.skills }) }; },
        after: function (s, c) {
          var locked = m.skills.every(function (id) { var st = skillInfo(id).state; return st === "tonight" || st === "in"; });
          var note = locked ? "The train departs. Every car in " + m.title + " is locked for tonight." : "Some cars are still loading. They will come around again, and that is how they lock.";
          return [simpleSummary(s, c.state, locked ? "Train departs!" : "Almost ready to roll", note, { r: c.r, comp: completeRoute(c.r), extra: statesList(m.skills), carState: locked ? "tonight" : "practicing" })];
        } });
    }
    if (name === "car") {
      var sk = D.skill(r.arg);
      return runScreen(r, { title: titleFor("car", r.arg), mode: "practice", build: function () { return { ids: build("car", { skills: [sk.id] }) }; },
        after: function (s, c) {
          var st = skillInfo(sk.id);
          return [simpleSummary(s, c.state, "Car round done", "The " + sk.car + " car is now: " + st.label + ".", { r: c.r, comp: completeRoute(c.r), extra: [statesList([sk.id]), h("p", null, h("a", { href: "#rules" }, "Read the rule for this car"))], carState: st.state })];
        } });
    }
    if (name === "fix") {
      if (!get().missed.length) {
        clearRun("fix");
        var comp0 = completeRoute(r), bk0 = backFor(r);
        show([h("div", { class: "sx-frame" }, bar(bk0, "Fix My Misses"), finishNode({ title: "Nothing to fix", noScore: true, note: "No misses are waiting. The yard is clear." }, r, comp0))], "Fix My Misses", { screen: "fix" });
        return null;
      }
      return runScreen(r, { title: "Fix My Misses", mode: "fix", build: function () { return { ids: build("fix", { missed: get().missed.slice(-12).reverse() }) }; },
        after: function (s, c) {
          var left = get().missed.length;
          var more = left ? h("div", { class: "qk-row" },
            h("button", { type: "button", class: "qk-btn qk-btn-ghost", onclick: route }, "Fix more misses (" + left + " left)")) : null;
          return [simpleSummary(s, c.state, left ? "Fix round done" : "Misses fixed",
            "Every fix helps the rule stick. Your Big Run score stays the same.",
            { r: c.r, comp: completeRoute(c.r), noScore: true, extra: more })];
        } });
    }
    if (name === "top") {
      return runScreen(r, { title: "Top four skills", mode: "practice", build: function () { return { ids: build("top", {}) }; },
        after: function (s, c) { return [simpleSummary(s, c.state, "Top four done", "These four matter most for you. Your cars are updated.", { r: c.r, comp: completeRoute(c.r), extra: statesList(skills) })]; } });
    }
    if (name === "mini") {
      return runScreen(r, { title: "Mini Run", mode: "test", build: function () { return { ids: build("mini", {}) }; }, after: miniAfter });
    }
    if (name === "night") { return nightScreen(r); }
    if (name === "sunrise" || name === "doorway") {
      var isDoor = name === "doorway";
      return runScreen(r, { title: isDoor ? "The Doorway" : "Sunrise Run", mode: name, theme: "sunrise",
        build: function () { return { ids: build(name, { missed: morningIds() }) }; },
        after: function (s, c) {
          var comp = completeRoute(c.r);
          return [simpleSummary(s, c.state, isDoor ? "Ready for the door" : "Sunrise! You are ready", isDoor ? "Take a breath. You know this yard." : "You made it to morning. One last look at your pocket card.", { r: c.r, comp: comp, noScore: false, extra: pocketCard(), carState: "in" })];
        } });
    }
    return null;
  }
  function nightScreen(r) {
    runScreen(r, { title: "Night Check", mode: "night", theme: "night", build: function () { var ids = build("night", { missed: morningIds() }); return { ids: ids.slice(0, 6) }; },
      emptyTitle: "The yard is quiet", emptyText: "Nothing left to check tonight. Sleep helps your memory. Lights out.",
      after: function (s, c) {
        completeRoute(c.r);
        var states = D.SKILLS.reduce(function (a, sk) { var st = skillInfo(sk.id).state; a[st] = (a[st] || 0) + 1; return a; }, {});
        var line = (states.tonight || 0) + (states["in"] || 0) + " of " + D.SKILLS.length + " cars are locked.";
        return [h("section", { class: "sx-card sx-finish is-calm", "aria-labelledby": "sx-fin-h" },
          h("div", { class: "sx-moon", "aria-hidden": "true", html: ART.icon("night") }),
          h("h2", { id: "sx-fin-h", tabindex: "-1" }, "Yard closed."),
          h("p", { class: "sx-calm" }, "Sleep helps your memory. Lights out."),
          h("p", { class: "sx-muted" }, line + (c.state.earned ? " +" + c.state.earned + " points tonight." : "")),
          h("div", { class: "qk-row sx-actions" }, h("a", { class: "qk-btn qk-btn-ghost", href: "#home" }, "See the train map")))];
      } });
  }

  /* ---------- pocket card ---------- */
  function pocketCard() {
    var traps = ranked().slice(0, 3);
    return h("section", { class: "sx-pocket", "aria-labelledby": "sx-pocket-h" },
      h("h3", { id: "sx-pocket-h" }, icon("pocket"), " Pocket card"),
      h("p", { class: "sx-pocket-lab" }, "The nine hitches"),
      h("ul", { class: "sx-nine", "aria-label": "The nine hitch words" }, [["when", "whenever", "while"], ["before", "after", "until"], ["as", "once", "since"]].map(function (g) {
        return h("li", null, g.map(function (w) { return h("b", null, w); }));
      })),
      h("p", { class: "sx-pocket-q" }, "Can both sides stand alone?"),
      h("p", { class: "sx-pocket-lab" }, "Your top 3 traps"),
      h("ol", { class: "sx-traps" }, traps.map(function (id) { return h("li", null, TRAPS[id] || ""); })),
      h("p", { class: "sx-pocket-end" }, "Underline long titles on paper; commas and periods go inside closing quotes."));
  }

  /* ---------- break ---------- */
  function breakScreen(r) {
    var d = get(), now = Date.now(), start = d.breakStart;
    if (!start || start > now + 5000 || now - start > BREAK_MS + 20 * 60000) { start = now; save(function (x) { x.breakStart = start; }); }
    var end = start + BREAK_MS, announced = false, asked = false, bk = backFor(r);
    var clock = h("div", { class: "sx-clock", "aria-hidden": "true" }, "5:00");
    var status = h("p", { class: "sx-break-status", "aria-live": "polite" }, "Come back at " + fmtTime(end) + ".");
    var note = h("p", { class: "sx-muted", "aria-live": "polite", style: "min-height:1.5em" });
    function rem() { return Math.max(0, end - Date.now()); }
    function tick() {
      var left = rem(); clock.textContent = mmss(left);
      if (left === 0 && !announced) { announced = true; status.textContent = "Break complete. Come back when you are ready."; QK.announce("Break complete. Come back when you are ready."); }
    }
    var back = h("button", { type: "button", class: "qk-btn qk-btn-primary", onclick: function () {
      if (rem() > 0 && !asked) { asked = true; note.textContent = "Still " + mmss(rem()) + " left. The break helps your memory. Tap again if you are really ready."; return; }
      var full = rem() === 0;
      save(function (x) { x.breakStart = null; });
      if (full) { award(5, "Real break"); }
      var comp = completeRoute(r);
      location.hash = comp.next ? comp.next.href.slice(1) : (comp.pl ? (comp.pl.kind === "short" ? "plan/short" : "plan") : "home");
    } }, "I'm back →");
    show([h("div", { class: "sx-frame" }, bar(bk, "Real break"),
      h("section", { class: "sx-card sx-break" }, h("div", { class: "sx-moon", "aria-hidden": "true", html: ART.icon("break") }), h("h2", null, "Screen down for 5 minutes"), clock,
        h("p", { class: "qk-sr" }, "Break timer running. Come back at " + fmtTime(end)), status,
        h("ul", { class: "sx-ideas", "aria-label": "Ideas" }, h("li", null, "Stretch"), h("li", null, "Drink some water"), h("li", null, "Look out a window")),
        h("p", null, "Your brain keeps working while you rest."), note, h("div", { class: "qk-row sx-actions" }, back)))], "Real break", { screen: "break", theme: "night" });
    tick();
    timers.push(setInterval(tick, 1000));
    var vis = function () { if (!document.hidden) { tick(); } };
    document.addEventListener("visibilitychange", vis);
    cur = { destroy: function () { document.removeEventListener("visibilitychange", vis); } };
  }

  /* ---------- pencil round ---------- */
  function pencilPick() {
    var out = [], used = {}, order = ranked().filter(function (id) { return id !== "series-job"; }), i, list;
    for (i = 0; i < order.length && out.length < 3; i++) {
      list = QK.shuffle(D.bySkill(order[i], "p").filter(function (it) { try { return it.type === "edit" && !M.puzzle(it).needsNothing; } catch (e) { return false; } }));
      if (list.length && !used[list[0].id]) { used[list[0].id] = 1; out.push(list[0].id); }
    }
    return out;
  }
  function pencilScreen(r) {
    var key = "pencil", bk = backFor(r), state = { earned: 0 }, run = get().runs[key], ids, prog;
    if (run && run.ids.length) { ids = run.ids; prog = run.obj || {}; } else { ids = pencilPick(); prog = { step: 1, got: {} }; save(function (x) { x.runs[key] = { key: key, ids: ids, mode: "pencil", form: null, obj: prog }; }); }
    var items = ids.map(function (id) { return D.byId(id); }).filter(Boolean);
    var step = prog.step === 2 ? 2 : 1, got = isObj(prog.got) ? prog.got : {};
    function persist() { save(function (x) { if (x.runs[key]) { x.runs[key].obj = { step: step, got: got }; } }); }
    var frame = h("div", { class: "sx-frame" }, bar(bk, "Pencil Round")), body = h("div", null);
    frame.appendChild(body);
    function paint() {
      if (!items.length) {
        setKids(body, panelFallback("Pencil sentences are not ready yet.", "Pencil Round is still warming up")); return;
      }
      if (step === 1) {
        setKids(body, card("sx-pen-h", [h("div", { class: "sx-card-head" }, icon("pencil", "sx-ico-lg"), h("h2", { id: "sx-pen-h" }, "Copy these onto paper")),
          h("p", null, "Use a real pencil. Copy each sentence, then fix it: add every capital, end mark, comma, apostrophe, quotation mark, and short form it needs. Underline long titles."),
          h("ol", { class: "sx-paper-list" }, items.map(function (it) {
            var task = (it.prompt || "").replace(" If not, stamp No marks needed.", "");
            return h("li", null, h("span", { class: "sx-muted sx-paper-task" }, task),
              h("span", { class: "sx-paper", html: M.cleanHtml(M.puzzle(it).start) }),
              it.ask ? h("span", { class: "sx-muted sx-paper-task" }, it.ask.label + " (write one): " + it.ask.choices.join(", ")) : null);
          })),
          h("div", { class: "qk-row" }, h("button", { type: "button", class: "qk-btn qk-btn-primary", onclick: function () { step = 2; persist(); paint(); focusId("sx-pen2-h"); } }, "I fixed all three. Show the answers →"))]));
      } else {
        setKids(body, card("sx-pen2-h", [h("h2", { id: "sx-pen2-h", tabindex: "-1" }, "Check your paper"),
          h("p", { class: "sx-muted" }, "Tap what you got right. Be honest, it is just for you."),
          h("ol", { class: "sx-paper-list" }, items.map(function (it) {
            var fam = D.families()[it.family] || {}, why = it.why || fam.why || "", yes = got[it.id] === true, no = got[it.id] === false;
            function mark(v) { got[it.id] = v; persist(); paint(); }
            return h("li", null, h("span", { class: "sx-paper", html: M.cleanHtml(M.puzzle(it).target) }),
              it.ask ? h("p", { class: "sx-clean sx-ask-ans" }, it.ask.label + ": ", h("b", null, it.ask.choices[it.ask.answer])) : null,
              why ? h("p", { class: "sx-why" }, why) : null,
              h("div", { class: "sx-yesno", role: "group", "aria-label": "Did you get this one right?" },
                h("button", { type: "button", class: "qk-btn qk-btn-ghost", "aria-pressed": yes ? "true" : "false", onclick: function () { mark(true); } }, yes ? "✓ I got it right" : "I got it right"),
                h("button", { type: "button", class: "qk-btn qk-btn-ghost", "aria-pressed": no ? "true" : "false", onclick: function () { mark(false); } }, no ? "● Not yet" : "Not yet")));
          })),
          h("div", { class: "qk-row" }, h("button", { type: "button", class: "qk-btn qk-btn-primary", onclick: finish }, "Done →"))]));
      }
    }
    function finish() {
      var right = items.filter(function (it) { return got[it.id] === true; }).length;
      if (right) { award(right * 5, "Pencil round"); state.earned = right * 5; }
      clearRun(key);
      var comp = completeRoute(r);
      setKids(body, finishNode({ title: "Pencil round done", correct: right, total: items.length, points: state.earned, note: right === items.length ? "Real paper, real pencil: that is test practice." : "The ones you missed are good ones to look at again." }, r, comp));
      focusId("sx-fin-h");
    }
    show([frame], "Pencil Round", { screen: "pencil" });
    paint();
  }

  /* ---------- plan ---------- */
  function planScreen(r) {
    var kind = r.arg === "short" ? "short" : "plan", steps = stepsOf(kind), d = get(), nx = nextStepOf(kind), done = steps.filter(function (s) { return stepDone(s, d); }).length;
    var left = totalMinutes(steps.filter(function (s) { return !stepDone(s, d); }));
    var list = h("ol", { class: "sx-steps" });
    steps.forEach(function (s, idx) {
      var at = ticksOf(d, kind)[s.id], isCur = nx && nx.id === s.id;
      var any = s.queue.some(function (e, i) { return ticksOf(d, kind)[s.id + ":" + i]; });
      var label = at ? "Do it again" : (isCur && any ? "Continue" : "Start");
      var tick = h("button", { type: "button", class: "qk-btn qk-btn-ghost", "aria-pressed": at ? "true" : "false", onclick: function () {
        save(function (x) { var m = ticksOf(x, kind); if (m[s.id]) { delete m[s.id]; s.queue.forEach(function (e, i) { delete m[s.id + ":" + i]; }); } else { m[s.id] = Date.now(); } });
        planScreen(r);
        var again = appEl.querySelector('[data-step="' + s.id + '"] button'); if (again) { try { again.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
      } }, at ? "Undo tick" : "Mark done");
      list.appendChild(h("li", { class: "sx-step" + (at ? " is-done" : "") + (isCur ? " is-current" : ""), "data-step": s.id, "aria-current": isCur ? "step" : null },
        h("span", { class: "sx-step-num", "aria-hidden": "true" }, at ? "✓" : String(idx + 1)),
        h("div", { class: "sx-step-body" }, h("h3", null, s.title, h("small", null, " · " + s.minutes + " min")), h("p", null, s.text),
          at ? h("p", { class: "sx-done-at" }, "✓ Done" + (at > 1 ? " at " + fmtTime(at) : "")) : (isCur ? h("p", { class: "sx-now" }, "▶ Next up") : null)),
        h("div", { class: "sx-step-act" }, h("a", { class: "qk-btn " + (at ? "qk-btn-ghost" : "qk-btn-primary"), href: stepHref(s), onclick: function () { save(function (x) { ticksOf(x, kind).chosen = Date.now(); }); } }, label, at ? "" : " →"), tick)));
    });
    var other = kind === "short" ? { href: "#plan", label: "Show the full plan (52 min)" } : { href: "#plan/short", label: "Only 25 minutes?" };
    show([h("div", { class: "sx-frame" }, bar({ href: "#home", label: "← Train map" }, kind === "short" ? "The 25-minute route" : "Tonight's plan"),
      card("sx-plan-h", [h("h2", { id: "sx-plan-h" }, done + " of " + steps.length + " steps done · about " + left + " min left"),
        h("div", { class: "sx-meter sx-meter-lg", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(steps.length), "aria-valuenow": String(done), "aria-label": "Plan progress" }, h("span", { style: "width:" + Math.round(done / steps.length * 100) + "%" })),
        h("p", { class: "sx-muted" }, nx ? "Next: " + nx.title + ". You can stop and come back. Finished steps stay saved, and a round picks up where you left off." : "All done. Sleep helps your memory. Open the Sunrise Run in the morning."),
        h("p", { class: "sx-hint" }, "Start early tonight. Sleep helps your memory."),
        h("div", { class: "qk-row" }, h("a", { class: "qk-btn qk-btn-ghost", href: other.href }, other.label), nx ? null : h("a", { class: "qk-btn qk-btn-primary", href: "#sunrise" }, "Sunrise Run (morning)"))]),
      list)], kind === "short" ? "25-minute route" : "Tonight's plan", { screen: "plan" });
  }

  /* ---------- rule book ---------- */
  function rulesScreen() {
    var secs = D.SECTIONS.map(function (sec) {
      var skills = D.SKILLS.filter(function (s) { return s.sec === sec.id; });
      if (sec.id === "8.6") { skills = skills.concat([]); }
      return skills.length ? { sec: sec, skills: skills } : null;
    }).filter(Boolean);
    var nodes = [bar({ href: "#home", label: "← Train map" }, "Rule book"), h("p", { class: "sx-muted sx-intro" }, "One short card for each car. Read one, then practice it. Practice, not your teacher's test.")];
    secs.forEach(function (g) {
      g.skills.forEach(function (sk) {
        var rule = ruleFor(sk.id), st = skillInfo(sk.id);
        if (!rule) { return; }
        nodes.push(h("article", { class: "sx-card sx-rule", "aria-labelledby": "rule-" + sk.id },
          h("div", { class: "sx-rule-head" }, h("span", { class: "sx-tag" }, "Section " + sk.sec), h("span", { class: "sx-state-chip is-" + st.state }, STATE_GLYPH[st.state] + " " + st.label)),
          h("h2", { id: "rule-" + sk.id }, sk.label),
          h("ul", { class: "sx-rule-lines" }, rule.lines.map(function (l) { return h("li", null, l); })),
          h("div", { class: "sx-ex" }, h("span", { class: "sx-ex-lab" }, "Examples"), rule.examples.map(function (e) { return h("p", { html: e }); })),
          h("a", { class: "qk-btn qk-btn-ghost", href: "#car/" + sk.id }, "Practice the " + sk.car + " car →")));
      });
    });
    show([h("div", { class: "sx-frame" }, nodes)], "Rule book", { screen: "rules" });
  }

  /* ---------- home ---------- */
  function trainMap() {
    var counts = { "new": 0, practicing: 0, tonight: 0, "in": 0 };
    var cars = D.SKILLS.map(function (sk) {
      var s = skillInfo(sk.id); counts[s.state] += 1;
      return h("li", { class: "sx-car is-" + s.state }, h("a", { href: "#car/" + sk.id, "aria-label": sk.label + ": " + s.label + ". Tap to practice." },
        h("span", { class: "sx-car-art", "aria-hidden": "true", html: ART.car(s.state) }),
        h("b", { class: "sx-car-name" }, sk.car), h("span", { class: "sx-car-state" }, h("span", { "aria-hidden": "true" }, STATE_GLYPH[s.state] + " "), s.label)));
    });
    return card("sx-map-h", [
      h("div", { class: "sx-card-head" }, icon("engine", "sx-ico-lg"), h("div", null, h("h2", { id: "sx-map-h" }, "Your 15-car train"), h("p", { class: "sx-muted" }, "Tap a car to practice it. A car locks after two clean solo answers."))),
      h("ul", { class: "sx-train" }, cars),
      h("ul", { class: "sx-legend", "aria-label": "What the car shapes mean" },
        ["new", "practicing", "tonight", "in"].map(function (k) { return h("li", null, h("span", { "aria-hidden": "true" }, STATE_GLYPH[k] + " "), h("b", null, STATE_WORD[k]), " " + counts[k]); }))]);
  }
  function leadCard() {
    var kind = activeKind(), steps = stepsOf(kind), nx = nextStepOf(kind), d = get(), done = steps.filter(function (s) { return stepDone(s, d); }).length;
    var anyTick = steps.some(function (s) { return s.queue.some(function (e, i) { return ticksOf(d, kind)[s.id + ":" + i]; }); });
    var left = totalMinutes(steps.filter(function (s) { return !stepDone(s, d); })), title, text, label, link, hour = new Date().getHours();
    if (!nx) { title = "Tonight's plan is complete ✓"; text = "Sleep helps your memory. In the morning, open the Sunrise Run."; label = "Open the Sunrise Run"; link = "#sunrise"; }
    else if (done === 0 && !anyTick) { title = kind === "short" ? "Start here: the 25-minute route" : "Start here: tonight's plan"; text = steps.length + " short steps, about " + totalMinutes(steps) + " minutes" + (kind === "short" ? "." : ", with a real 5-minute break."); label = "Start tonight's plan"; link = stepHref(nx); }
    else { title = "Tonight's plan · " + done + " of " + steps.length + " done"; text = "Next: " + nx.title + " (" + nx.minutes + " min). About " + left + " minutes left."; label = "Continue: " + nx.title; link = stepHref(nx); }
    var late = hour >= 21 || hour < 5;
    return card("sx-lead-h", [icon("plan", "sx-ico-xl"),
      h("div", { class: "sx-lead-text" }, h("h2", { id: "sx-lead-h" }, title), h("p", { class: "sx-muted" }, text),
        h("p", { class: "sx-hint" }, late ? "It is getting late. The 25-minute route fits. Sleep helps your memory." : "Start early tonight. Sleep helps your memory.")),
      h("div", { class: "sx-lead-act" }, h("a", { class: "qk-btn qk-btn-primary sx-start", href: link, onclick: function () { if (nx) { save(function (x) { ticksOf(x, kind).chosen = Date.now(); }); } } }, label, " →"),
        h("a", { class: "qk-btn qk-btn-ghost", href: kind === "short" ? "#plan" : "#plan/short" }, kind === "short" ? "Switch to the full plan" : "Only 25 minutes?"),
        h("a", { class: "sx-link", href: kind === "short" ? "#plan/short" : "#plan" }, "See all the steps"))], "sx-lead");
  }
  function bigRunCard() {
    var d = get(), t = d.tests, last = t[t.length - 1], best = t.reduce(function (a, x) { return Math.max(a, x.pct); }, 0), next = d.formNext, running = d.runs.bigrun;
    return card("sx-big-h", [h("div", { class: "sx-card-head" }, icon("bigrun", "sx-ico-lg"), h("h2", { id: "sx-big-h" }, "The Big Run")),
      h("p", { class: "sx-muted" }, D.EXAM.total + " questions like a chapter review. Practice, not your teacher's test."),
      t.length ? h("p", { class: "sx-stats" }, h("span", null, "Best ", h("b", null, best + "%")), h("span", null, "Last ", h("b", null, last.pct + "%")), h("span", null, "Next form ", h("b", null, next))) : h("p", { class: "sx-muted" }, "Form " + next + " is up next. You will see your misses with the fix circled."),
      h("div", { class: "qk-row" }, h("a", { class: "qk-btn qk-btn-primary", href: href("bigrun", "", running && running.plan) }, running ? "Continue the Big Run" : "Start the Big Run"), t.length ? h("a", { class: "qk-btn qk-btn-ghost", href: "#bigrun/results" }, "Last results") : null)]);
  }
  function morningCards() {
    var a = card("sx-sun-h", [h("div", { class: "sx-card-head" }, icon("sunrise", "sx-ico-lg"), h("div", null, h("span", { class: "sx-tag" }, "Tomorrow morning"), h("h2", { id: "sx-sun-h" }, "Sunrise Run"))),
      h("p", { class: "sx-muted" }, "A fresh look at every car, about 5 minutes. Ends with your pocket card."), h("div", { class: "qk-row" }, h("a", { class: "qk-btn qk-btn-primary", href: "#sunrise" }, "Open the Sunrise Run"))], "sx-morning");
    var b = card("sx-door-h", [h("div", { class: "sx-card-head" }, icon("doorway", "sx-ico-lg"), h("h2", { id: "sx-door-h" }, "The Doorway")),
      h("p", { class: "sx-muted" }, "5 quick questions, about 2 minutes, just before you walk in."), h("div", { class: "qk-row" }, h("a", { class: "qk-btn qk-btn-ghost", href: "#doorway" }, "Open the Doorway"))], "sx-morning");
    return h("div", { class: "sx-cols" }, a, b);
  }
  function gamesCard() {
    var tiles = Object.keys(D.GAMES).map(function (id) {
      var g = D.GAMES[id], m = D.MISSIONS.filter(function (x) { return x.games.indexOf(id) >= 0; })[0];
      return h("a", { class: "sx-tile", href: href(id === "scout" ? "scout" : "g", id === "scout" ? "" : id) }, icon(id === "scout" ? "scout" : id), h("span", null, h("b", null, g.title), h("small", null, g.blurb), m ? h("small", { class: "sx-tile-m" }, m.title) : null));
    });
    return card("sx-games-h", [h("h2", { id: "sx-games-h" }, "All the games"), h("div", { class: "sx-grid" }, tiles)]);
  }
  function home() {
    show([
      h("header", { class: "sx-hero" }, h("div", { class: "sx-hero-text" }, h("span", { class: "qk-eyebrow" }, "Test " + D.META.testDay), h("h1", { tabindex: "-1" }, "Sentence Express"),
        h("p", null, "Night shift at the rail yard. You are the Yard Chief. A sentence-train leaves only when it is built right.")), h("div", { class: "sx-hero-art", html: ART.hero() })),
      leadCard(), trainMap(), bigRunCard(), morningCards(), gamesCard(),
      card("sx-rules-h", [h("div", { class: "sx-card-head" }, icon("rules", "sx-ico-lg"), h("h2", { id: "sx-rules-h" }, "Rule book")), h("p", { class: "sx-muted" }, "One short card for each car."), h("div", { class: "qk-row" }, h("a", { class: "qk-btn qk-btn-ghost", href: "#rules" }, "Open the rule book"))]),
      h("div", { class: "qk-row sx-extra" }, h("a", { class: "qk-btn qk-btn-ghost", href: "#top" }, "Top four skills"), h("a", { class: "qk-btn qk-btn-ghost", href: "#mini" }, "Mini Run"), h("a", { class: "qk-btn qk-btn-ghost", href: "#pencil" }, "Pencil Round"), h("a", { class: "qk-btn qk-btn-ghost", href: "#night" }, "Night Check"), h("a", { class: "qk-btn qk-btn-ghost", href: "#break" }, "Real break"))
    ], "Train map", { screen: "home" });
  }

  /* ---------- router ---------- */
  function parseHash() {
    var raw = (location.hash || "").replace(/^#/, ""), q = raw.split("?"), parts = q[0].split("/"), m = /(?:^|&)plan=([A-Za-z0-9-]+)/.exec(q[1] || "");
    return { name: parts[0] || "home", arg: parts[1] || "", plan: m && stepById(m[1]) ? m[1] : null };
  }
  var SIMPLE = { home: 1, plan: 1, scout: 1, bigrun: 1, fix: 1, top: 1, mini: 1, pencil: 1, night: 1, sunrise: 1, doorway: 1, "break": 1, rules: 1 };
  function route() {
    teardown();
    var r = parseHash();
    if (r.name === "g" && !(D.GAMES[r.arg] && r.arg !== "scout")) { r = { name: "home", arg: "", plan: null }; }
    else if (r.name === "check" && !D.mission(r.arg)) { r = { name: "home", arg: "", plan: null }; }
    else if (r.name === "car" && !D.skill(r.arg)) { r = { name: "home", arg: "", plan: null }; }
    else if (r.name !== "g" && r.name !== "check" && r.name !== "car" && !SIMPLE[r.name]) { r = { name: "home", arg: "", plan: null }; }
    try {
      if (r.name === "home") { home(); }
      else if (r.name === "plan") { planScreen(r); }
      else if (r.name === "g") { gameScreen(r); }
      else if (r.name === "bigrun") { bigrunScreen(r); }
      else if (r.name === "break") { breakScreen(r); }
      else if (r.name === "pencil") { pencilScreen(r); }
      else if (r.name === "rules") { rulesScreen(); }
      else { runRoute(r); }
    } catch (e) {
      warn(e, "route " + r.name);
      show([h("div", { class: "sx-frame" }, panelFallback("Your progress is saved.", "Something went wrong"))], "Oops", { screen: "error" });
    }
  }
  window.addEventListener("hashchange", route);
  route();
})();
