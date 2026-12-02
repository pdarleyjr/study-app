/* Sentence Express — sentence markup, puzzles and grading (pure; loads in Node with require()).
   Every edit item is ONE correct string. The puzzle is derived by removing the mark types listed in item.strip,
   so the answer key can never drift from the puzzle.

   Markup (plain ASCII):
     "          quotation mark (before a word = opening, after = closing)
     '          apostrophe (inside or at the end of a word)
     _A Title_  underlined range (italics if typed)
     {TV} {J.}  locked token: shown as is, nothing in it can change
     {Doctor>Dr.}  abbreviation target: puzzle shows the full word, answer is the abbreviation
     ^,  ^"     pre-inked mark: shown and locked
     /          line break (its own token)
   Marks after a word are an ORDERED list of , . ? ! " (so ," and ", are different answers). */
(function (root) {
  "use strict";

  var STRIP_TYPES = ["comma", "end", "apos", "caps", "quote", "underline", "abbr"];
  var END = { ".": true, "?": true, "!": true };
  var MARK = /^[,.?!"]$/;

  function isUpper(ch) { return ch !== ch.toLowerCase(); }

  function markType(m) { return m === '"' ? "quote" : m === "," ? "comma" : "end"; }

  /* ---------- parsing ---------- */
  function makeWord(over) {
    var w = { t: "", cap: false, apos: [], pre: [], post: [], u: false, lock: false, br: false, form: null,
      capLock: false, aposLock: false, uLock: false, formLock: false };
    Object.keys(over).forEach(function (k) { w[k] = over[k]; });
    return w;
  }

  function wordFromCore(core, token) {
    var letters = "", apos = [];
    for (var i = 0; i < core.length; i++) {
      if (core.charAt(i) === "'") { apos.push(letters.length); } else { letters += core.charAt(i); }
    }
    if (!letters) { throw new Error("empty word in token " + token); }
    if (/[A-Z]/.test(letters.slice(1))) { throw new Error("capital after the first letter needs {braces}: " + token); }
    return makeWord({ t: letters.toLowerCase(), cap: isUpper(letters.charAt(0)), apos: apos });
  }

  function parseToken(token, state) {
    var i = 0, pre = [], startU = false, endU = false, post = [], word;
    for (;;) {
      if (token.charAt(i) === "^" && token.charAt(i + 1) === '"') { pre.push({ m: '"', lock: true }); i += 2; }
      else if (token.charAt(i) === '"') { pre.push({ m: '"', lock: false }); i += 1; }
      else if (token.charAt(i) === "_") { startU = true; i += 1; }
      else { break; }
    }
    if (token.charAt(i) === "{") {
      var close = token.indexOf("}", i);
      if (close < 0) { throw new Error("unclosed { in " + token); }
      var inner = token.slice(i + 1, close);
      i = close + 1;
      if (inner.indexOf(">") >= 0) {
        var pair = inner.split(">");
        word = makeWord({ t: pair[0].toLowerCase(), cap: isUpper(pair[0].charAt(0)), form: { full: pair[0].toLowerCase(), short: pair[1], value: pair[1] } });
      } else {
        word = makeWord({ t: inner, lock: true });
      }
    } else {
      var m = /^[A-Za-z0-9$:'\-]+/.exec(token.slice(i));
      if (!m) { throw new Error("no word in token " + token); }
      word = wordFromCore(m[0], token);
      i += m[0].length;
    }
    while (i < token.length) {
      var c = token.charAt(i), lock = false;
      if (c === "_") { endU = true; i += 1; continue; }
      if (c === "^") { lock = true; i += 1; c = token.charAt(i); }
      if (!MARK.test(c)) { throw new Error("unexpected '" + c + "' in " + token); }
      post.push({ m: c, lock: lock });
      i += 1;
    }
    if (startU) { state.u = true; }
    word.u = state.u;
    if (endU) { state.u = false; }
    word.pre = pre;
    word.post = post;
    return word;
  }

  function parse(ans) {
    var state = { u: false }, br = false, words = [];
    String(ans).trim().split(/\s+/).forEach(function (token) {
      if (token === "/") { br = true; return; }
      var w = parseToken(token, state);
      w.br = br;
      br = false;
      words.push(w);
    });
    if (state.u) { throw new Error("underline never closed in: " + ans); }
    if (!words.length) { throw new Error("empty sentence"); }
    return words;
  }

  function copyMarks(list) { return list.map(function (x) { return { m: x.m, lock: x.lock }; }); }
  function copyWord(w) {
    var c = makeWord(w);
    c.apos = w.apos.slice();
    c.pre = copyMarks(w.pre);
    c.post = copyMarks(w.post);
    c.form = w.form ? { full: w.form.full, short: w.form.short, value: w.form.value } : null;
    return c;
  }
  function copy(words) { return words.map(copyWord); }

  /* ---------- puzzle ---------- */
  function stripWord(w, strip) {
    var s = copyWord(w);
    var has = function (k) { return strip.indexOf(k) >= 0; };
    if (!s.lock && !s.form) { if (has("caps")) { s.cap = false; } else { s.capLock = true; } }
    if (!s.lock) { if (has("apos")) { s.apos = []; } else { s.aposLock = true; } }
    if (has("underline")) { s.u = false; } else { s.uLock = true; }
    if (s.form) {
      if (has("abbr")) { s.form.value = null; if (has("caps")) { s.cap = false; } else { s.capLock = true; } }
      else { s.formLock = true; }
    }
    function keep(list) {
      return list.filter(function (x) { return x.lock || !has(markType(x.m)); })
        .map(function (x) { return { m: x.m, lock: true }; });
    }
    s.pre = keep(s.pre);
    s.post = keep(s.post);
    return s;
  }

  function toolsFor(strip) {
    var t = [];
    if (strip.indexOf("comma") >= 0) { t.push(","); }
    if (strip.indexOf("end") >= 0) { t.push(".", "?", "!"); }
    if (strip.indexOf("apos") >= 0) { t.push("apos"); }
    if (strip.indexOf("quote") >= 0) { t.push("open", "close"); }
    if (strip.indexOf("caps") >= 0) { t.push("cap"); }
    if (strip.indexOf("underline") >= 0) { t.push("under"); }
    if (strip.indexOf("abbr") >= 0) { t.push("abbr"); }
    return t;
  }

  var ALL_TOOLS = [",", ".", "?", "!", "apos", "open", "close", "cap", "under", "abbr"];

  function puzzle(item) {
    var target = parse(item.ans), strip = item.strip || [];
    var start = target.map(function (w) { return stripWord(w, strip); });
    var alts = (item.alt || []).map(parse);
    return { target: target, alts: alts, start: start, tools: toolsFor(strip), needsNothing: diff(start, target, null).length === 0 };
  }

  /* ---------- comparing ---------- */
  function abbrMatches(value, form, table) {
    if (value === form.short) { return true; }
    var row = table && table[form.full];
    if (!row) { return false; }
    return value === row.short || (row.accept || []).indexOf(value) >= 0;
  }

  function subtract(a, b) {
    var left = b.slice(), out = [];
    a.forEach(function (x) { var i = left.indexOf(x); if (i >= 0) { left.splice(i, 1); } else { out.push(x); } });
    return out;
  }

  /* Differences between a student's words and one target. Each error: { type, w }. */
  function diff(state, target, table) {
    var errors = [];
    function add(type, w) { errors.push({ type: type, w: w }); }
    for (var i = 0; i < target.length; i++) {
      var s = state[i], t = target[i];
      if (t.form) {
        if (!s.form || s.form.value === null || !abbrMatches(s.form.value, t.form, table)) {
          if (!(t.form.value === null && s.form && s.form.value === null)) { add("abbr", i); }
        }
        if (t.form.value === null && s.cap !== t.cap) { add(t.cap ? "cap-missing" : "cap-extra", i); }
      } else if (!t.lock && s.cap !== t.cap) { add(t.cap ? "cap-missing" : "cap-extra", i); }

      var am = subtract(t.apos, s.apos), ax = subtract(s.apos, t.apos);
      while (am.length && ax.length) { add("apos-spot", i); am.pop(); ax.pop(); }
      am.forEach(function () { add("apos-missing", i); });
      ax.forEach(function () { add("apos-extra", i); });

      if (s.u !== t.u) { add(t.u ? "under-missing" : "under-extra", i); }

      if (s.pre.length < t.pre.length) { add("quote-missing", i); }
      if (s.pre.length > t.pre.length) { add("quote-extra", i); }

      var sm = s.post.map(function (x) { return x.m; }), tm = t.post.map(function (x) { return x.m; });
      var miss = subtract(tm, sm), extra = subtract(sm, tm);
      var missEnd = miss.filter(function (m) { return END[m]; }), extraEnd = extra.filter(function (m) { return END[m]; });
      while (missEnd.length && extraEnd.length) {
        add("end-wrong", i);
        miss.splice(miss.indexOf(missEnd.pop()), 1);
        extra.splice(extra.indexOf(extraEnd.pop()), 1);
      }
      miss.forEach(function (m) { add(markType(m) + "-missing", i); });
      extra.forEach(function (m) { add(markType(m) + "-extra", i); });
      if (!subtract(tm, sm).length && !subtract(sm, tm).length && tm.join("") !== sm.join("")) { add("order", i); }
    }
    return errors;
  }

  /* An underlined title counts as ONE thing to fix, however many words it spans. */
  function countRuns(errors, type) {
    var prev = -2, n = 0;
    errors.filter(function (e) { return e.type === type; }).forEach(function (e) { if (e.w !== prev + 1) { n += 1; } prev = e.w; });
    return n;
  }

  function grade(item, state, table) {
    var p = puzzle(item), best = null;
    [p.target].concat(p.alts).forEach(function (target) {
      var errors = diff(state, target, table);
      if (!best || errors.length < best.errors.length) { best = { errors: errors, target: target }; }
    });
    var missing = 0, extra = 0, order = 0;
    best.errors.forEach(function (e) {
      if (e.type === "under-missing" || e.type === "under-extra") { return; }
      if (e.type === "end-wrong" || e.type === "apos-spot") { missing += 1; extra += 1; }
      else if (/-missing$/.test(e.type) || e.type === "abbr") { missing += 1; }
      else if (/-extra$/.test(e.type)) { extra += 1; }
      else if (e.type === "order") { order += 1; }
    });
    missing += countRuns(best.errors, "under-missing");
    extra += countRuns(best.errors, "under-extra");
    return { right: best.errors.length === 0, errors: best.errors, missing: missing, extra: extra, order: order, target: best.target };
  }

  /* ---------- worked-example ladder ---------- */
  /* The separate decisions between the blank puzzle and the answer, in reading order. */
  function decisions(item) {
    var p = puzzle(item), out = [];
    for (var i = 0; i < p.target.length; i++) {
      var s = p.start[i], t = p.target[i];
      if (t.pre.length > s.pre.length) { out.push({ kind: "pre", w: i }); }
      if (t.form && s.form.value === null) { out.push({ kind: "abbr", w: i }); }
      else if (!t.form && !t.lock && s.cap !== t.cap) { out.push({ kind: "cap", w: i }); }
      if (t.u && !s.u && !(i > 0 && p.target[i - 1].u && !p.start[i - 1].u)) {
        var end = i;
        while (end + 1 < p.target.length && p.target[end + 1].u) { end += 1; }
        out.push({ kind: "under", w: i, to: end });
      }
      subtract(t.apos, s.apos).forEach(function (k) { out.push({ kind: "apos", w: i, k: k }); });
      var have = s.post.map(function (x) { return x.m; });
      t.post.forEach(function (x, j) {
        var at = have.indexOf(x.m);
        if (at >= 0) { have.splice(at, 1); } else { out.push({ kind: "post", w: i, j: j, m: x.m }); }
      });
    }
    return out;
  }

  /* The puzzle with the first n decisions already made (n = 0 is blank, n = all is the answer). */
  function stateAfter(item, n) {
    var p = puzzle(item), list = decisions(item), words = copy(p.start), made = list.slice(0, n);
    var posts = {};
    made.forEach(function (d) {
      var w = words[d.w], t = p.target[d.w];
      if (d.kind === "pre") { w.pre = copyMarks(t.pre); }
      if (d.kind === "abbr") { w.form.value = t.form.value; }
      if (d.kind === "cap") { w.cap = t.cap; }
      if (d.kind === "apos") { w.apos = w.apos.concat([d.k]).sort(function (a, b) { return a - b; }); }
      if (d.kind === "under") { for (var i = d.w; i <= d.to; i++) { words[i].u = true; } }
      if (d.kind === "post") { posts[d.w] = (posts[d.w] || []).concat([d.j]); }
    });
    Object.keys(posts).forEach(function (key) {
      var i = Number(key), have = p.start[i].post.map(function (x) { return x.m; }), keep = [];
      p.target[i].post.forEach(function (x, j) {
        var at = have.indexOf(x.m);
        if (at >= 0) { have.splice(at, 1); keep.push({ m: x.m, lock: true }); }
        else if (posts[key].indexOf(j) >= 0) { keep.push({ m: x.m, lock: false }); }
      });
      words[i].post = keep;
    });
    return words;
  }

  /* ---------- display ---------- */
  function insert(letters, apos, ch) {
    var out = "";
    for (var i = 0; i <= letters.length; i++) {
      if (i > 0) { out += letters.charAt(i - 1); }
      apos.forEach(function (k) { if (k === i && i > 0) { out += ch; } });
    }
    return out;
  }

  /* The word's text without punctuation marks, as it should look on screen. */
  function wordText(w, aposChar) {
    var ch = aposChar || "’";
    if (w.lock) { return w.t; }
    if (w.form && w.form.value !== null) { return w.form.value; }
    var letters = w.cap ? w.t.charAt(0).toUpperCase() + w.t.slice(1) : w.t;
    return insert(letters, w.apos, ch);
  }

  function markText(m, side) { return m === '"' ? (side === "pre" ? "“" : "”") : m; }

  function fullWord(w) {
    return w.pre.map(function (x) { return markText(x.m, "pre"); }).join("") + wordText(w) +
      w.post.map(function (x) { return markText(x.m, "post"); }).join("");
  }

  /* "Clean copy": the sentence as it would look on paper (plain text; lines split by \n). */
  function cleanText(words) {
    return words.map(function (w, i) { return (i === 0 ? "" : w.br ? "\n" : " ") + fullWord(w); }).join("");
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; });
  }

  /* Same as cleanText but safe HTML, with underlined titles in <u> and line breaks as <br>. */
  function cleanHtml(words) {
    var html = "", open = false;
    words.forEach(function (w, i) {
      var gap = i === 0 ? "" : w.br ? "<br>" : " ";
      if (open && !w.u) { html += "</u>"; open = false; }
      html += gap;
      var pre = w.pre.map(function (x) { return markText(x.m, "pre"); }).join("");
      html += escapeHtml(pre);
      if (!open && w.u) { html += "<u>"; open = true; }
      html += escapeHtml(wordText(w));
      if (open && !(words[i + 1] && words[i + 1].u && !words[i + 1].br)) { html += "</u>"; open = false; }
      html += escapeHtml(w.post.map(function (x) { return markText(x.m, "post"); }).join(""));
    });
    return html;
  }

  /* Plain words for non-edit items (tap and paint index into these). */
  function plainWords(ans) { return parse(ans).map(fullWord); }

  var SX_MARKUP = {
    STRIP_TYPES: STRIP_TYPES, ALL_TOOLS: ALL_TOOLS, parse: parse, copy: copy, puzzle: puzzle, diff: diff, grade: grade,
    decisions: decisions, stateAfter: stateAfter, wordText: wordText, fullWord: fullWord, cleanText: cleanText,
    cleanHtml: cleanHtml, plainWords: plainWords, markType: markType, toolsFor: toolsFor
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = SX_MARKUP; } else { root.SX_MARKUP = SX_MARKUP; }
})(typeof window !== "undefined" ? window : this);
