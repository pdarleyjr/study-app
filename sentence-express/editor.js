/* Sentence Express — the Send-It Editor (window.SX_EDITOR).
   A sentence is a row of word tiles with a FIXED slot before the first word and after every word.
   Tap a tool, then a slot or a word. Tap only (no typing), so iPad autocorrect cannot answer for him.
   Contract: docs/sentence-express-contract.md section 3.
   SX_EDITOR.create(mount, {item, tools:"auto"|"full", state?, onChange}) ->
     {getState, setState, reset, touched, stamped, isReady, showFix, hideFix, lock, destroy, ...} */
(function (root) {
  "use strict";

  var TOOL_INFO = {
    ",": { glyph: ",", label: "comma", aria: "Comma", help: "Comma: tap a slot between words." },
    ".": { glyph: ".", label: "period", aria: "Period", help: "Period: tap the slot after the last word of the sentence." },
    "?": { glyph: "?", label: "question", aria: "Question mark", help: "Question mark: tap the slot after the last word." },
    "!": { glyph: "!", label: "exclaim", aria: "Exclamation mark", help: "Exclamation mark: tap the slot after the last word." },
    apos: { glyph: "’", label: "apostrophe", aria: "Apostrophe", help: "Apostrophe: tap a word, then tap the exact gap where it goes." },
    open: { glyph: "“", label: "open quote", aria: "Open quotation mark", help: "Open quote: tap the slot just before the first spoken word." },
    close: { glyph: "”", label: "close quote", aria: "Close quotation mark", help: "Close quote: tap the slot right after the last spoken word." },
    cap: { glyph: "Aa", label: "capital", aria: "Capital letter", help: "Aa: tap a word to flip its first letter between small and capital." },
    under: { glyph: "U", label: "underline", aria: "Underline", help: "Underline: tap the first word of the title, then tap the last word." },
    abbr: { glyph: "Abbr", label: "short form", aria: "Short form (abbreviation)", help: "Abbr: tap a word to pick its short form." },
    erase: { glyph: "✕", label: "eraser", aria: "Eraser", help: "Eraser: tap a slot or a word to clear what you placed." }
  };
  var SLOT_TOOLS = { ",": 1, ".": 1, "?": 1, "!": 1, open: 1, close: 1 };
  var END = { ".": 1, "?": 1, "!": 1 };
  var MARK_NAME = { ",": "comma", ".": "period", "?": "question mark", "!": "exclamation mark" };

  function markName(m, side) { return m === '"' ? (side === "pre" ? "opening quote" : "closing quote") : MARK_NAME[m]; }
  function markGlyph(m, side) { return m === '"' ? (side === "pre" ? "“" : "”") : m; }
  function indexOfMark(list, m, unlockedOnly) {
    for (var i = 0; i < list.length; i++) { if (list[i].m === m && (!unlockedOnly || !list[i].lock)) { return i; } }
    return -1;
  }
  function subtract(a, b) {
    var left = b.slice(), out = [];
    a.forEach(function (x) { var i = left.indexOf(x); if (i >= 0) { left.splice(i, 1); } else { out.push(x); } });
    return out;
  }
  function sameWords(M, a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  function create(mount, opts) {
    opts = opts || {};
    var QK = root.QuestKit, M = root.SX_MARKUP, D = root.SX_DATA, h = QK.h;
    var item = opts.item;
    var table = D && D.ABBR;
    var puz = M.puzzle(item);
    var start = puz.start;
    var baseline = M.copy(opts.state || start);
    var words = M.copy(baseline);
    var n = words.length;
    var full = opts.tools === "full";
    var toolIds = (full ? M.ALL_TOOLS : puz.tools).slice();
    if (!toolIds.length) { toolIds = M.ALL_TOOLS.slice(); }
    toolIds.push("erase");

    var cur = null, dirty = false, stamped = false, locked = false, destroyed = false;
    var pendU = null, panelKind = null, zoomIdx = -1, timers = [];
    var slotEls = [], wordEls = [], toolEls = {};
    var reduced = QK.reducedMotion();

    /* ---------- skeleton ---------- */
    var root_ = h("div", { class: "sx-ed" + (full ? " is-full" : "") });
    var tray = h("div", { class: "sx-tray", role: "toolbar", "aria-label": "Editing tools" });
    toolIds.forEach(function (id) {
      var info = TOOL_INFO[id];
      var b = h("button", { type: "button", class: "sx-tool sx-tool-" + id.replace(/[^a-z]/g, "c") + (id === "erase" ? " is-erase" : ""), "aria-pressed": "false", "aria-label": info.aria + " tool", "data-tool": id,
        onclick: function () { pickTool(id); } },
        h("span", { class: "sx-tool-g", "aria-hidden": "true" }, info.glyph), h("span", { class: "sx-tool-l", "aria-hidden": "true" }, info.label));
      toolEls[id] = b;
      tray.appendChild(b);
    });
    var sweep = full ? h("p", { class: "sx-sweep" }, h("span", { class: "sx-sweep-k" }, "Sweep the sentence: "),
      h("b", null, "Start"), " (capitals) · ", h("b", null, "Middle"), " (commas, apostrophes, quotes) · ", h("b", null, "End"), " (end mark)") : null;
    var helpEl = h("p", { class: "sx-ed-help" });
    var board = h("div", { class: "sx-board", role: "group", "aria-label": "Sentence. Slots sit before the first word and after each word." });
    var stampBadge = h("div", { class: "sx-stamp-badge", "aria-hidden": "true", hidden: true }, "NO MARKS NEEDED");
    var panelHost = h("div", { class: "sx-panel-host" });
    var msgEl = h("p", { class: "sx-ed-msg", role: "status", "aria-live": "polite" });
    var stampBtn = h("button", { type: "button", class: "sx-stamp", "aria-pressed": "false", onclick: toggleStamp },
      h("span", { class: "sx-stamp-ic", "aria-hidden": "true" }, "✓"), h("span", null, "No marks needed"));
    var cleanT = h("span", { class: "sx-clean-t" });
    var clean = h("div", { class: "sx-clean", role: "group", "aria-label": "Clean copy of your sentence" },
      h("span", { class: "sx-clean-k" }, "On paper"), cleanT);
    var fixEl = h("div", { class: "sx-fix", hidden: true, role: "group", "aria-label": "The fixed sentence" });
    root_.appendChild(tray);
    if (sweep) { root_.appendChild(sweep); }
    root_.appendChild(helpEl);
    root_.appendChild(h("div", { class: "sx-board-wrap" }, board, stampBadge));
    root_.appendChild(panelHost);
    root_.appendChild(msgEl);
    root_.appendChild(h("div", { class: "sx-ed-row" }, stampBtn));
    root_.appendChild(clean);
    root_.appendChild(fixEl);

    /* ---------- board (built once; painted in place) ---------- */
    function addSlot(s) {
      var el = h("button", { type: "button", class: "sx-slot", "data-s": s, onclick: function () { onSlot(s); } });
      slotEls[s] = el;
      board.appendChild(el);
    }
    addSlot(0);
    for (var i = 0; i < n; i++) {
      (function (i) {
        if (words[i].br) { board.appendChild(h("span", { class: "sx-br", "aria-hidden": "true" })); }
        var el = h("button", { type: "button", class: "sx-w", "data-i": i, onclick: function () { onWord(i); } });
        wordEls[i] = el;
        board.appendChild(el);
        addSlot(i + 1);
      })(i);
    }
    board.addEventListener("keydown", function (e) {
      var k = e.key;
      if (k !== "ArrowRight" && k !== "ArrowLeft" && k !== "Home" && k !== "End") { return; }
      var list = [].slice.call(board.querySelectorAll("button"));
      var at = list.indexOf(document.activeElement);
      if (at < 0) { return; }
      var to = k === "ArrowRight" ? at + 1 : k === "ArrowLeft" ? at - 1 : k === "Home" ? 0 : list.length - 1;
      if (list[to]) { e.preventDefault(); list[to].focus(); }
    });

    function wordPlain(i) { return M.wordText(words[i]); }

    function wordNodes(w) {
      if (w.lock) { return [document.createTextNode(w.t)]; }
      if (w.form && w.form.value !== null) { return [h("span", { class: "sx-formv" + (w.formLock ? " is-ink" : " is-new") }, w.form.value)]; }
      var out = [], letters = w.t;
      for (var k = 0; k <= letters.length; k++) {
        if (k > 0) {
          var ch = letters.charAt(k - 1);
          if (k === 1 && w.cap) { out.push(h("span", { class: "sx-cap " + (w.capLock ? "is-ink" : "is-new") }, ch.toUpperCase())); }
          else { out.push(document.createTextNode(ch)); }
          for (var a = 0; a < w.apos.length; a++) {
            if (w.apos[a] === k) { out.push(h("span", { class: "sx-apos " + (w.aposLock ? "is-ink" : "is-new") }, "’")); }
          }
        }
      }
      return out;
    }

    function paintWord(i) {
      var w = words[i], el = wordEls[i];
      el.className = "sx-w" + (w.u ? " is-u" + (w.uLock ? " is-u-ink" : "") : "") + (pendU === i ? " is-pend" : "") + (w.lock ? " is-given" : "");
      el.textContent = "";
      wordNodes(w).forEach(function (nd) { el.appendChild(nd); });
      var say = "word " + wordPlain(i) + (w.u ? ", underlined" : "") + (pendU === i ? ", underline starts here" : "");
      el.setAttribute("aria-label", say);
    }

    function slotMarks(s) {
      var out = [];
      if (s > 0) { words[s - 1].post.forEach(function (x) { out.push({ m: x.m, lock: x.lock, side: "post" }); }); }
      if (s < n) { words[s].pre.forEach(function (x) { out.push({ m: x.m, lock: x.lock, side: "pre" }); }); }
      return out;
    }

    function paintSlot(s) {
      var el = slotEls[s], marks = slotMarks(s);
      el.textContent = "";
      marks.forEach(function (x) {
        el.appendChild(h("span", { class: "sx-m" + (x.lock ? " is-ink" : " is-new") + (x.m === "," || x.m === "." ? " is-low" : ""), "aria-hidden": "true" }, markGlyph(x.m, x.side)));
      });
      var off = false;
      if (cur && SLOT_TOOLS[cur]) {
        if (s === 0 && cur !== "open") { off = true; }
        if (s === n && cur === "open") { off = true; }
      }
      el.className = "sx-slot" + (marks.length ? " has-marks m" + Math.min(marks.length, 3) : "") + (off ? " is-off" : "");
      var where = s === 0 ? "slot before " + wordPlain(0) : "slot after " + wordPlain(s - 1);
      var what = marks.length ? ", holds " + marks.map(function (x) { return (x.lock ? "inked " : "") + markName(x.m, x.side); }).join(" and ") : ", empty";
      el.setAttribute("aria-label", where + what);
      if (off) { el.setAttribute("aria-disabled", "true"); } else { el.removeAttribute("aria-disabled"); }
    }

    function kindOf(t) { return !t ? "none" : t === "erase" ? "both" : SLOT_TOOLS[t] ? "slot" : "word"; }

    function paintAll() {
      for (var i = 0; i < n; i++) { paintWord(i); }
      for (var s = 0; s <= n; s++) { paintSlot(s); }
      board.setAttribute("data-kind", kindOf(cur));
      cleanT.innerHTML = M.cleanHtml(words);
      stampBtn.setAttribute("aria-pressed", stamped ? "true" : "false");
      stampBtn.classList.toggle("is-on", stamped);
      stampBadge.hidden = !stamped;
      root_.classList.toggle("is-stamped", stamped);
      Object.keys(toolEls).forEach(function (id) {
        var on = id === cur;
        toolEls[id].setAttribute("aria-pressed", on ? "true" : "false");
        toolEls[id].classList.toggle("is-on", on);
      });
      helpEl.textContent = cur ? TOOL_INFO[cur].help : "Pick a tool, then tap a slot or a word.";
    }

    function say(text) { msgEl.textContent = ""; timers.push(setTimeout(function () { if (!destroyed) { msgEl.textContent = text; } }, 30)); }
    function later(fn, ms) { timers.push(setTimeout(function () { if (!destroyed) { fn(); } }, ms)); }

    function changed(text) {
      dirty = true;
      stamped = false;
      paintAll();
      if (text) { say(text); }
      if (opts.onChange) { opts.onChange(api); }
    }

    /* ---------- tools ---------- */
    function pickTool(id) {
      if (locked) { return; }
      closePanel();
      pendU = null;
      cur = cur === id && toolIds.length > 2 ? cur : id; // the tool stays selected
      paintAll();
      say(TOOL_INFO[cur].help);
    }

    function notNow(text) { say(text); }

    function onSlot(s) {
      if (locked) { return; }
      closePanel();
      if (!cur) { say("Pick a tool first, then tap a slot."); pulseTray(); return; }
      if (cur === "erase") { return eraseSlot(s); }
      if (!SLOT_TOOLS[cur]) { return notNow(TOOL_INFO[cur].label.replace(/^./, function (c) { return c.toUpperCase(); }) + " works on words. Tap a word, not a slot."); }
      if (cur === "open") {
        if (s >= n) { return notNow("An opening quote needs a word after it."); }
        return toggleOpen(s);
      }
      if (s === 0) { return notNow("Only an opening quote can go before the first word."); }
      if (cur === "close") { return toggleClose(s - 1); }
      return toggleMark(s - 1, cur);
    }

    function toggleOpen(s) {
      var w = words[s], at = indexOfMark(w.pre, '"', true);
      if (at >= 0) { w.pre.splice(at, 1); return changed("Opening quote removed before " + wordPlain(s) + "."); }
      if (indexOfMark(w.pre, '"', false) >= 0) { return notNow("That opening quote is already inked in."); }
      w.pre.push({ m: '"', lock: false });
      changed("Opening quote placed before " + wordPlain(s) + ".");
    }

    function nonQuote(list) { return list.filter(function (x) { return x.m !== '"'; }); }

    function toggleClose(wi) {
      var w = words[wi], at = indexOfMark(w.post, '"', true);
      if (at >= 0) { w.post.splice(at, 1); return changed("Closing quote removed after " + wordPlain(wi) + "."); }
      if (indexOfMark(w.post, '"', false) >= 0) { return notNow("That closing quote is already inked in."); }
      if (nonQuote(w.post).length) { return openChooser(wi, null, true); }
      w.post.push({ m: '"', lock: false });
      changed("Closing quote placed after " + wordPlain(wi) + ".");
    }

    function toggleMark(wi, m) {
      var w = words[wi], list = w.post, at = indexOfMark(w.post, m, true);
      if (at >= 0) { w.post.splice(at, 1); return changed(markName(m) + " removed after " + wordPlain(wi) + "."); }
      if (indexOfMark(w.post, m, false) >= 0) { return notNow("That " + markName(m) + " is already inked in."); }
      if (END[m]) {
        // one end mark per spot: a new end mark replaces a placed one
        var other = -1;
        w.post.forEach(function (x, k) { if (END[x.m] && !x.lock) { other = k; } });
        if (other >= 0) { list = w.post.filter(function (x, k) { return k !== other; }); }
        else if (w.post.some(function (x) { return END[x.m] && x.lock; })) { return notNow("An end mark is already inked in here."); }
      }
      if (indexOfMark(list, '"', false) >= 0) { return openChooser(wi, { m: m, lock: false }, false, list); }
      w.post = list.concat([{ m: m, lock: false }]);
      changed(markName(m)[0].toUpperCase() + markName(m).slice(1) + " placed after " + wordPlain(wi) + ".");
    }

    /* the closing quote and a comma or end mark share a spot: which order? */
    function openChooser(wi, extra, addingQuote, list) {
      var w = words[wi], from = list || w.post;
      var marks = nonQuote(from).map(function (x) { return { m: x.m, lock: x.lock }; });
      if (extra) { marks.push(extra); }
      var quote = addingQuote ? { m: '"', lock: false } : from.filter(function (x) { return x.m === '"'; })[0];
      quote = { m: '"', lock: !!quote.lock };
      var mtxt = marks.map(function (x) { return x.m; }).join("");
      var mname = marks.map(function (x) { return markName(x.m); }).join(" and ");
      var base = wordPlain(wi);
      function opt(inside) {
        var sample = inside ? mtxt + "”" : "”" + mtxt;
        return h("button", { type: "button", class: "sx-choose-b", "aria-label": (inside ? "Inside: " : "Outside: ") + base + " " + (inside ? mname + " then closing quote" : "closing quote then " + mname),
          onclick: function () {
            w.post = (inside ? marks.concat([quote]) : [quote].concat(marks)).map(function (x) { return { m: x.m, lock: x.lock }; });
            closePanel();
            changed((inside ? "The " + mname + " is inside the closing quote." : "The " + mname + " is outside the closing quote.") );
          } },
          h("span", { class: "sx-choose-s", "aria-hidden": "true" }, base, h("b", null, sample)),
          h("span", { class: "sx-choose-l" }, inside ? "Mark INSIDE the quote" : "Mark OUTSIDE the quote"));
      }
      openPanel("choose", h("div", { class: "sx-panel sx-choose", role: "group", "aria-label": "Which order?" },
        h("p", { class: "sx-panel-t" }, "The closing quote and the " + mname + " share this spot. Which order is right?"),
        h("div", { class: "sx-choose-row" }, opt(true), opt(false)),
        h("button", { type: "button", class: "sx-link", onclick: function () { closePanel(); say("Nothing changed."); } }, "Cancel")));
    }

    function onWord(i) {
      if (locked) { return; }
      var w = words[i];
      if (cur !== "under") { pendU = null; }
      if (panelKind && !(panelKind === "zoom" && cur === "apos") ) { closePanel(); }
      if (!cur) { say("Pick a tool first, then tap a word."); pulseTray(); return; }
      if (cur === "erase") { return eraseWord(i); }
      if (SLOT_TOOLS[cur]) { return notNow("That tool goes in a slot. Tap the box between words."); }
      if (cur === "cap") {
        if (w.lock || w.capLock) { return notNow("That word is already finished."); }
        if (w.form && w.form.value !== null) { return notNow("Make it the full word again first, then change its capital."); }
        w.cap = !w.cap;
        return changed(wordPlain(i) + (w.cap ? " now starts with a capital." : " now starts with a small letter."));
      }
      if (cur === "under") { return onUnder(i); }
      if (cur === "apos") {
        if (w.lock || w.aposLock) { return notNow("The apostrophes in that word are already finished."); }
        return openZoom(i);
      }
      if (cur === "abbr") {
        if (w.formLock) { return notNow("That short form is already written."); }
        if (!w.form || !table || !table[w.form.full]) { return notNow("Nothing to shorten here: “" + wordPlain(i) + "”."); }
        return openAbbr(i);
      }
    }

    /* underline: first word, then last word */
    function runOf(i) {
      var a = i, b = i;
      while (a > 0 && words[a - 1].u) { a -= 1; }
      while (b < n - 1 && words[b + 1].u) { b += 1; }
      return [a, b];
    }
    function onUnder(i) {
      var w = words[i];
      if (pendU === null) {
        if (w.u) {
          var r = runOf(i), locked_ = false;
          for (var k = r[0]; k <= r[1]; k++) { if (words[k].uLock) { locked_ = true; } }
          if (locked_) { return notNow("That underline is already inked in."); }
          for (var j = r[0]; j <= r[1]; j++) { words[j].u = false; }
          return changed("Underline cleared.");
        }
        if (w.uLock) { return notNow("That word is already finished."); }
        pendU = i;
        paintAll();
        return say("Underline starts at " + wordPlain(i) + ". Now tap the last word of the title, or tap the same word again for a one-word title.");
      }
      var a = Math.min(pendU, i), b = Math.max(pendU, i), bad = false;
      for (var q = a; q <= b; q++) { if (words[q].uLock) { bad = true; } }
      pendU = null;
      if (bad) { paintAll(); return notNow("Part of that is already inked in. Try a different start and end."); }
      for (var z = a; z <= b; z++) { words[z].u = true; }
      var from = wordPlain(a), to = wordPlain(b);
      changed("Underlined " + (a === b ? from : from + " to " + to) + ".");
    }

    /* apostrophe: the word zooms into big letters with gaps */
    function openZoom(i) {
      closePanel();
      zoomIdx = i;
      var w = words[i];
      var panel = h("div", { class: "sx-panel sx-zoom", role: "group", "aria-label": "Apostrophe spot in " + wordPlain(i) });
      var row = h("div", { class: "sx-zoom-row" });
      function fill() {
        row.textContent = "";
        var letters = w.t;
        for (var k = 1; k <= letters.length; k++) {
          (function (k) {
            var ch = letters.charAt(k - 1);
            if (k === 1 && w.cap) { ch = ch.toUpperCase(); }
            var has = w.apos.indexOf(k) >= 0;
            var after = k === letters.length ? "after the last letter " + ch : "after the letter " + ch + ", before " + letters.charAt(k);
            var gap = h("button", { type: "button", class: "sx-gap" + (has ? " has" : ""), "aria-pressed": has ? "true" : "false", "aria-label": "gap " + after + (has ? ", apostrophe placed" : ""),
              onclick: function () {
                var at = w.apos.indexOf(k);
                if (at >= 0) { w.apos.splice(at, 1); } else { w.apos.push(k); w.apos.sort(function (x, y) { return x - y; }); }
                changed(at >= 0 ? "Apostrophe removed from " + wordPlain(i) + "." : "Apostrophe placed in " + wordPlain(i) + ": " + M.wordText(w) + ".");
                fill();
                var again = row.querySelector('[data-k="' + k + '"]');
                if (again) { again.focus(); }
              }, "data-k": k }, h("span", { "aria-hidden": "true" }, has ? "’" : "¦"));
            row.appendChild(h("span", { class: "sx-zoom-unit" }, h("span", { class: "sx-zoom-l", "aria-hidden": "true" }, ch), gap));
          })(k);
        }
      }
      fill();
      panel.appendChild(h("p", { class: "sx-panel-t" }, "Where does the apostrophe go in “" + wordPlain(i) + "”? Tap the exact gap."));
      panel.appendChild(row);
      panel.appendChild(h("button", { type: "button", class: "qk-btn qk-btn-ghost sx-done", onclick: function () { closePanel(); wordEls[i].focus(); } }, "Done"));
      openPanel("zoom", panel);
      var first = row.querySelector(".sx-gap");
      if (first) { first.focus(); }
    }

    /* abbreviation picker */
    function openAbbr(i) {
      var w = words[i], row = table[w.form.full];
      var opts_ = [row.short];
      QK.shuffle(row.distract.filter(function (x) { return x !== row.short && (row.accept || []).indexOf(x) < 0; })).slice(0, 3).forEach(function (x) { opts_.push(x); });
      opts_ = QK.shuffle(opts_);
      var box = h("div", { class: "sx-abbr-row" });
      opts_.forEach(function (o) {
        box.appendChild(h("button", { type: "button", class: "sx-abbr-b" + (w.form.value === o ? " is-on" : ""), "aria-pressed": w.form.value === o ? "true" : "false",
          onclick: function () { w.form.value = o; closePanel(); changed("Short form chosen: " + o + "."); wordEls[i].focus(); } }, o));
      });
      var panel = h("div", { class: "sx-panel sx-abbrp", role: "group", "aria-label": "Short form for " + w.form.full },
        h("p", { class: "sx-panel-t" }, "Pick the short form for “" + w.form.full + "”."), box,
        h("div", { class: "sx-row" },
          h("button", { type: "button", class: "sx-link", onclick: function () { w.form.value = null; closePanel(); changed("Back to the full word."); wordEls[i].focus(); } }, "Keep the full word"),
          h("button", { type: "button", class: "sx-link", onclick: function () { closePanel(); wordEls[i].focus(); } }, "Cancel")));
      openPanel("abbr", panel);
      var f = box.querySelector("button");
      if (f) { f.focus(); }
    }

    /* panels */
    function openPanel(kind, node) {
      closePanel();
      panelKind = kind;
      panelHost.appendChild(node);
      try { node.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" }); } catch (e) { /* old browsers */ }
      var f = node.querySelector("button");
      if (f && kind === "choose") { f.focus(); }
    }
    function closePanel() { panelKind = null; zoomIdx = -1; panelHost.textContent = ""; }

    /* eraser */
    function eraseSlot(s) {
      var did = false;
      if (s > 0) {
        var w = words[s - 1], keep = w.post.filter(function (x) { return x.lock; });
        if (keep.length !== w.post.length) { w.post = keep; did = true; }
      }
      if (s < n) {
        var w2 = words[s], keep2 = w2.pre.filter(function (x) { return x.lock; });
        if (keep2.length !== w2.pre.length) { w2.pre = keep2; did = true; }
      }
      if (!did) { return notNow("Nothing to erase in that slot."); }
      changed("Slot cleared.");
    }
    function eraseWord(i) {
      var w = words[i], st = start[i], did = false;
      if (!w.lock) {
        if (!w.capLock && !(w.form && w.form.value !== null) && w.cap !== st.cap) { w.cap = st.cap; did = true; }
        if (!w.aposLock && w.apos.join() !== st.apos.join()) { w.apos = st.apos.slice(); did = true; }
        if (w.form && !w.formLock && w.form.value !== st.form.value) { w.form.value = st.form.value; did = true; }
      }
      if (w.u && !w.uLock) { var r = runOf(i); for (var k = r[0]; k <= r[1]; k++) { if (!words[k].uLock) { words[k].u = false; } } did = true; }
      if (!did) { return notNow("Nothing to erase on that word."); }
      changed(wordPlain(i) + " cleared.");
    }

    function pulseTray() {
      if (reduced) { return; }
      tray.classList.add("is-pulse");
      later(function () { tray.classList.remove("is-pulse"); }, 700);
    }

    function toggleStamp() {
      if (locked) { return; }
      closePanel();
      pendU = null;
      if (stamped) { stamped = false; paintAll(); say("Stamp removed."); if (opts.onChange) { opts.onChange(api); } return; }
      words = M.copy(start);
      stamped = true;
      dirty = false;
      paintAll();
      say("Stamped: no marks needed. Everything you placed was cleared.");
      if (opts.onChange) { opts.onChange(api); }
    }

    /* ---------- the fixed sentence with changes circled ---------- */
    // name the end mark instead of printing it, so the note never reads like a double mark ("..")
    function endName(t) {
      var found = t.post.filter(function (x) { return END[x.m]; })[0];
      if (!found) { return "an end mark"; }
      return (found.m === "!" ? "an " : "a ") + MARK_NAME[found.m];
    }

    function fixPhrases(target) {
      var errs = M.diff(words, target, table), out = [], skipUnder = {};
      errs.forEach(function (e) {
        var t = target[e.w], W = "“" + M.wordText(t) + "”", txt = null;
        switch (e.type) {
          case "comma-missing": txt = "Add a comma after " + W + "."; break;
          case "comma-extra": txt = "Take out the comma after " + W + "."; break;
          case "end-missing": txt = "Add " + endName(t) + " after " + W + "."; break;
          case "end-extra": txt = "Take out the extra end mark after " + W + "."; break;
          case "end-wrong": txt = "The end mark after " + W + " should be " + endName(t) + "."; break;
          case "quote-missing": txt = "Add a quotation mark at " + W + "."; break;
          case "quote-extra": txt = "Take out the extra quotation mark at " + W + "."; break;
          case "order":
            var qk = -1;
            t.post.forEach(function (x, k) { if (x.m === '"') { qk = k; } });
            txt = qk > 0 ? "After " + W + " the " + t.post.slice(0, qk).map(function (x) { return markName(x.m); }).join(" and ") + " goes inside the closing quotation mark."
              : qk === 0 ? "After " + W + " the closing quotation mark comes first, then " + t.post.slice(1).map(function (x) { return markName(x.m); }).join(" and ") + "."
              : "After " + W + " the marks go in this order: " + t.post.map(function (x) { return markGlyph(x.m, "post"); }).join(" ") + ".";
            break;
          case "cap-missing": txt = W + " needs a capital letter."; break;
          case "cap-extra": txt = W + " stays a small letter."; break;
          case "apos-missing": txt = "Add an apostrophe in " + W + "."; break;
          case "apos-extra": txt = "Take out the apostrophe in " + W + "."; break;
          case "apos-spot": txt = "The apostrophe in " + W + " goes in a different spot."; break;
          case "abbr": txt = "Use the short form " + (t.form && t.form.value ? t.form.value : "") + " for “" + (t.form ? t.form.full : "") + "”."; break;
          case "under-missing":
            if (!skipUnder[e.w]) {
              var a = e.w, b = e.w;
              while (target[b + 1] && errs.some(function (x) { return x.type === "under-missing" && x.w === b + 1; })) { b += 1; skipUnder[b] = true; }
              txt = "Underline " + (a === b ? W : "“" + target.slice(a, b + 1).map(function (x) { return M.wordText(x); }).join(" ") + "”") + ".";
            }
            break;
          case "under-extra": txt = "Take the underline off " + W + "."; break;
        }
        if (txt) { out.push(txt); }
      });
      return out;
    }

    function showFix(target) {
      target = target || puz.target;
      var errs = M.diff(words, target, table), bad = {};
      errs.forEach(function (e) { (bad[e.w] = bad[e.w] || {})[e.type] = true; });
      fixEl.textContent = "";
      var line = h("p", { class: "sx-fix-line" });
      target.forEach(function (t, i) {
        var s = words[i], b = bad[i] || {};
        var any = function (re) { return Object.keys(b).some(function (k) { return re.test(k); }); };
        if (t.br && i > 0) { line.appendChild(h("br")); }
        var wrap = h("span", { class: "sx-fix-w" });
        t.pre.forEach(function (x) { wrap.appendChild(h("span", { class: "sx-fix-m" + (any(/^quote/) ? " is-fixed" : "") }, markGlyph(x.m, "pre"))); });
        var wd = h("span", { class: "sx-fix-t" + (t.u ? " is-u" : "") + (b["under-missing"] ? " is-fixed" : "") });
        if (t.form && t.form.value !== null) { wd.appendChild(h("span", { class: b.abbr ? "is-fixed" : "" }, t.form.value)); }
        else if (t.lock) { wd.appendChild(document.createTextNode(t.t)); }
        else {
          for (var k = 0; k <= t.t.length; k++) {
            if (k > 0) {
              var ch = t.t.charAt(k - 1);
              wd.appendChild(k === 1 && t.cap ? h("span", { class: (b["cap-missing"] ? "is-fixed" : "") }, ch.toUpperCase()) : document.createTextNode(ch));
              for (var a = 0; a < t.apos.length; a++) {
                if (t.apos[a] === k) { wd.appendChild(h("span", { class: "sx-fix-a" + (any(/^apos/) && s.apos.indexOf(k) < 0 ? " is-fixed" : "") }, "’")); }
              }
            }
          }
        }
        wrap.appendChild(wd);
        var have = s.post.map(function (x) { return x.m; }), orderBad = !!b.order;
        t.post.forEach(function (x) {
          var at = have.indexOf(x.m), isNew = at < 0;
          if (at >= 0) { have.splice(at, 1); }
          wrap.appendChild(h("span", { class: "sx-fix-m" + (isNew || orderBad ? " is-fixed" : "") }, markGlyph(x.m, "post")));
        });
        line.appendChild(wrap);
        line.appendChild(document.createTextNode(" "));
      });
      var notes = fixPhrases(target);
      fixEl.appendChild(h("p", { class: "sx-fix-k" }, "The fixed sentence"));
      fixEl.appendChild(line);
      if (notes.length) {
        fixEl.appendChild(h("p", { class: "sx-fix-k" }, "Circled = what changed"));
        var ul = h("ul", { class: "sx-fix-list" });
        notes.forEach(function (x) { ul.appendChild(h("li", null, x)); });
        fixEl.appendChild(ul);
      } else {
        fixEl.appendChild(h("p", { class: "sx-fix-none" }, "Nothing needed to change."));
      }
      fixEl.hidden = false;
      return notes;
    }
    function hideFix() { fixEl.hidden = true; fixEl.textContent = ""; }

    /* ---------- public ---------- */
    function getState() { return M.copy(words); }
    function setState(next) {
      words = M.copy(next);
      n = words.length;
      stamped = false;
      pendU = null;
      closePanel();
      dirty = !sameWords(M, words, baseline);
      paintAll();
    }
    function setWord(i, text) {
      if (!start[i]) { return; }
      start[i].t = text; baseline[i].t = text; words[i].t = text;
      closePanel(); paintAll();
    }
    function reset(keepFix) {
      words = M.copy(start);
      baseline = M.copy(start);
      dirty = false; stamped = false; pendU = null;
      closePanel();
      if (keepFix !== true) { hideFix(); }
      paintAll();
      say("Fresh sentence. Place the marks yourself.");
      if (opts.onChange) { opts.onChange(api); }
    }
    function lockIt(on) {
      locked = on !== false;
      root_.classList.toggle("is-locked", locked);
      Object.keys(toolEls).forEach(function (id) { toolEls[id].disabled = locked; });
      stampBtn.disabled = locked;
      if (locked) { closePanel(); pendU = null; paintAll(); }
    }
    function destroy() {
      destroyed = true;
      timers.forEach(clearTimeout);
      timers = [];
      if (root_.parentNode) { root_.parentNode.removeChild(root_); }
    }

    var api = {
      getState: getState, setState: setState, setWord: setWord, reset: reset,
      touched: function () { return dirty; }, stamped: function () { return stamped; },
      isReady: function () { return dirty || stamped; },
      showFix: showFix, hideFix: hideFix, lock: lockIt, destroy: destroy,
      setTool: function (id) { if (toolEls[id]) { pickTool(id); } },
      tool: function () { return cur; }, tools: function () { return toolIds.slice(); },
      cleanHtml: function () { return M.cleanHtml(words); },
      focus: function () { var f = tray.querySelector("button"); if (f) { f.focus(); } },
      element: root_
    };

    // with one editing tool there is nothing to choose: have it ready
    if (toolIds.length === 2) { cur = toolIds[0]; }
    if (!sameWords(M, words, baseline)) { dirty = true; }
    paintAll();
    mount.textContent = "";
    mount.appendChild(root_);
    if (cur) { say(TOOL_INFO[cur].help); }
    return api;
  }

  root.SX_EDITOR = { create: create };
})(typeof window !== "undefined" ? window : this);
