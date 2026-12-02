/* Sentence Express — widgets for pick, tap, paint, sort and tiles items (window.SX_WIDGETS).
   SX_WIDGETS.create(mount, item, {onChange}) ->
     {isReady, check() -> {right, parts:[{name,right}]}, showFix, reset, lock, destroy, getState, setState}
   Everything is a button or a native select, so touch and keyboard both work. Display order of choices is shuffled
   with a seed from the item id (stable between visits, never "always the first one"). */
(function (root) {
  "use strict";

  function hashSeed(str) {
    var x = 2166136261;
    for (var i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); }
    return x >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seededOrder(len, seed) {
    var r = rng(seed), idx = [], i;
    for (i = 0; i < len; i++) { idx.push(i); }
    for (i = len - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
    return idx;
  }
  var PUNCT = { ".": "period", ",": "comma", "?": "question mark", "!": "exclamation mark" };

  function create(mount, item, opts) {
    opts = opts || {};
    var QK = root.QuestKit, M = root.SX_MARKUP, h = QK.h;
    var seed = hashSeed(String(item.id || "x"));
    var locked = false, destroyed = false, timers = [];
    var box = h("div", { class: "sx-wg sx-wg-" + item.type });
    var impl;
    function changed() { if (opts.onChange && !destroyed) { opts.onChange(api); } }
    function reduced() { return QK.reducedMotion(); }

    /* ================= pick ================= */
    function pickImpl() {
      var sel = null; // original index
      var fixed = false;
      if (item.template) { return templateImpl(); }
      var order = seededOrder(item.choices.length, seed);
      var list = h("div", { class: "sx-choices", role: "group", "aria-label": "Choices" });
      var btns = {};
      order.forEach(function (orig, pos) {
        var b = h("button", { type: "button", class: "sx-choice", "aria-pressed": "false", onclick: function () {
          if (locked) { return; }
          sel = orig; paint(); changed(); } },
          h("span", { class: "sx-choice-l", "aria-hidden": "true" }, String.fromCharCode(65 + pos)),
          h("span", { class: "sx-choice-t" }, item.choices[orig]),
          h("span", { class: "sx-choice-flag", "aria-hidden": "true" }));
        btns[orig] = b;
        list.appendChild(b);
      });
      function paint() {
        Object.keys(btns).forEach(function (k) {
          var on = String(sel) === k, isAns = Number(k) === item.answer;
          var b = btns[k], flag = b.querySelector(".sx-choice-flag");
          b.setAttribute("aria-pressed", on ? "true" : "false");
          b.className = "sx-choice" + (on ? " is-on" : "") + (fixed && isAns ? " is-answer" : "") + (fixed && on && !isAns ? " is-wrong" : "");
          flag.textContent = fixed && isAns ? "✓ correct" : fixed && on && !isAns ? "✗ your pick" : "";
        });
      }
      box.appendChild(list);
      return {
        isReady: function () { return sel !== null; },
        check: function () { var r = sel === item.answer; return { right: r, parts: [{ name: "answer", right: r }] }; },
        showFix: function () { fixed = true; paint(); },
        reset: function () { sel = null; fixed = false; paint(); changed(); },
        lock: function () { Object.keys(btns).forEach(function (k) { btns[k].disabled = locked; }); },
        getState: function () { return { sel: sel }; },
        setState: function (s) { sel = s && typeof s.sel === "number" ? s.sel : null; paint(); }
      };
    }

    function templateImpl() {
      var picks = item.drops.map(function () { return null; }), selects = [], fixed = false;
      var p = h("p", { class: "sx-template" });
      var parts = String(item.template).split(/\[(\d+)\]/);
      parts.forEach(function (chunk, k) {
        if (k % 2 === 0) { if (chunk) { p.appendChild(document.createTextNode(chunk)); } return; }
        var di = Number(chunk), drop = item.drops[di];
        if (!drop) { return; }
        var order = seededOrder(drop.choices.length, seed + di * 7);
        var s = h("select", { class: "sx-sel", "aria-label": "Blank " + (di + 1) + " of " + item.drops.length + ": choose a word" });
        s.appendChild(h("option", { value: "" }, "choose…"));
        order.forEach(function (orig) { s.appendChild(h("option", { value: String(orig) }, drop.choices[orig])); });
        s.addEventListener("change", function () {
          picks[di] = s.value === "" ? null : Number(s.value);
          paint(); changed();
        });
        selects[di] = s;
        p.appendChild(s);
        p.appendChild(h("span", { class: "sx-sel-flag", "aria-hidden": "true" }));
      });
      function paint() {
        selects.forEach(function (s, di) {
          if (!s) { return; }
          var right = picks[di] === item.drops[di].answer;
          s.classList.toggle("is-right", fixed && right);
          s.classList.toggle("is-wrong", fixed && picks[di] !== null && !right);
          s.value = picks[di] === null ? "" : String(picks[di]);
          var flag = s.nextSibling;
          if (flag) { flag.textContent = fixed ? (right ? "✓" : "✗") : ""; }
        });
      }
      box.appendChild(p);
      return {
        isReady: function () { return picks.every(function (x) { return x !== null; }); },
        check: function () {
          var ps = picks.map(function (x, di) { return { name: "blank " + (di + 1), right: x === item.drops[di].answer }; });
          return { right: ps.every(function (x) { return x.right; }), parts: ps };
        },
        showFix: function () {
          fixed = true;
          paint();
          selects.forEach(function (s, di) {
            if (!s) { return; }
            var d = item.drops[di], flag = s.nextSibling;
            if (flag && picks[di] !== d.answer) { flag.textContent = " \u2717 should be \u201C" + d.choices[d.answer] + "\u201D"; flag.classList.add("is-say"); }
          });
        },
        reset: function () {
          picks = picks.map(function () { return null; }); fixed = false;
          selects.forEach(function (s) { if (s) { s.nextSibling.classList.remove("is-say"); } });
          paint(); changed();
        },
        lock: function () { selects.forEach(function (s) { if (s) { s.disabled = locked; } }); },
        getState: function () { return { picks: picks.slice() }; },
        setState: function (st) { if (st && st.picks && st.picks.length === picks.length) { picks = st.picks.slice(); paint(); } }
      };
    }

    /* ================= tap ================= */
    function tapImpl() {
      var words = M.plainWords(item.ans), targets = item.targets.slice(), multi = targets.length > 1;
      var chosen = [], fixed = false, btns = [];
      var row = h("div", { class: "sx-tapwords", role: "group", "aria-label": multi ? "Tap every word that fits" : "Tap one word" });
      words.forEach(function (t, i) {
        var b = h("button", { type: "button", class: "sx-tw", "aria-pressed": "false", onclick: function () {
          if (locked) { return; }
          var at = chosen.indexOf(i);
          if (multi) { if (at >= 0) { chosen.splice(at, 1); } else { chosen.push(i); } }
          else { chosen = at >= 0 ? [] : [i]; }
          paint(); changed();
        } }, t, h("span", { class: "sx-tw-flag", "aria-hidden": "true" }));
        btns.push(b);
        row.appendChild(b);
      });
      function paint() {
        btns.forEach(function (b, i) {
          var on = chosen.indexOf(i) >= 0, isT = targets.indexOf(i) >= 0;
          b.setAttribute("aria-pressed", on ? "true" : "false");
          b.className = "sx-tw" + (on ? " is-on" : "") + (fixed && isT ? " is-answer" : "") + (fixed && on && !isT ? " is-wrong" : "");
          var f = b.querySelector(".sx-tw-flag");
          f.textContent = fixed && isT ? "✓" : fixed && on && !isT ? "✗" : "";
        });
      }
      box.appendChild(row);
      return {
        isReady: function () { return chosen.length > 0; },
        check: function () {
          var r = chosen.length === targets.length && targets.every(function (t) { return chosen.indexOf(t) >= 0; });
          return { right: r, parts: [{ name: "answer", right: r }] };
        },
        showFix: function () { fixed = true; paint(); },
        reset: function () { chosen = []; fixed = false; paint(); changed(); },
        lock: function () { btns.forEach(function (b) { b.disabled = locked; }); },
        getState: function () { return { chosen: chosen.slice() }; },
        setState: function (s) { chosen = s && s.chosen ? s.chosen.slice() : []; paint(); }
      };
    }

    /* ================= paint (engine / trailer) ================= */
    function paintImpl() {
      var words = M.plainWords(item.ans), n = words.length;
      var marks = [], pen = "engine", pending = null, fixed = false, unhooked = false, btns = [];
      var i;
      for (i = 0; i < n; i++) { marks.push(null); }
      var pens = h("div", { class: "sx-pens", role: "radiogroup", "aria-label": "Highlighter" });
      var penEls = {};
      [["engine", "Engine", "independent"], ["trailer", "Trailer", "dependent"]].forEach(function (p) {
        var b = h("button", { type: "button", class: "sx-pen sx-pen-" + p[0], role: "radio", "aria-checked": p[0] === pen ? "true" : "false", onclick: function () {
          if (locked) { return; }
          pen = p[0]; pending = null; paint(); say(p[1] + " highlighter. Tap the first word, then the last word."); } },
          h("span", { class: "sx-pen-sw", "aria-hidden": "true" }), h("span", { class: "sx-pen-t" }, h("b", null, p[1] + ":"), " " + p[2]));
        penEls[p[0]] = b;
        pens.appendChild(b);
      });
      var line = h("div", { class: "sx-paintline", role: "group", "aria-label": "Sentence. Tap the first word, then the last word." });
      words.forEach(function (t, k) {
        var b = h("button", { type: "button", class: "sx-pw", "aria-label": t, onclick: function () { tapWord(k); } }, t);
        btns.push(b);
        line.appendChild(b);
      });
      var msg = h("p", { class: "sx-wg-msg", role: "status", "aria-live": "polite" }, "Pick a highlighter, tap the first word, then the last word.");
      var clear = h("button", { type: "button", class: "sx-link", onclick: function () { if (locked) { return; } marks = marks.map(function () { return null; }); pending = null; paint(); say("Cleared."); changed(); } }, "Clear highlights");
      var stage = h("div", { class: "sx-train" });
      function say(t) { msg.textContent = t; }
      function tapWord(k) {
        if (locked) { return; }
        if (pending === null) { pending = k; paint(); say("Starts at “" + words[k] + "”. Now tap the last word."); return; }
        var a = Math.min(pending, k), b = Math.max(pending, k);
        for (var j = a; j <= b; j++) { marks[j] = pen; }
        pending = null;
        paint();
        say(pen === "engine" ? "Engine painted." : "Trailer painted.");
        changed();
      }
      function paint() {
        Object.keys(penEls).forEach(function (k) { penEls[k].setAttribute("aria-checked", k === pen ? "true" : "false"); penEls[k].classList.toggle("is-on", k === pen); });
        btns.forEach(function (b, k) {
          var m = marks[k];
          b.className = "sx-pw" + (m ? " is-" + m : "") + (pending === k ? " is-pend" : "") + (fixed && k === item.hitch ? " is-hitch" : "") +
            (m && marks[k - 1] !== m ? " is-first" : "") + (m && marks[k + 1] !== m ? " is-last" : "");
          if (m && marks[k - 1] !== m) { b.setAttribute("data-tag", m === "engine" ? "ENGINE" : "TRAILER"); } else { b.removeAttribute("data-tag"); }
          b.setAttribute("aria-label", words[k] + (m ? ", " + m : "") + (fixed && k === item.hitch ? ", the hitch" : "") + (pending === k ? ", start of paint" : ""));
        });
      }
      function rangeOf(r) { var o = []; for (var k = r[0]; k <= r[1]; k++) { o.push(k); } return o; }
      function grade() {
        var eng = rangeOf(item.engine), tra = rangeOf(item.trailer);
        var eOk = marks.every(function (m, k) { return (m === "engine") === (eng.indexOf(k) >= 0); });
        var tOk = marks.every(function (m, k) { return (m === "trailer") === (tra.indexOf(k) >= 0); });
        return { right: eOk && tOk, parts: [{ name: "engine", right: eOk }, { name: "trailer", right: tOk }] };
      }
      function unhook() {
        if (unhooked) { return; }
        unhooked = true;
        stage.textContent = "";
        var eng = item.engine, tra = item.trailer;
        var cars = [{ r: eng, k: "engine", say: "can stand alone", title: "Engine (independent clause)" }, { r: tra, k: "trailer", say: "cannot stand alone", title: "Trailer (dependent clause)" }];
        cars.sort(function (x, y) { return x.r[0] - y.r[0]; });
        cars.forEach(function (c, ci) {
          var car = h("div", { class: "sx-car sx-car-" + c.k + (c.k === "trailer" && !reduced() ? " is-unhook" : "") },
            h("p", { class: "sx-car-words" }, words.slice(c.r[0], c.r[1] + 1).map(function (t, q) {
              return h("span", { class: (c.r[0] + q === item.hitch ? "sx-hitchw" : "") }, t + " ");
            })),
            h("p", { class: "sx-car-say" }, h("b", null, c.title.split(" (")[0] + ": "), c.say));
          stage.appendChild(car);
          if (ci === 0) { stage.appendChild(h("span", { class: "sx-hook", "aria-hidden": "true" }, "↔")); }
        });
        stage.appendChild(h("p", { class: "sx-wg-note" }, "The hitch “" + words[item.hitch] + "” is part of the trailer."));
        stage.hidden = false;
      }
      stage.hidden = true;
      box.appendChild(pens);
      box.appendChild(line);
      box.appendChild(msg);
      box.appendChild(h("div", { class: "sx-row" }, clear));
      box.appendChild(stage);
      paint();
      return {
        isReady: function () { return marks.indexOf("engine") >= 0 && marks.indexOf("trailer") >= 0; },
        check: function () { var g = grade(); if (g.right) { fixed = true; paint(); unhook(); } return g; },
        showFix: function () {
          fixed = true; unhooked = false;
          marks = marks.map(function (m, k) { return k >= item.engine[0] && k <= item.engine[1] ? "engine" : "trailer"; });
          pending = null; paint(); unhook();
        },
        reset: function () { marks = marks.map(function () { return null; }); pending = null; fixed = false; unhooked = false; stage.hidden = true; stage.textContent = ""; paint(); say("Pick a highlighter, tap the first word, then the last word."); changed(); },
        lock: function () { btns.concat([clear], [penEls.engine, penEls.trailer]).forEach(function (b) { b.disabled = locked; }); },
        getState: function () { return { marks: marks.slice() }; },
        setState: function (s) { if (s && s.marks && s.marks.length === n) { marks = s.marks.slice(); paint(); } }
      };
    }

    /* ================= sort ================= */
    function sortImpl() {
      var cards = item.cards.map(function (c, i) { return { t: c.t, bin: c.bin, i: i }; });
      var place = cards.map(function () { return null; }); // bin id or null
      var order = seededOrder(cards.length, seed), selected = null, fixed = false, wrong = {};
      var pile = h("div", { class: "sx-pile", role: "group", "aria-label": "Cards to sort" });
      var binsEl = h("div", { class: "sx-bins" });
      var binBtns = {}, binLists = {};
      var msg = h("p", { class: "sx-wg-msg", role: "status", "aria-live": "polite" }, "Tap a card, then tap the shelf it belongs on.");
      item.bins.forEach(function (b) {
        var list = h("div", { class: "sx-bin-cards" });
        var btn = h("button", { type: "button", class: "sx-bin", "aria-label": "Put the selected card on: " + b.label, onclick: function () { drop(b.id); } },
          h("span", { class: "sx-bin-t" }, b.label));
        var wrap = h("div", { class: "sx-bin-wrap" }, btn, list);
        binBtns[b.id] = btn; binLists[b.id] = list;
        binsEl.appendChild(wrap);
      });
      var back = h("button", { type: "button", class: "sx-link", onclick: function () { if (selected !== null) { place[selected] = null; selected = null; paint(); changed(); } } }, "Put the selected card back in the pile");
      function drop(binId) {
        if (locked) { return; }
        if (selected === null) { msg.textContent = "Tap a card first."; return; }
        place[selected] = binId; selected = null; paint(); changed();
      }
      function cardBtn(c) {
        var inBin = place[c.i], isWrong = fixed && wrong[c.i];
        return h("button", { type: "button", class: "sx-card" + (selected === c.i ? " is-sel" : "") + (isWrong ? " is-wrong" : "") + (fixed && !isWrong && inBin ? " is-ok" : ""), "aria-pressed": selected === c.i ? "true" : "false",
          onclick: function () { if (locked) { return; } selected = selected === c.i ? null : c.i; paint(); } },
          c.t, isWrong ? h("span", { class: "sx-card-flag" }, " (moved)") : null);
      }
      function paint() {
        pile.textContent = "";
        order.forEach(function (k) { if (place[k] === null) { pile.appendChild(cardBtn(cards[k])); } });
        item.bins.forEach(function (b) {
          binLists[b.id].textContent = "";
          cards.forEach(function (c) { if (place[c.i] === b.id) { binLists[b.id].appendChild(cardBtn(c)); } });
          binBtns[b.id].classList.toggle("is-target", selected !== null);
        });
        back.hidden = selected === null || place[selected] === null;
        var left = place.filter(function (x) { return x === null; }).length;
        pile.classList.toggle("is-empty", left === 0);
        msg.textContent = selected !== null ? "Now tap the shelf for “" + cards[selected].t + "”." : left ? "Tap a card, then tap the shelf it belongs on." : "All sorted. Tap a card to move it.";
      }
      box.appendChild(msg); box.appendChild(pile); box.appendChild(binsEl); box.appendChild(h("div", { class: "sx-row" }, back));
      paint();
      return {
        isReady: function () { return place.every(function (x) { return x !== null; }); },
        check: function () {
          var ps = cards.map(function (c) { return { name: c.t, right: place[c.i] === c.bin }; });
          return { right: ps.every(function (x) { return x.right; }), parts: ps };
        },
        showFix: function () {
          fixed = true; wrong = {};
          cards.forEach(function (c) { if (place[c.i] !== c.bin) { wrong[c.i] = true; } place[c.i] = c.bin; });
          selected = null; paint();
        },
        reset: function () { place = place.map(function () { return null; }); selected = null; fixed = false; wrong = {}; paint(); changed(); },
        lock: function () { [].slice.call(box.querySelectorAll("button")).forEach(function (b) { b.disabled = locked; }); },
        getState: function () { return { place: place.slice() }; },
        setState: function (s) { if (s && s.place && s.place.length === place.length) { place = s.place.slice(); paint(); } }
      };
    }

    /* ================= tiles ================= */
    function tilesImpl() {
      var slots = item.slots, bank = item.bank.map(function (t, i) { return { t: t, i: i }; });
      var order = seededOrder(bank.length, seed), filled = slots.map(function () { return null; }); // tile index
      var active = null, fixed = false, wrongSlot = {};
      var row = h("div", { class: "sx-slots", role: "group", "aria-label": "Your answer, in order" });
      var tray = h("div", { class: "sx-bank", role: "group", "aria-label": "Tiles to use" });
      var msg = h("p", { class: "sx-wg-msg", role: "status", "aria-live": "polite" }, "Tap a tile to put it in the next empty spot. Tap a filled spot to take it back.");
      function say(t) { return PUNCT[t] || t; }
      function used(ti) { return filled.indexOf(ti) >= 0; }
      function target(tileText) {
        if (active !== null && filled[active] === null) { return active; }
        var k, ch = String(tileText).charAt(0).toLowerCase();
        var anyFirst = slots.some(function (s) { return s.first; });
        if (anyFirst) { for (k = 0; k < slots.length; k++) { if (filled[k] === null && slots[k].first && slots[k].first.toLowerCase() === ch) { return k; } } }
        for (k = 0; k < slots.length; k++) { if (filled[k] === null) { return k; } }
        return null;
      }
      function paint() {
        row.textContent = "";
        slots.forEach(function (s, k) {
          var ti = filled[k], t = ti === null ? null : bank[ti].t;
          var b = h("button", { type: "button", class: "sx-slot-t" + (ti !== null ? " has" : "") + (active === k ? " is-active" : "") + (fixed ? (wrongSlot[k] ? " is-fixed" : " is-ok") : ""),
            "aria-label": "spot " + (k + 1) + (s.first ? " starts with " + s.first : "") + (t === null ? ", empty" : ", holds " + say(t) + ". Tap to take it back"),
            onclick: function () {
              if (locked) { return; }
              if (filled[k] !== null) { filled[k] = null; active = k; } else { active = active === k ? null : k; }
              paint(); changed();
            } }, t === null ? h("span", { class: "sx-slot-hint", "aria-hidden": "true" }, s.first ? s.first + "…" : String(k + 1)) : t);
          row.appendChild(b);
        });
        tray.textContent = "";
        order.forEach(function (bi) {
          var tile = bank[bi], on = used(bi);
          var b = h("button", { type: "button", class: "sx-tile" + (on ? " is-used" : ""), "aria-label": "tile " + say(tile.t) + (on ? ", already used" : ""), disabled: on || locked || null,
            onclick: function () {
              if (locked || used(bi)) { return; }
              var k = target(tile.t);
              if (k === null) { msg.textContent = "All the spots are full. Tap a spot to take a tile back."; return; }
              filled[k] = bi; active = null; paint(); changed();
            } }, tile.t);
          tray.appendChild(b);
        });
      }
      box.appendChild(row); box.appendChild(msg); box.appendChild(tray);
      paint();
      function grade() {
        var got = filled.map(function (ti) { return ti === null ? null : bank[ti].t; });
        var ok = got.map(function (t, k) { return t === slots[k].answer; });
        if (item.anyOrderWithinFirst) {
          var groups = {};
          slots.forEach(function (s, k) { var g = s.first || ""; (groups[g] = groups[g] || []).push(k); });
          Object.keys(groups).forEach(function (g) {
            var ks = groups[g], need = ks.map(function (k) { return slots[k].answer; });
            ks.forEach(function (k) {
              var at = need.indexOf(got[k]);
              ok[k] = at >= 0;
              if (at >= 0) { need.splice(at, 1); }
            });
          });
        }
        var ps = ok.map(function (r, k) { return { name: "spot " + (k + 1), right: r }; });
        return { right: ok.every(Boolean), parts: ps, ok: ok };
      }
      return {
        isReady: function () { return filled.every(function (x) { return x !== null; }); },
        check: function () { var g = grade(); return { right: g.right, parts: g.parts }; },
        showFix: function () {
          var g = grade();
          fixed = true; wrongSlot = {};
          var left = bank.map(function (b, i) { return i; });
          var next = slots.map(function () { return null; });
          // keep the right ones, fill the rest from unused tiles with the right text
          g.ok.forEach(function (r, k) { if (r) { next[k] = filled[k]; left.splice(left.indexOf(filled[k]), 1); } });
          slots.forEach(function (s, k) {
            if (next[k] !== null) { return; }
            wrongSlot[k] = true;
            var pick = null, q;
            for (q = 0; q < left.length; q++) { if (bank[left[q]].t === s.answer) { pick = left[q]; break; } }
            if (pick !== null) { next[k] = pick; left.splice(left.indexOf(pick), 1); }
          });
          filled = next; active = null; paint();
        },
        reset: function () { filled = filled.map(function () { return null; }); active = null; fixed = false; wrongSlot = {}; paint(); changed(); },
        lock: function () { paint(); [].slice.call(row.querySelectorAll("button")).forEach(function (b) { b.disabled = locked; }); },
        getState: function () { return { filled: filled.slice() }; },
        setState: function (s) { if (s && s.filled && s.filled.length === filled.length) { filled = s.filled.slice(); paint(); } }
      };
    }

    if (item.type === "pick") { impl = pickImpl(); }
    else if (item.type === "tap") { impl = tapImpl(); }
    else if (item.type === "paint") { impl = paintImpl(); }
    else if (item.type === "sort") { impl = sortImpl(); }
    else if (item.type === "tiles") { impl = tilesImpl(); }
    else { impl = { isReady: function () { return false; }, check: function () { return { right: false, parts: [] }; }, showFix: function () {}, reset: function () {}, lock: function () {}, getState: function () { return {}; }, setState: function () {} }; }

    var api = {
      isReady: function () { return impl.isReady(); },
      check: function () { return impl.check(); },
      showFix: function () { impl.showFix(); },
      reset: function () { impl.reset(); },
      lock: function (on) { locked = on !== false; box.classList.toggle("is-locked", locked); impl.lock(); },
      getState: function () { return impl.getState(); },
      setState: function (s) { impl.setState(s); },
      destroy: function () { destroyed = true; timers.forEach(clearTimeout); if (box.parentNode) { box.parentNode.removeChild(box); } },
      element: box
    };
    mount.textContent = "";
    mount.appendChild(box);
    return api;
  }

  root.SX_WIDGETS = { create: create };
})(typeof window !== "undefined" ? window : this);
