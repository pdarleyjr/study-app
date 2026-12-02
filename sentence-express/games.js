/* Sentence Express — rail-yard games (part D).
   window.SX_GAMES.<name>(mount, ctx, opts) -> { destroy() } for: hitches, coupler, casefiles, splice, conductor,
   shelf, signal, patch, headlights, typecase.
   Every game = short intro with ONE worked example (skippable) -> a game-specific teaching step (sorting, matching,
   discriminating, generating) -> retrieval through SX_RUN.start in practice mode -> ctx.done with a short note.
   Teaching steps are scaffolds: only the runner records answers (ctx.record), so the engine's ladder stays honest.
   All dynamic text goes through QuestKit.h (text nodes) or a local escape. Class prefix: sxg-. */
(function () {
  "use strict";
  var QK = window.QuestKit, h = QK.h;
  var G = window.SX_GAMES = window.SX_GAMES || {};

  /* ---------- small helpers ---------- */
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function cap1(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function btn(label, fn, cls, attrs) {
    var a = { type: "button", class: "qk-btn " + (cls || "qk-btn-ghost") + " sxg-btn", onclick: fn };
    if (attrs) { Object.keys(attrs).forEach(function (k) { a[k] = attrs[k]; }); }
    return h("button", a, label);
  }
  function seed() { return Math.floor(Math.random() * 1000000); }
  function joinList(list) {
    if (list.length < 2) { return list.join(""); }
    if (list.length === 2) { return list.join(" and "); }
    return list.slice(0, -1).join(", ") + ", and " + list[list.length - 1];
  }

  /* A sentence made of plain text and circled marks: ["“Stop", {m: ","}, "” said Jo."] */
  function marked(parts) {
    var line = h("p", { class: "sxg-line" });
    parts.forEach(function (p) {
      if (typeof p === "string") { line.appendChild(document.createTextNode(p)); }
      else { line.appendChild(h("span", { class: "sxg-mk" + (p.k ? " sxg-mk-" + p.k : "") }, p.m)); }
    });
    return line;
  }
  var LABEL = { engine: "ENGINE · independent", trailer: "TRAILER · dependent", hitch: "HITCH", coupler: "COUPLER", plain: "" };
  /* Labelled chunks: [["The ferry waited", "engine"], ["until", "hitch"], ...]. Shape + word, never colour alone. */
  function chunks(list) {
    var d = h("div", { class: "sxg-chunks" });
    list.forEach(function (c) {
      d.appendChild(h("span", { class: "sxg-chunk sxg-k-" + c[1] }, h("span", { class: "sxg-ct" }, c[0]), h("span", { class: "sxg-cl" }, c[2] || LABEL[c[1]])));
    });
    return d;
  }

  /* ---------- per-game environment ---------- */
  function Env(mount, ctx, key) {
    var D = ctx.D || window.SX_DATA, M = ctx.M || window.SX_MARKUP, ENG = ctx.ENG || window.SX_ENGINE;
    var e = { mount: mount, ctx: ctx, D: D, M: M, ENG: ENG, key: key, dead: false, timers: [], runs: [], points: 0,
      answers: [], missed: [], used: {}, stepIndex: 0, stepCount: 1, finished: false };
    mount.textContent = "";
    e.root = h("div", { class: "sxg sxg-" + key + (ctx.reduced ? " sxg-reduced" : "") });
    var meta = (D && D.GAMES && D.GAMES[key]) || { title: key, blurb: "" };
    e.title = meta.title;
    e.stepEl = h("span", { class: "sxg-step" });
    e.barFill = h("span", { style: "width:0%" });
    e.head = h("div", { class: "sxg-head" },
      h("div", { class: "sxg-headrow" }, h("strong", { class: "sxg-gname" }, meta.title), e.stepEl),
      h("div", { class: "qk-bar sxg-bar", "aria-hidden": "true" }, e.barFill));
    e.stage = h("div", { class: "sxg-stage" });
    // A second tap in the same spot can land on an answer after its button changed screens.
    var lastTap;
    e.stage.addEventListener("click", function (event) {
      if (!event.detail) { return; }
      var button = event.target.closest("button, select");
      if (!button) { return; }
      if (lastTap && !e.stage.contains(lastTap.button) && event.timeStamp - lastTap.at < 350 &&
          Math.abs(event.clientX - lastTap.x) < 22 && Math.abs(event.clientY - lastTap.y) < 22) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      lastTap = { button: button, at: event.timeStamp, x: event.clientX, y: event.clientY };
    }, true);
    e.live = h("div", { class: "qk-sr", role: "status", "aria-live": "polite" });
    e.root.appendChild(e.head); e.root.appendChild(e.stage); e.root.appendChild(e.live);
    mount.appendChild(e.root);

    /* wrapped ctx: adds up points from the runner, forwards everything else */
    e.c2 = Object.create(ctx);
    e.c2.award = function (n, label) { e.points += (n || 0); if (ctx.award) { return ctx.award(n, label); } return undefined; };

    e.later = function (fn, ms) {
      var id = setTimeout(function () { if (!e.dead) { fn(); } }, ms);
      e.timers.push(id);
      return id;
    };
    e.say = function (text) { e.live.textContent = ""; e.later(function () { e.live.textContent = text; }, 30); };
    e.show = function (node) {
      e.stage.textContent = "";
      e.stage.appendChild(node);
      var t = e.stage.querySelector("[data-sxg-head]");
      if (t) { try { t.focus({ preventScroll: false }); } catch (x) { t.focus(); } }
      else if (e.root.scrollIntoView) { try { e.root.scrollIntoView({ block: "start", behavior: "auto" }); } catch (y) { /* ignore */ } }
    };
    e.progress = function (i, n, label) {
      e.stepIndex = i; e.stepCount = n;
      e.stepEl.textContent = label || ("Step " + (i + 1) + " of " + n);
      e.barFill.style.width = Math.round((i / n) * 100) + "%";
    };
    e.skillLabel = function (id) { var s = D && D.skill ? D.skill(id) : null; return s ? s.label : id; };
    e.state = function (skill) {
      try { if (ENG && ENG.skillState) { return ENG.skillState(ctx.progress(), skill, Date.now()) || null; } } catch (x) { /* ignore */ }
      return null;
    };
    e.destroy = function () {
      e.dead = true;
      e.timers.forEach(function (id) { clearTimeout(id); });
      e.timers = [];
      e.runs.forEach(function (r) { try { r.destroy(); } catch (x) { /* ignore */ } });
      e.runs = [];
      mount.textContent = "";
    };
    return e;
  }

  /* ---------- step runner ---------- */
  function play(e, steps) {
    var i = 0;
    function go() {
      if (e.dead) { return; }
      if (i >= steps.length) { e.progress(steps.length, steps.length, "All done"); return; }
      var s = steps[i++];
      e.progress(i - 1, steps.length);
      s(go);
    }
    go();
  }

  /* ---------- card shell used by every step ---------- */
  function card(title, lead, extraClass) {
    var c = h("section", { class: "qk-panel sxg-card" + (extraClass ? " " + extraClass : "") });
    if (title) { c.appendChild(h("h2", { tabindex: "-1", "data-sxg-head": "1" }, title)); }
    if (lead) { c.appendChild(h("p", { class: "sxg-lead" }, lead)); }
    return c;
  }

  /* ---------- intro: ONE worked example, skippable ---------- */
  function introStep(e, spec) {
    return function (next) {
      var c = card(spec.title, spec.lead, "sxg-intro");
      c.insertBefore(h("span", { class: "qk-eyebrow sxg-eyebrow" }, "Worked example"), c.firstChild);
      var ex = h("div", { class: "sxg-example" });
      spec.example(ex);
      c.appendChild(ex);
      if (spec.points && spec.points.length) {
        c.appendChild(h("ul", { class: "sxg-points" }, spec.points.map(function (p) { return h("li", null, p); })));
      }
      c.appendChild(h("div", { class: "qk-row sxg-row" },
        btn(spec.cta || "Got it — let's go", function () { next(); }, "qk-btn-primary"),
        btn("Skip", function () { next(); }, "qk-btn-ghost", { "aria-label": "Skip the intro" })));
      e.show(c);
    };
  }

  /* ---------- quick pick: one question at a time, buttons ---------- */
  /* o = {title, lead, items:[{parts|text, ask, choices, answer, why, hint, tag}]} */
  function quickPickStep(e, o) {
    return function (next) {
      var idx = 0, right = 0;
      function ask() {
        if (e.dead) { return; }
        var it = o.items[idx], tries = 0, locked = false;
        var c = card(o.title, idx === 0 ? o.lead : null, "sxg-quick");
        c.appendChild(h("p", { class: "sxg-count" }, "Question " + (idx + 1) + " of " + o.items.length + (it.tag ? " · " + it.tag : "")));
        if (it.parts) { c.appendChild(h("div", { class: "sxg-sentence" }, marked(it.parts))); }
        else if (it.text) { c.appendChild(h("div", { class: "sxg-sentence" }, h("p", { class: "sxg-line" }, it.text))); }
        if (it.ask) { c.appendChild(h("p", { class: "sxg-ask" }, it.ask)); }
        var fb = h("div", { class: "sxg-fb", role: "status", "aria-live": "polite" });
        var nextBtn = btn(idx + 1 < o.items.length ? "Next" : "Continue", function () { idx++; if (idx < o.items.length) { ask(); } else { next({ right: right, total: o.items.length }); } }, "qk-btn-primary sxg-nextbtn");
        nextBtn.hidden = true;
        var list = h("div", { class: "sxg-choices" + (it.choices.length > 3 ? " sxg-choices-4" : "") });
        var buttons = it.choices.map(function (label, k) {
          var b = btn(label, function () { pick(k); }, "qk-btn-ghost sxg-choice");
          list.appendChild(b);
          return b;
        });
        function mark(k, ok) {
          var b = buttons[k];
          b.classList.add(ok ? "is-right" : "is-miss");
          b.appendChild(h("span", { class: "sxg-tick" }, ok ? " ✓ right" : " ✗ not this one"));
          b.disabled = true;
        }
        function finish(wasClean) {
          locked = true;
          buttons.forEach(function (b) { b.disabled = true; });
          if (wasClean) { right++; }
          nextBtn.hidden = false;
          try { nextBtn.focus(); } catch (x) { /* ignore */ }
        }
        function pick(k) {
          if (locked) { return; }
          if (k === it.answer) {
            mark(k, true);
            fb.className = "sxg-fb is-right";
            fb.textContent = (tries === 0 ? "Yes! " : "That's it. ") + (it.why || "");
            finish(tries === 0);
          } else {
            tries++;
            mark(k, false);
            var last = tries >= 2 || it.choices.length <= 2;
            if (!last) {
              fb.className = "sxg-fb is-try";
              fb.textContent = "Not quite — look again. " + (it.hint || "");
            } else {
              mark(it.answer, true);
              fb.className = "sxg-fb is-try";
              fb.textContent = "Here it is. " + (it.why || "");
              finish(false);
            }
          }
        }
        c.appendChild(list); c.appendChild(fb); c.appendChild(h("div", { class: "qk-row sxg-row" }, nextBtn));
        e.show(c);
      }
      ask();
    };
  }

  /* ---------- drop-downs (sentence frames with <select>) ---------- */
  /* o = {title, lead, rows:[{pre, post, choices, answer, why}]} */
  function dropStep(e, o) {
    return function (next) {
      var c = card(o.title, o.lead, "sxg-drops");
      var checks = 0;
      var rows = o.rows.map(function (r) {
        var sel = h("select", { class: "sxg-select", "aria-label": (r.label || r.pre || "Choose") });
        sel.appendChild(h("option", { value: "" }, "choose…"));
        r.choices.forEach(function (ch, k) { sel.appendChild(h("option", { value: String(k) }, ch)); });
        var mk = h("span", { class: "sxg-rowmark", "aria-live": "polite" });
        var line = h("div", { class: "sxg-droprow" }, h("span", null, r.pre || ""), sel, h("span", null, r.post || ""), mk);
        c.appendChild(line);
        return { r: r, sel: sel, mk: mk, line: line };
      });
      var fb = h("div", { class: "sxg-fb", role: "status", "aria-live": "polite" });
      var go = btn("Check", check, "qk-btn-primary");
      go.disabled = true;
      function ready() { return rows.every(function (x) { return x.sel.value !== ""; }); }
      rows.forEach(function (x) { x.sel.addEventListener("change", function () { go.disabled = !ready() || go.dataset.done === "1"; x.mk.textContent = ""; x.line.classList.remove("is-right", "is-miss"); }); });
      function check() {
        checks++;
        var wrong = 0;
        rows.forEach(function (x) {
          var ok = Number(x.sel.value) === x.r.answer;
          if (!ok) {
            wrong++;
            if (checks >= 2) { x.sel.value = String(x.r.answer); }
          }
          x.line.classList.toggle("is-right", ok || checks >= 2);
          x.line.classList.toggle("is-miss", !ok && checks < 2);
          x.mk.textContent = ok ? " ✓" : (checks >= 2 ? " ✓ (fixed for you)" : " ✗ look again");
          x.sel.disabled = ok || checks >= 2;
        });
        if (!wrong || checks >= 2) {
          fb.className = "sxg-fb is-right";
          fb.textContent = wrong ? "Here are the right ones. " + o.rows.map(function (r) { return r.why || ""; }).join(" ") : "All set. " + (o.done || "");
          go.dataset.done = "1"; go.disabled = true;
          rows.forEach(function (x) { x.sel.disabled = true; });
          cont.hidden = false;
        } else {
          fb.className = "sxg-fb is-try";
          fb.textContent = wrong + (wrong === 1 ? " answer is" : " answers are") + " not right yet. Change them and check again.";
          go.disabled = !ready();
        }
      }
      var cont = btn("Continue", function () { next(); }, "qk-btn-primary");
      cont.hidden = true;
      c.appendChild(fb);
      c.appendChild(h("div", { class: "qk-row sxg-row" }, go, cont));
      e.show(c);
    };
  }

  /* ---------- tile matching: tap a slot and a tile (either order) ---------- */
  /* o = {title, lead, tiles:[str], slots:[{badge, line, accept(tile,placed)->bool, reject(tile)->msg}], layout:"grid"|"list"} */
  function matchStep(e, o) {
    return function (next) {
      var c = card(o.title, o.lead, "sxg-match sxg-match-" + (o.layout || "grid"));
      var placed = {}, used = {}, selSlot = -1, selTile = null, filled = 0;
      var fb = h("div", { class: "sxg-fb", role: "status", "aria-live": "polite" });
      var slotWrap = h("div", { class: "sxg-slots" });
      var bank = h("div", { class: "sxg-bank", role: "group", "aria-label": "Word tiles" });
      var slotBtns = o.slots.map(function (s, i) {
        var b = h("button", { type: "button", class: "sxg-slot", onclick: function () { pickSlot(i); } },
          h("span", { class: "sxg-slot-badge" }, s.badge || ""),
          s.line ? h("span", { class: "sxg-slot-line" }, s.line) : null,
          h("span", { class: "sxg-slot-fill" }, "?"));
        slotWrap.appendChild(b);
        return b;
      });
      var tileBtns = o.tiles.map(function (t) {
        var b = h("button", { type: "button", class: "sxg-tile", "aria-pressed": "false", onclick: function () { pickTile(t); } }, t);
        bank.appendChild(b);
        return b;
      });
      function label(i) {
        var s = o.slots[i];
        slotBtns[i].setAttribute("aria-label", "Spot " + (s.badge || (i + 1)) + (s.line ? ", " + s.line : "") + (placed[i] ? ": " + placed[i] : ", empty"));
      }
      o.slots.forEach(function (s, i) { label(i); });
      function refresh() {
        slotBtns.forEach(function (b, i) { b.classList.toggle("is-sel", i === selSlot); b.setAttribute("aria-pressed", i === selSlot ? "true" : "false"); });
        tileBtns.forEach(function (b, k) { b.classList.toggle("is-sel", o.tiles[k] === selTile && !used[o.tiles[k]]); b.setAttribute("aria-pressed", (o.tiles[k] === selTile && !used[o.tiles[k]]) ? "true" : "false"); });
      }
      function attempt() {
        if (selSlot < 0 || selTile === null) { refresh(); return; }
        var i = selSlot, t = selTile;
        selSlot = -1; selTile = null;
        var s = o.slots[i];
        if (s.accept(t, placed)) {
          placed[i] = t; used[t] = true; filled++;
          slotBtns[i].classList.add("is-filled");
          slotBtns[i].querySelector(".sxg-slot-fill").textContent = t;
          label(i);
          tileBtns.forEach(function (b, k) { if (o.tiles[k] === t) { b.disabled = true; b.classList.add("is-used"); } });
          fb.className = "sxg-fb is-right"; fb.textContent = "✓ " + (s.ok ? s.ok(t) : "That fits.");
          if (filled === o.slots.length) {
            fb.textContent = "✓ All in place. " + (o.done || "");
            cont.hidden = false;
            try { cont.focus(); } catch (x) { /* ignore */ }
          }
        } else {
          fb.className = "sxg-fb is-try"; fb.textContent = "Not quite — " + (s.reject ? s.reject(t) : "that tile does not fit here.");
        }
        refresh();
      }
      function pickSlot(i) { if (placed[i]) { return; } selSlot = (selSlot === i ? -1 : i); refresh(); attempt(); }
      function pickTile(t) { if (used[t]) { return; } selTile = (selTile === t ? null : t); refresh(); attempt(); }
      var cont = btn("Continue", function () { next(); }, "qk-btn-primary");
      cont.hidden = true;
      c.appendChild(h("p", { class: "sxg-hintline" }, "Tap a spot, then tap a tile. Either order works."));
      c.appendChild(slotWrap); c.appendChild(bank); c.appendChild(fb);
      c.appendChild(h("div", { class: "qk-row sxg-row" }, cont));
      e.show(c);
    };
  }

  /* ---------- one-card sorter (shelf) ---------- */
  /* o = {title, lead, bins:[{id,label,sub,glyph}], cards:[{t,sub,bin,why}]} */
  function sortStep(e, o) {
    return function (next) {
      var queue = o.cards.slice(), sorted = { }, misses = 0, total = o.cards.length;
      o.bins.forEach(function (b) { sorted[b.id] = []; });
      function show() {
        if (e.dead) { return; }
        if (!queue.length) {
          var d = card("All sorted", null, "sxg-sortdone");
          d.appendChild(h("p", { class: "sxg-lead" }, misses ? "You sorted every title. A few took a second look — that is how it sticks." : "Every title went to the right place first try."));
          d.appendChild(h("div", { class: "qk-row sxg-row" }, btn("Continue", function () { next(); }, "qk-btn-primary")));
          e.show(d);
          return;
        }
        var cur = queue[0], locked = false;
        var c = card(o.title, queue.length === total ? o.lead : null, "sxg-sort");
        c.appendChild(h("p", { class: "sxg-count" }, (total - queue.length) + " sorted · " + queue.length + " to go"));
        c.appendChild(h("div", { class: "sxg-bigcard" }, h("strong", null, cur.t), h("span", null, cur.sub)));
        var fb = h("div", { class: "sxg-fb", role: "status", "aria-live": "polite" });
        var row = h("div", { class: "sxg-bins" });
        var cont = btn("Next card", function () { show(); }, "qk-btn-primary");
        cont.hidden = true;
        o.bins.forEach(function (b) {
          row.appendChild(h("button", { type: "button", class: "sxg-bin qk-btn qk-btn-ghost", onclick: function () {
            if (locked) { return; }
            if (b.id === cur.bin) {
              locked = true; queue.shift(); sorted[b.id].push(cur.sub);
              fb.className = "sxg-fb is-right"; fb.textContent = "✓ " + cur.why;
              Array.prototype.forEach.call(row.querySelectorAll("button"), function (x) { x.disabled = true; });
              cont.hidden = false; try { cont.focus(); } catch (x) { /* ignore */ }
            } else {
              misses++; queue.push(queue.shift());
              fb.className = "sxg-fb is-try";
              fb.textContent = "Not quite. " + cur.why + (queue.length === 1 ? " Try this card again." : " That card will come back.");
              if (queue.length === 1) { cont.textContent = "Try this card again"; }
              locked = true;
              Array.prototype.forEach.call(row.querySelectorAll("button"), function (x) { x.disabled = true; });
              cont.hidden = false; try { cont.focus(); } catch (y) { /* ignore */ }
            }
          } }, h("span", { class: "sxg-binglyph", "aria-hidden": "true" }, b.glyph), h("span", { class: "sxg-binlabel" }, b.label), h("span", { class: "sxg-binsub" }, b.sub)));
        });
        c.appendChild(row); c.appendChild(fb); c.appendChild(h("div", { class: "qk-row sxg-row" }, cont));
        e.show(c);
      }
      show();
    };
  }

  /* ---------- playlist helpers ---------- */
  function validId(e, id) { return !!(e.D && e.D.byId && e.D.byId(id)); }
  function itemOf(e, id) { return e.D.byId(id); }

  /* ids for one skill: ENG.build("block") with a safe fallback to the practice pool */
  function skillIds(e, skill, n, exclude) {
    var ids = [];
    exclude = exclude || {};
    try { if (e.ENG && e.ENG.build) { ids = e.ENG.build("block", e.ctx.progress(), { skills: [skill], n: n, seed: seed() }) || []; } } catch (x) { ids = []; }
    ids = ids.filter(function (id, i) {
      var it = validId(e, id) ? itemOf(e, id) : null;
      return it && it.skill === skill && it.pool !== "t" && it.pool !== "m" && !exclude[id] && ids.indexOf(id) === i;
    });
    if (!ids.length) {
      ids = shuffle(e.D.bySkill(skill, "p")).filter(function (it) { return it.type !== "paragraph" && !exclude[it.id]; }).map(function (it) { return it.id; });
    }
    return ids.slice(0, n);
  }
  function mixedIds(e, skills, n) {
    var ids = [];
    try { if (e.ENG && e.ENG.build) { ids = e.ENG.build("mixed", e.ctx.progress(), { skills: skills, n: n, seed: seed() }) || []; } } catch (x) { ids = []; }
    ids = ids.filter(function (id, i) { return validId(e, id) && itemOf(e, id).pool !== "t" && ids.indexOf(id) === i; });
    if (ids.length < Math.min(n, 3)) {
      var lists = skills.map(function (s) { return shuffle(e.D.bySkill(s, "p")).filter(function (it) { return it.type !== "paragraph"; }); });
      ids = [];
      for (var r = 0; ids.length < n && r < n; r++) {
        lists.forEach(function (l) { if (l[r] && ids.length < n) { ids.push(l[r].id); } });
      }
      ids = ids.map(function (x) { return typeof x === "string" ? x : x.id; });
    }
    return ids.slice(0, n);
  }

  /* run one list through the runner (practice mode) and collect what it returns */
  function runIds(e, ids, label, cb) {
    var done = {};
    e.answers.forEach(function (a) { done[a.qid] = true; });
    ids = ids.filter(function (id) { return validId(e, id) && !done[id]; });
    if (!ids.length) { cb(null); return; }
    ids.forEach(function (id) { e.used[id] = true; });
    var RUN = window.SX_RUN;
    var wrap = h("div", { class: "sxg-runwrap" });
    if (label) { wrap.appendChild(h("p", { class: "sxg-runlabel" }, label)); }
    var box = h("div", { class: "sxg-run" });
    wrap.appendChild(box);
    e.stage.textContent = "";
    e.stage.appendChild(wrap);
    if (!RUN || !RUN.start) {
      box.appendChild(h("p", { class: "sxg-lead" }, "The question board is not loaded. Go back and try again."));
      box.appendChild(btn("Skip this part", function () { cb(null); }, "qk-btn-primary"));
      return;
    }
    var handle = null, closed = false;
    try {
      handle = RUN.start(box, { ids: ids, avoid: Object.keys(e.used).concat(Object.keys(done)), mode: "practice", ctx: e.c2, title: label || e.title, onDone: function (summary) {
        if (closed) { return; }
        closed = true;
        if (summary) {
          (summary.answers || []).forEach(function (a) { e.answers.push(a); });
          (summary.missed || []).forEach(function (m) { if (e.missed.indexOf(m) < 0) { e.missed.push(m); } });
        }
        e.later(function () {
          if (handle) { try { handle.destroy(); } catch (x) { /* ignore */ } e.runs = e.runs.filter(function (r) { return r !== handle; }); }
          cb(summary || null);
        }, 0);
      } });
      if (handle) { e.runs.push(handle); }
    } catch (x) {
      box.appendChild(h("p", { class: "sxg-lead" }, "Something went wrong with the question board. Skip this part."));
      box.appendChild(btn("Skip this part", function () { cb(null); }, "qk-btn-primary"));
    }
  }

  /* a skill block: up to 4 items (2 when the skill already looks clean), two at a time, stopping early once locked */
  function blockStep(e, skill, label, opts) {
    opts = opts || {};
    return function (next) {
      var st = e.state(skill);
      var n = opts.n || ((st && st.clean >= 1) ? 2 : 4);
      var ids = skillIds(e, skill, n, opts.exclude);
      ids.forEach(function (id) { e.used[id] = true; });
      var pos = 0;
      function more() {
        if (e.dead) { return; }
        if (pos >= ids.length) { next(); return; }
        if (pos > 0) {
          var s = e.state(skill);
          if (s && (s.state === "tonight" || s.state === "in")) {
            e.say(e.skillLabel(skill) + " is locked for tonight. Moving on.");
            next(); return;
          }
        }
        var part = ids.slice(pos, pos + 2);
        pos += 2;
        runIds(e, part, label, function () { more(); });
      }
      more();
    };
  }

  /* run an explicit list in chunks (used for pattern groups) */
  function listStep(e, ids, label) {
    return function (next) {
      if (!ids.length) { next(); return; }
      runIds(e, ids, label, function () { next(); });
    };
  }

  /* ---------- finish ---------- */
  function finishStep(e, recap) {
    return function () {
      if (e.finished || e.dead) { return; }
      e.finished = true;
      e.progress(1, 1, "All done");
      var by = {}, total = e.answers.length, clean = 0;
      e.answers.forEach(function (a) {
        var s = a.skill || "x";
        by[s] = by[s] || { clean: 0, total: 0 };
        by[s].total++;
        if (a.firstCorrect && !a.hintUsed) { by[s].clean++; clean++; }
      });
      var strong = [], again = [];
      Object.keys(by).forEach(function (s) {
        if (!e.D.skill || !e.D.skill(s)) { return; }
        var nm = (e.D.skill(s) && e.D.skill(s).car) || e.skillLabel(s);
        if (by[s].clean / by[s].total >= 0.5) { strong.push(nm); } else { again.push(nm); }
      });
      var note = "";
      if (strong.length) { note += "You got stronger at: " + joinList(strong) + ". "; }
      if (again.length) { note += "Worth one more look: " + joinList(again) + ". "; }
      note += recap || "";
      var summary = { title: e.title + " — done", correct: clean, total: total, points: e.points, note: note.trim() };
      try { if (e.ctx.done) { e.ctx.done(summary); } } catch (x) { /* shell problem must not break the game */ }
    };
  }

  function make(key, build) {
    G[key] = function (mount, ctx, opts) {
      var e = Env(mount, ctx || {}, key);
      try { play(e, build(e, opts || {})); }
      catch (x) {
        e.stage.textContent = "";
        e.stage.appendChild(card("This game could not start", "Please go back and try again."));
        if (window.console && console.error) { console.error(x); }
      }
      return { destroy: function () { e.destroy(); } };
    };
  }

  /* =====================================================================
     HITCHES — the nine subordinate conjunctions (sc-terms, sc-find)
     ===================================================================== */
  make("hitches", function (e) {
    var NINE = (e.D.CONJ && e.D.CONJ.subordinate) || ["after", "as", "before", "once", "since", "when", "whenever", "while", "until"];
    var order = NINE.slice().sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; });
    var slots = order.map(function (w) {
      var first = w.charAt(0);
      return {
        badge: first.toUpperCase(),
        accept: function (t, placed) {
          if (NINE.indexOf(t) < 0 || t.charAt(0) !== first) { return false; }
          return true;
        },
        reject: function (t) {
          if (t === "and" || t === "but" || t === "or") { return "“" + t + "” is a coupler. It joins two engines. It is not one of the nine hitches."; }
          if (NINE.indexOf(t) < 0) { return "“" + t + "” is not one of the nine hitches."; }
          return "“" + t + "” does not start with " + first.toUpperCase() + ".";
        },
        ok: function (t) { return "“" + t + "” is a hitch."; }
      };
    });
    /* each tile only goes where its first letter matches; duplicates in a letter group fill any open slot of that letter */
    return [
      introStep(e, {
        title: "A hitch pulls a trailer",
        lead: "A hitch (subordinate conjunction) starts a trailer (dependent clause). The trailer cannot stand alone.",
        example: function (box) {
          box.appendChild(chunks([["The ferry waited", "engine"], ["until", "hitch"], ["the fog lifted.", "trailer"]]));
          box.appendChild(h("p", { class: "sxg-cap" }, "“The ferry waited.” can stand alone. “until the fog lifted” cannot."));
        },
        points: ["The nine hitches: when, whenever, while · before, after, until · as, once, since.", "And, but, and or are couplers. They are not hitches."]
      }),
      matchStep(e, {
        title: "Rebuild the nine hitches",
        lead: "Each spot shows a first letter. Put in a word that starts with it. Four tiles are not hitches.",
        tiles: shuffle(NINE.concat(["and", "but", "or", "so"])),
        slots: slots,
        done: "Say them in three groups: when, whenever, while · before, after, until · as, once, since."
      }),
      dropStep(e, {
        title: "Say what they mean",
        lead: "Pick the word that fits each gap.",
        rows: [
          { label: "Clause that can stand alone", choices: ["An independent", "A dependent"], answer: 0, post: "clause can stand alone as a sentence.", why: "An independent clause can stand alone." },
          { label: "Clause that cannot stand alone", choices: ["An independent", "A dependent"], answer: 1, post: "clause cannot stand alone.", why: "A dependent clause cannot stand alone." },
          { pre: "A subordinate conjunction begins", choices: ["a dependent", "an independent"], answer: 0, post: "clause.", why: "A hitch begins a dependent clause." },
          { pre: "A coupler (and, but, or) can join two", choices: ["independent", "dependent"], answer: 0, post: "clauses.", why: "A coupler joins two independent clauses." }
        ],
        done: "Engines stand alone. Trailers need an engine."
      }),
      blockStep(e, "sc-terms", "Hitch words and meanings"),
      blockStep(e, "sc-find", "Find the hitch"),
      finishStep(e, "The nine hitches: when, whenever, while · before, after, until · as, once, since.")
    ];
  });

  /* =====================================================================
     COUPLER — find, paint, finish, swap the trailer (sc-find, sc-clauses, sc-build)
     ===================================================================== */
  var SAFE_LOWER = ["the", "a", "an", "my", "our", "his", "her", "their", "this", "that", "these", "those", "we", "they", "you", "he", "she", "it", "some", "every", "many", "all", "each", "most", "two", "three", "four"];

  function swapData(e, item) {
    var M = e.M, w;
    try { w = M.parse(item.ans); } catch (x) { return null; }
    var en = item.engine, tr = item.trailer;
    if (!en || !tr || en.length !== 2 || tr.length !== 2) { return null; }
    var trailerLast = tr[0] > en[1];
    var last = w.length - 1, finalMark = ".";
    for (var i = 0; i < w.length; i++) {
      if (w[i].pre.length || w[i].lock || w[i].form) { return null; }
      var ends = (i === en[1] || i === tr[1]);
      if (w[i].post.length && !ends) { return null; }
      if (i === last) {
        var m = w[i].post.map(function (p) { return p.m; });
        if (m.length !== 1 || [".", "?", "!"].indexOf(m[0]) < 0) { return null; }
        finalMark = m[0];
      } else if (w[i].post.length) {
        var mm = w[i].post.map(function (p) { return p.m; });
        if (!(mm.length === 1 && mm[0] === ",")) { return null; }
      }
    }
    function piece(from, to, cap) {
      var out = [];
      for (var k = from; k <= to; k++) {
        var c = M.copy([w[k]])[0];
        c.pre = []; c.post = [];
        if (k === from) {
          if (!cap && c.cap && SAFE_LOWER.indexOf(c.t) < 0) { return null; }
          c.cap = cap;
        }
        out.push(M.wordText(c));
      }
      return out.join(" ");
    }
    var E = piece(en[0], en[1], false), T = piece(tr[0], tr[1], false);
    var Ecap = piece(en[0], en[1], true), Tcap = piece(tr[0], tr[1], true);
    if (E === null || T === null || Ecap === null || Tcap === null) { return null; }
    if (trailerLast) {
      return { trailerLast: true, E: E, T: T, original: Ecap + " " + T + finalMark, swapped: Tcap + ", " + E + finalMark, swappedNoComma: Tcap + " " + E + finalMark };
    }
    return { trailerLast: false, E: E, T: T, original: Tcap + ", " + E + finalMark, swapped: Ecap + " " + T + finalMark, swappedNoComma: Ecap + ", " + T + finalMark };
  }

  function swapBonusStep(e) {
    return function (next) {
      var pool = shuffle(e.D.bySkill("sc-clauses", "p").filter(function (it) { return it.type === "paint"; }));
      var data = null, item = null;
      for (var i = 0; i < pool.length && !data; i++) { data = swapData(e, pool[i]); item = data ? pool[i] : null; }
      if (!data) { next(); return; }
      var c = card("Bonus: swap the trailer", "Move one chunk to change the order. Then decide on the comma.", "sxg-swap");
      c.appendChild(h("p", { class: "sxg-count" }, "Start with:"));
      c.appendChild(h("div", { class: "sxg-sentence" }, h("p", { class: "sxg-line" }, data.original)));
      c.appendChild(h("p", { class: "sxg-ask" }, "Swap them. Tap the chunk that goes FIRST in the new sentence."));
      var fb = h("div", { class: "sxg-fb", role: "status", "aria-live": "polite" });
      var area = h("div", { class: "sxg-swaparea" });
      var tries = 0, clean = true;
      var want = data.trailerLast ? "T" : "E";
      var picks = h("div", { class: "sxg-choices" });
      [["T", data.T, "TRAILER · dependent"], ["E", data.E, "ENGINE · independent"]].forEach(function (p) {
        picks.appendChild(h("button", { type: "button", class: "qk-btn qk-btn-ghost sxg-chunkbtn sxg-k-" + (p[0] === "T" ? "trailer" : "engine"), onclick: function () {
          if (p[0] === want) { step2(); }
          else {
            clean = false; tries++;
            fb.className = "sxg-fb is-try";
            fb.textContent = "That chunk already goes first. Try the other chunk.";
          }
        } }, h("span", { class: "sxg-ct" }, p[1]), h("span", { class: "sxg-cl" }, p[2])));
      });
      function step2() {
        var needComma = data.trailerLast; /* trailer now first -> comma after it; trailer now last -> no comma */
        area.textContent = "";
        fb.className = "sxg-fb"; fb.textContent = "";
        picks.hidden = true;
        var newFirst = data.trailerLast ? data.T : data.E;
        var newSecond = data.trailerLast ? data.E : data.T;
        var preview = cap1(newFirst) + " ___ " + newSecond + ".";
        area.appendChild(h("p", { class: "sxg-ask" }, "Now the trailer is " + (needComma ? "first" : "last") + ". Does the sentence need a comma where the gap is?"));
        area.appendChild(h("div", { class: "sxg-sentence" }, h("p", { class: "sxg-line" }, preview)));
        var row = h("div", { class: "sxg-choices" });
        [["Yes, add a comma", true], ["No comma", false]].forEach(function (o) {
          row.appendChild(btn(o[0], function () {
            var right = o[1] === needComma;
            if (!right) { clean = false; }
            Array.prototype.forEach.call(row.querySelectorAll("button"), function (b) { b.disabled = true; });
            area.appendChild(h("div", { class: "sxg-sentence sxg-final" }, h("p", { class: "sxg-line" }, data.swapped)));
            fb.className = "sxg-fb " + (right ? "is-right" : "is-try");
            fb.textContent = (right ? "✓ " : "Not quite — ") + (needComma ? "A dependent clause that comes first takes a comma after it." : "When the dependent clause comes last, no comma is needed.");
            if (clean && e.c2.award) { e.c2.award(3, "Swap bonus"); }
            var go = btn("Continue", function () { next(); }, "qk-btn-primary");
            area.appendChild(h("div", { class: "qk-row sxg-row" }, go));
            try { go.focus(); } catch (x) { /* ignore */ }
          }, "qk-btn-ghost sxg-choice"));
        });
        area.appendChild(row);
        e.say("Now decide on the comma.");
      }
      c.appendChild(picks); c.appendChild(area); c.appendChild(fb);
      c.appendChild(h("div", { class: "qk-row sxg-row" }, btn("Skip the bonus", function () { next(); }, "qk-btn-ghost")));
      e.show(c);
    };
  }

  function paperStep(e) {
    return function (next) {
      var nine = (e.D.CONJ && e.D.CONJ.subordinate) || ["when"];
      var word = nine[Math.floor(Math.random() * nine.length)];
      var c = card("Optional: one sentence on paper", "Takes about a minute. Write it, then check yourself.", "sxg-paper");
      c.appendChild(h("p", { class: "sxg-ask" }, "Write a sentence that STARTS with the hitch “" + word + "”. Put the trailer first, then a comma, then an engine."));
      var list = h("div", { class: "sxg-checks" });
      var boxes = [
        "My sentence starts with “" + word + "”.",
        "The part with “" + word + "” cannot stand alone, and the part after the comma can.",
        "I put a comma after the trailer."
      ].map(function (t, i) {
        var id = "sxg-pp" + i + "-" + Math.floor(Math.random() * 1e6);
        var cb = h("input", { type: "checkbox", id: id, class: "sxg-cb" });
        list.appendChild(h("label", { class: "sxg-checkrow", for: id }, cb, h("span", null, t)));
        return cb;
      });
      var fb = h("div", { class: "sxg-fb", role: "status", "aria-live": "polite" });
      var chk = btn("Check myself", function () {
        var n = boxes.filter(function (b) { return b.checked; }).length;
        fb.className = "sxg-fb " + (n === 3 ? "is-right" : "is-try");
        fb.textContent = n === 3 ? "3 of 3. Your trailer-first sentence is built right." : n + " of 3. Look at the unticked ones and fix your sentence, then tick them.";
      }, "qk-btn-primary");
      c.appendChild(list); c.appendChild(fb);
      c.appendChild(h("div", { class: "qk-row sxg-row" }, chk, btn("Finish", function () { next(); }, "qk-btn-ghost")));
      e.show(c);
    };
  }

  make("coupler", function (e) {
    return [
      introStep(e, {
        title: "Find the hitch, then the engine",
        lead: "Cover the trailer. If the rest can stand alone, that is the engine.",
        example: function (box) {
          box.appendChild(chunks([["Rain tapped the window", "engine"], ["while", "hitch"], ["we baked bread.", "trailer"]]));
          box.appendChild(h("p", { class: "sxg-cap" }, "Swap them: “While we baked bread, rain tapped the window.” A trailer that comes first gets a comma."));
        },
        points: ["Hitch first, trailer after it.", "Trailer first → comma. Trailer last → no comma."]
      }),
      blockStep(e, "sc-find", "Tap the hitch"),
      blockStep(e, "sc-clauses", "Paint the engine and the trailer"),
      blockStep(e, "sc-build", "Finish the train"),
      swapBonusStep(e),
      paperStep(e),
      finishStep(e, "Trailers start with a hitch. A trailer in front takes a comma.")
    ];
  });

  /* =====================================================================
     CASEFILES — series, series-job, compound, address-yesno
     ===================================================================== */
  var CASES = ["Series: 3 or more things", "Two engines joined by and, but, or or", "Name spoken to, or yes/no", "No comma needed"];
  var CASE_WHY = [
    "A series of three or more needs commas, including the one before and.",
    "Two engines joined by and, but, or or need a comma before the joiner.",
    "Commas set off the name of the person spoken to, and yes or no.",
    "Two things joined by and, one engine with two verbs, or two subjects need no comma."
  ];
  function caseOf(e, item) {
    var fam = e.D.families()[item.family], side = fam ? fam.side : null;
    if (item.skill === "series-job" || !fam || (item.type !== "edit" && item.type !== "combine")) { return -1; }
    if (side === "leave") { return 3; }
    if (item.skill === "series") { return 0; }
    if (item.skill === "compound") { return 1; }
    if (item.skill === "address-yesno") { return 2; }
    return -1;
  }
  function caseAsk(e, item, next) {
    var idx = caseOf(e, item);
    if (idx < 0) { next(); return; }
    var fam = e.D.families()[item.family];
    var why = idx === 3 ? (item.why || fam.why) : CASE_WHY[idx];
    var c = card("Which case is it?", "Name the case before you fix the commas.", "sxg-case");
    var sentence = "";
    if (item.type === "combine") { sentence = [item.a, item.b].filter(Boolean).join(" "); }
    else { try { sentence = e.M.cleanText(e.M.puzzle(item).start); } catch (x) { sentence = ""; } }
    if (sentence) { c.appendChild(h("div", { class: "sxg-sentence" }, h("p", { class: "sxg-line" }, sentence))); }
    var sel = h("select", { class: "sxg-select", "aria-label": "Which case is it?" });
    sel.appendChild(h("option", { value: "" }, "choose the case…"));
    CASES.forEach(function (t, k) { sel.appendChild(h("option", { value: String(k) }, t)); });
    var fb = h("div", { class: "sxg-fb", role: "status", "aria-live": "polite" });
    var tries = 0;
    var go = btn("Check the case", function () {
      var v = Number(sel.value);
      if (v === idx) {
        fb.className = "sxg-fb is-right"; fb.textContent = "✓ " + why;
        sel.disabled = true; go.hidden = true; cont.hidden = false;
        try { cont.focus(); } catch (x) { /* ignore */ }
      } else {
        tries++;
        if (tries >= 2) {
          sel.value = String(idx); sel.disabled = true; go.hidden = true; cont.hidden = false;
          fb.className = "sxg-fb is-try"; fb.textContent = "It is: " + CASES[idx] + ". " + why;
        } else {
          fb.className = "sxg-fb is-try"; fb.textContent = "Not quite — look again. " + (fam.hint || "Count the things. Could each side stand alone?");
        }
      }
    }, "qk-btn-primary");
    go.disabled = true;
    sel.addEventListener("change", function () { go.disabled = sel.value === ""; });
    var cont = btn("Fix it", function () { next(); }, "qk-btn-primary");
    cont.hidden = true;
    c.appendChild(h("div", { class: "sxg-droprow" }, sel));
    c.appendChild(fb);
    c.appendChild(h("div", { class: "qk-row sxg-row" }, go, cont));
    e.show(c);
  }

  function mixedWithCases(e, ids) {
    return function (next) {
      var pos = 0;
      function go() {
        if (e.dead) { return; }
        if (pos >= ids.length) { next(); return; }
        if (e.answers.some(function (a) { return a.qid === ids[pos]; })) { pos++; go(); return; }
        var third = (pos + 1) % 3 === 0;
        /* items 1 and 2 together; item 3 alone, after its case question */
        var part = third ? [ids[pos]] : ids.slice(pos, pos + 2 - (pos % 3));
        var run = function () { pos += part.length; runIds(e, part, "Mixed case files", function () { go(); }); };
        if (third) { caseAsk(e, itemOf(e, ids[pos]), run); } else { run(); }
      }
      go();
    };
  }

  make("casefiles", function (e) {
    var skills = ["series", "series-job", "compound", "address-yesno"];
    var names = { series: "Case file 1: Series", "series-job": "Case file 2: What is the series doing?", compound: "Case file 3: Two engines or one", "address-yesno": "Case file 4: Names and yes/no" };
    var steps = [
      introStep(e, {
        title: "Three or more? Commas.",
        lead: "Ask: action verb + what? The answers are direct objects. A list of three or more gets commas, including before “and”.",
        example: function (box) {
          box.appendChild(marked(["Pip packed jars", { m: "," }, " rope", { m: "," }, " and tape."]));
          box.appendChild(h("p", { class: "sxg-cap" }, "Packed what? Jars, rope, tape: direct objects. Three things, so commas. Only two (“jars and rope”)? No comma."));
        },
        points: ["Two engines joined by and, but, or or: comma before the joiner.", "One engine with two verbs or two subjects: no comma."]
      })
    ];
    skills.forEach(function (s) { steps.push(blockStep(e, s, names[s], {})); });
    steps.push(function (next) {
      var ids = mixedIds(e, skills, 6);
      mixedWithCases(e, ids)(next);
    });
    steps.push(finishStep(e, "Lists of three or more need commas. Two engines need a comma before the joiner. Two things or two verbs need none."));
    return steps;
  });

  /* =====================================================================
     SPLICE — combine pairs, then the paragraph rewrite (compound)
     ===================================================================== */
  make("splice", function (e) {
    var drill = [
      { parts: ["The bakery opened at six and the line wrapped around the corner."], ask: "Put a comma before “and”?", choices: ["Yes: two engines", "No comma"], answer: 0, why: "“The bakery opened at six” and “the line wrapped around the corner” can both stand alone. Put a comma before “and.”", hint: "Could each side stand alone?" },
      { parts: ["Juno found a seat and opened her book."], ask: "Put a comma before “and”?", choices: ["Yes: two engines", "No comma"], answer: 1, why: "Juno did both things. One subject, two verbs: no comma.", hint: "Who does the second action?" },
      { parts: ["We wanted to swim but the pool was closed."], ask: "Put a comma before “but”?", choices: ["Yes: two engines", "No comma"], answer: 0, why: "“We wanted to swim” and “the pool was closed” can both stand alone. Put a comma before “but.”", hint: "Does each side have its own subject and verb?" },
      { parts: ["Dad and Jo painted the shed."], ask: "Put a comma before “and”?", choices: ["Yes: two engines", "No comma"], answer: 1, why: "“Dad and Jo” is one subject. No comma inside a compound subject.", hint: "What comes after “and”: a new sentence or a name?" }
    ];
    var compound = e.D.bySkill("compound", "p");
    var paragraph = shuffle(compound.filter(function (it) { return it.type === "paragraph"; }))[0];
    if (paragraph) {
      paragraph.parts.forEach(function (part) { if (part.id) { e.used[part.id] = true; } });
    }
    var pairs = shuffle(compound.filter(function (it) {
      return it.type === "combine" && !e.used[it.id];
    })).slice(0, 4).map(function (it) { return it.id; });
    return [
      introStep(e, {
        title: "Two engines, one coupler",
        lead: "Pick the joiner by meaning, then add the comma before it.",
        example: function (box) {
          box.appendChild(chunks([["The tide came in", "engine"], [", and", "coupler", "COUPLER + comma"], ["our sand castle melted.", "engine"]]));
          box.appendChild(h("p", { class: "sxg-cap" }, "and = adds · but = contrast · or = choice. A coupler only gets a comma when BOTH sides can stand alone."));
        }
      }),
      quickPickStep(e, { title: "Engine check", lead: "Decide before you join anything.", items: shuffle(drill) }),
      listStep(e, pairs, "Splice Shop: join the pair"),
      listStep(e, paragraph ? [paragraph.id] : [], "Splice Shop: rewrite the paragraph"),
      finishStep(e, "When “and,” “but,” or “or” joins two parts, use a comma before the joining word if both parts can stand alone. Lists of three or more items have their own comma rule.")
    ];
  });

  /* =====================================================================
     CONDUCTOR — quotation ladder (quotes)
     ===================================================================== */
  function quotePattern(e, item) {
    if (item.type !== "edit") { return "other"; }
    var w;
    try { w = e.M.parse(item.ans); } catch (x) { return "other"; }
    var opens = 0, closeIdx = -1, firstOpen = -1;
    w.forEach(function (x, i) {
      opens += x.pre.length;
      if (x.pre.length && firstOpen < 0) { firstOpen = i; }
      if (x.post.some(function (p) { return p.m === '"'; }) && closeIdx < 0) { closeIdx = i; }
    });
    if (opens >= 2) { return "split"; }
    if (closeIdx >= 0 && w[closeIdx].post.some(function (p) { return p.m === "?" || p.m === "!"; })) { return "end"; }
    if (firstOpen === 0) { return "last"; }
    return "first";
  }
  var PATTERNS = [
    { id: "last", name: "Tag last", ex: ["“The gate is stuck", { m: "," }, "” said Ravi."], note: "The speaker tag comes last. The comma goes INSIDE the closing quotation mark." },
    { id: "first", name: "Tag first", ex: ["Ravi said", { m: "," }, " “The gate is stuck", { m: "." }, "”"], note: "Comma after the tag. The period goes INSIDE the closing quotation mark." },
    { id: "end", name: "Question or exclamation", ex: ["“Is the gate stuck", { m: "?" }, "” asked Ravi."], note: "A ? or ! that belongs to the quote stays inside it. Start the tag with a small letter unless it begins with a name or I." },
    { id: "split", name: "Split quote", ex: ["“The gate", { m: "," }, "” said Ravi", { m: "," }, " “is stuck.”"], note: "Two pieces of one sentence. Commas on both sides of the tag. The second piece starts with a small letter, except for I and names." }
  ];

  make("conductor", function (e) {
    var steps = [
      introStep(e, {
        title: "Put every speech mark in its seat",
        lead: "Quotation marks wrap the exact words someone says. Commas and periods go inside the closing mark.",
        example: function (box) {
          box.appendChild(marked(["“We fixed the gate", { m: "," }, "” said Ravi."]));
          box.appendChild(h("p", { class: "sxg-cap" }, "The words he said are inside the marks. The comma sits inside, before the closing mark."));
        },
        points: ["Four patterns: tag last · tag first · ? or ! · split.", "You get help first, then less, then none."]
      })
    ];
    var pool = skillIds(e, "quotes", 12);
    e.D.bySkill("quotes", "p").forEach(function (it) { if (pool.indexOf(it.id) < 0 && it.type !== "paragraph") { pool.push(it.id); } });
    var groups = { last: [], first: [], end: [], split: [], other: [] };
    pool.forEach(function (id) { var it = itemOf(e, id); groups[quotePattern(e, it)].push(id); });
    var used = 0;
    PATTERNS.forEach(function (p, pi) {
      var ids = groups[p.id].slice(0, 2);
      if (!ids.length || used >= 8) { return; }
      used += ids.length;
      steps.push(function (next) {
        var c = card("Pattern " + (pi + 1) + " of 4: " + p.name, null, "sxg-pattern");
        c.appendChild(patternLadder(pi));
        c.appendChild(h("div", { class: "sxg-example" }, marked(p.ex), h("p", { class: "sxg-cap" }, p.note)));
        c.appendChild(h("div", { class: "qk-row sxg-row" }, btn("Try it", function () { next(); }, "qk-btn-primary"), btn("Skip", function () { next(); }, "qk-btn-ghost")));
        e.show(c);
      });
      steps.push(listStep(e, ids, "Quote Conductor · " + p.name));
    });
    var rest = groups.other.slice(0, 2);
    if (rest.length) { steps.push(listStep(e, rest, "Quote Conductor")); }
    if (steps.length === 1) { steps.push(blockStep(e, "quotes", "Quote Conductor")); }
    steps.push(finishStep(e, "Commas and periods go inside the closing quotation mark."));
    return steps;
  });
  function patternLadder(active) {
    var ol = h("ol", { class: "sxg-ladder", "aria-label": "Four patterns" });
    PATTERNS.forEach(function (p, i) {
      ol.appendChild(h("li", { class: i === active ? "is-now" : i < active ? "is-done" : "" }, (i < active ? "✓ " : i === active ? "● " : "○ ") + p.name));
    });
    return ol;
  }

  /* =====================================================================
     SHELF — underline or quotation marks (titles)
     ===================================================================== */
  make("shelf", function (e) {
    var cards = [
      { t: "The Midnight Bakery", sub: "a book", bin: "u", why: "A book is a long work: underline it." },
      { t: "Junior Gardener", sub: "a magazine", bin: "u", why: "A magazine is a long work: underline it." },
      { t: "The Harbor Gazette", sub: "a newspaper", bin: "u", why: "A newspaper is a long work: underline it." },
      { t: "Race to the Lighthouse", sub: "a movie", bin: "u", why: "A movie is a long work: underline it." },
      { t: "The Clockmaker's Wish", sub: "a play", bin: "u", why: "A play is a long work: underline it." },
      { t: "Detective Pip", sub: "a TV series", bin: "u", why: "A TV series is a long work: underline it." },
      { t: "Ten Ways to Save Water", sub: "an article", bin: "q", why: "An article is a short piece: quotation marks." },
      { t: "The Button Jar", sub: "a story", bin: "q", why: "A story is a short piece: quotation marks." },
      { t: "Winter Window", sub: "a poem", bin: "q", why: "A poem is a short piece: quotation marks." },
      { t: "Hello, Morning Train", sub: "a song", bin: "q", why: "A song is a short piece: quotation marks." },
      { t: "A Surprise at Dawn", sub: "a chapter", bin: "q", why: "A chapter is a short piece: quotation marks." },
      { t: "Our School Recycling Plan", sub: "a report", bin: "q", why: "A report is a short piece: quotation marks." }
    ];
    var u = shuffle(cards.filter(function (c) { return c.bin === "u"; })).slice(0, 4);
    var q = shuffle(cards.filter(function (c) { return c.bin === "q"; })).slice(0, 4);
    return [
      introStep(e, {
        title: "Shelf or envelope?",
        lead: "Long works go on the underline shelf. Short pieces go in the quotation envelope.",
        example: function (box) {
          box.appendChild(h("p", { class: "sxg-line" }, h("u", null, "The Midnight Bakery"), " (a book)"));
          box.appendChild(h("p", { class: "sxg-line" }, "“Winter Window” (a poem)"));
          box.appendChild(h("p", { class: "sxg-cap" }, "Underline: book, magazine, newspaper, movie, play, TV series. (Use italics if you type.) Quotation marks: article, story, poem, song, chapter, report."));
        }
      }),
      sortStep(e, {
        title: "Sort the titles",
        lead: "Read the kind of work. Tap where it goes.",
        bins: [
          { id: "u", label: "Underline shelf", sub: "book · magazine · newspaper · movie · play · TV series", glyph: "U̲" },
          { id: "q", label: "Quotation envelope", sub: "article · story · poem · song · chapter · report", glyph: "“ ”" }
        ],
        cards: shuffle(u.concat(q))
      }),
      blockStep(e, "titles", "Mark the title in the sentence"),
      finishStep(e, "Long works are underlined (italics if typed). Short pieces get quotation marks. Capitalize the first word, the last word, and the important words.")
    ];
  });

  /* =====================================================================
     SIGNAL — end marks and sentence types (end-types)
     ===================================================================== */
  make("signal", function (e) {
    var E = ["Period ( . )", "Question mark ( ? )", "Exclamation mark ( ! )"];
    function q(text, ans, tag, why, hint) { return { parts: [text + " ▢"], ask: "Which end mark?", choices: E, answer: ans, tag: tag, why: why, hint: hint || "Is it telling, asking, or showing strong feeling?" }; }
    var pairs = [
      [q("What time does the show start", 1, "Look-alike pair 1", "It asks, so it is a question (interrogative). The helper word “does” comes before the subject."), q("What a loud show it was", 2, "Look-alike pair 1", "It shows strong feeling (exclamatory). The words are in telling order.")],
      [q("How tall is the tree", 1, "Look-alike pair 2", "“is” comes before “the tree”: it asks. Question mark."), q("How tall the tree is", 2, "Look-alike pair 2", "“the tree is” is telling order, with strong feeling: exclamation mark.")],
      [q("The gate is closed", 0, "Look-alike pair 3", "It tells a fact (declarative): period."), q("Is the gate closed", 1, "Look-alike pair 3", "It asks (interrogative): question mark.")]
    ];
    var items = [];
    pairs.forEach(function (p) { items.push(p[0], p[1]); });
    return [
      introStep(e, {
        title: "Read the sentence, then pick the signal",
        lead: "Telling (declarative) = period. Asking (interrogative) = question mark. Strong feeling (exclamatory) = exclamation mark. A command (imperative) ends with a period, or ! for strong feeling.",
        example: function (box) {
          box.appendChild(marked(["What time is the show", { m: "?" }]));
          box.appendChild(marked(["What a loud show", { m: "!" }]));
          box.appendChild(h("p", { class: "sxg-cap" }, "Look alike, work differently. The first one asks. The second one shows strong feeling."));
        }
      }),
      quickPickStep(e, { title: "Look-alike pairs", lead: "Each pair starts the same way.", items: items }),
      blockStep(e, "end-types", "Signal Tower"),
      finishStep(e, "Telling → period. Asking → ?. Strong feeling → !. A question puts the helper word before the subject.")
    ];
  });

  /* =====================================================================
     PATCH — apostrophes (apostrophe)
     ===================================================================== */
  make("patch", function (e) {
    var C = ["Letters are missing", "Someone owns it", "Just more than one: no apostrophe"];
    function pa(before, word, after, ans, why) {
      return { parts: [before, word, after], ask: "What is the extra s or apostrophe doing in “" + word + "”?", choices: C, answer: ans, why: why, hint: "Think: letters left out, an owner, or just more than one?" };
    }
    var items = shuffle([
      pa("We ", "can’t", " wait for the bell.", 0, "can’t = cannot. The apostrophe takes the place of the missing letters."),
      pa("", "Ravi’s", " kite flew high.", 1, "Ravi owns the kite. Add ’s to show ownership."),
      pa("The ", "kites", " flew high.", 2, "An s alone only means more than one. No apostrophe in a plain plural."),
      pa("The ", "bakery’s", " door stuck.", 1, "The door belongs to the bakery. ’s shows ownership."),
      pa("Four ", "jars", " sat on the shelf.", 2, "“jars” only means more than one. No apostrophe.")
    ]);
    items.push({ parts: ["The cat licked ___ paw."], ask: "Which word fits: its or it’s?", choices: ["its (belongs to it)", "it’s (it is or it has)"], answer: 0, why: "“its” shows ownership with no apostrophe. “It’s” means “it is” or “it has.”", hint: "Try “it is” in the gap. Does it work?" });
    return [
      introStep(e, {
        title: "An apostrophe has only two jobs",
        lead: "It marks missing letters, or it shows ownership. Never a plain plural.",
        example: function (box) {
          box.appendChild(marked(["do not → don", { m: "’" }, "t   (letters missing)"]));
          box.appendChild(marked(["Mara", { m: "’" }, "s boots   (Mara owns them)"]));
          box.appendChild(marked(["three boots   (just more than one: no apostrophe)"]));
        }
      }),
      quickPickStep(e, { title: "Why is it there?", lead: "Decide the job before you place anything.", items: items }),
      blockStep(e, "apostrophe", "Patch Shop"),
      finishStep(e, "Apostrophes mark missing letters or ownership. “Its” shows ownership. “It’s” means “it is” or “it has.”")
    ];
  });

  /* =====================================================================
     HEADLIGHTS — capitals (capitals)
     ===================================================================== */
  function lightStep(e, entries) {
    return function (next) {
      var idx = 0;
      function one() {
        if (e.dead) { return; }
        if (idx >= entries.length) { next(); return; }
        var en = entries[idx], lit = {}, checks = 0, locked = false;
        var c = card("Light the capitals", idx === 0 ? "Tap every word that needs a capital. Leave the others dark." : null, "sxg-lights");
        c.appendChild(h("p", { class: "sxg-count" }, "Sentence " + (idx + 1) + " of " + entries.length));
        var row = h("div", { class: "sxg-words", role: "group", "aria-label": "Words" });
        var fb = h("div", { class: "sxg-fb", role: "status", "aria-live": "polite" });
        var btns = en.words.map(function (w, i) {
          var b = h("button", { type: "button", class: "sxg-word", "aria-pressed": "false", onclick: function () {
            if (locked) { return; }
            lit[i] = !lit[i];
            paint(i);
            go.disabled = false;
          } }, h("span", { class: "sxg-wt" }, w.text), h("span", { class: "sxg-wl", "aria-hidden": "true" }, "▲ capital"));
          row.appendChild(b);
          return b;
        });
        function paint(i) {
          var b = btns[i], on = !!lit[i];
          b.classList.toggle("is-lit", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
          b.querySelector(".sxg-wt").textContent = on ? en.words[i].up : en.words[i].text;
        }
        var go = btn("Check", function () {
          checks++;
          var missing = 0, extra = 0;
          en.words.forEach(function (w, i) { if (w.need && !lit[i]) { missing++; } if (!w.need && lit[i]) { extra++; } });
          if (!missing && !extra) {
            lock(true);
            fb.className = "sxg-fb is-right"; fb.textContent = "✓ Every capital is lit. " + en.why;
          } else if (checks >= 2) {
            en.words.forEach(function (w, i) { lit[i] = w.need; paint(i); btns[i].classList.toggle("is-fixed", true); });
            lock(true);
            fb.className = "sxg-fb is-try"; fb.textContent = "Here is the right set. " + en.why;
          } else {
            fb.className = "sxg-fb is-try";
            fb.textContent = (missing ? missing + (missing === 1 ? " capital is missing. " : " capitals are missing. ") : "") + (extra ? extra + (extra === 1 ? " word does not need one." : " words do not need one.") : "") + " Try again.";
          }
        }, "qk-btn-primary");
        go.disabled = true;
        function lock(done) {
          locked = true; go.hidden = true; btns.forEach(function (b) { b.disabled = true; });
          if (done) { cont.hidden = false; try { cont.focus(); } catch (x) { /* ignore */ } }
        }
        var cont = btn(idx + 1 < entries.length ? "Next sentence" : "Continue", function () { idx++; one(); }, "qk-btn-primary");
        cont.hidden = true;
        c.appendChild(row); c.appendChild(fb); c.appendChild(h("div", { class: "qk-row sxg-row" }, go, cont));
        e.show(c);
      }
      one();
    };
  }

  make("headlights", function (e) {
    var M = e.M, entries = [], light = {};
    var ids = skillIds(e, "capitals", 8);
    e.D.bySkill("capitals", "p").forEach(function (it) { if (ids.indexOf(it.id) < 0) { ids.push(it.id); } });
    ids.forEach(function (id) {
      if (entries.length >= 3) { return; }
      var it = itemOf(e, id), w;
      if (it.type !== "edit" || (it.strip || []).some(function (s) { return s !== "caps"; })) { return; }
      try { w = M.parse(it.ans); } catch (x) { return; }
      if (w.some(function (x) { return x.lock || x.form || x.u; })) { return; }
      if (!w.some(function (x) { return x.cap; })) { return; }
      entries.push({ id: id, why: it.why || (e.D.families()[it.family] || {}).why || "", words: w.map(function (x) {
        var c = M.copy([x])[0]; c.cap = false;
        var low = M.fullWord(c); c.cap = true;
        return { text: low, up: M.fullWord(c), need: !!x.cap };
      }) });
      light[id] = true;
      e.used[id] = true;
    });
    var steps = [
      introStep(e, {
        title: "Headlights on the capitals",
        lead: "Capitals go on: the first word, the word I, names of particular people and places, days, months, holidays, and family words used as names (Ask Mom, but my mom).",
        example: function (box) {
          box.appendChild(h("p", { class: "sxg-line" }, h("strong", { class: "sxg-lit" }, "On"), " ", h("strong", { class: "sxg-lit" }, "Saturday"), ", ", h("strong", { class: "sxg-lit" }, "Dr. Park"), " and ", h("strong", { class: "sxg-lit" }, "I"), " rode the bus to the lake in ", h("strong", { class: "sxg-lit" }, "Ohio"), "."));
          box.appendChild(h("p", { class: "sxg-cap" }, "Lit: the first word, the word I, a day, a person’s title and name, and a particular place. Dark: “bus” and “lake” are common nouns."));
        }
      })
    ];
    if (entries.length) { steps.push(lightStep(e, entries)); }
    steps.push(blockStep(e, "capitals", "Headlights", { exclude: light }));
    steps.push(finishStep(e, "Capitalize the first word, I, particular names, days, months, and holidays. Common nouns like river and teacher stay small."));
    return steps;
  });

  /* =====================================================================
     TYPECASE — abbreviations and letters (abbrev, letters)
     ===================================================================== */
  make("typecase", function (e) {
    var A = e.D.ABBR || {};
    var STATES = ["florida", "georgia", "texas", "ohio", "oregon", "illinois", "colorado", "california"];
    var keys = shuffle(Object.keys(A)).filter(function (k) { return A[k] && A[k].distract && A[k].distract.length >= 3; }).slice(0, 3);
    var abbrItems = keys.map(function (k) {
      var row = A[k], choices = shuffle([row.short].concat(row.distract.filter(function (d) { return d !== row.short && (row.accept || []).indexOf(d) < 0; }).slice(0, 3)));
      return {
        parts: ["Which is the short form of “" + cap1(k) + "”?"], choices: choices, answer: choices.indexOf(row.short),
        why: STATES.indexOf(k) >= 0 ? "A state code is two capital letters with no period." : "A short form keeps its capital letter and ends with a period.",
        hint: STATES.indexOf(k) >= 0 ? "This is a state code. How many capital letters does it use, and does it take periods?" : "Capital first. Does it end with a period?"
      };
    });
    var partsTiles = ["heading", "greeting", "body", "closing", "signature"];
    var letterSlots = [
      { badge: "1", line: "88 Orchard Rd. · Dayton, OH 45402 · Dec. 2, 2026", want: "heading", msg: "It tells where and when the letter was written." },
      { badge: "2", line: "Dear Grandpa,", want: "greeting", msg: "It says hello to the reader." },
      { badge: "3", line: "Thank you for the map. I used it on the trip.", want: "body", msg: "It is the message itself." },
      { badge: "4", line: "Your friend,", want: "closing", msg: "It ends the letter politely." },
      { badge: "5", line: "Jo", want: "signature", msg: "It is the writer’s name." }
    ].map(function (s) {
      return { badge: s.badge, line: s.line, accept: function (t) { return t === s.want; }, reject: function (t) { return "this line is not the " + t + ". Look at what it does."; }, ok: function () { return "This is the " + s.want + ". " + s.msg; } };
    });
    var fixes = [
      { parts: ["Which greeting is written right?"], choices: ["Dear Grandpa,", "dear grandpa,", "Dear Grandpa", "Dear grandpa;"], answer: 0, why: "Greeting: capital on Dear and the name, then a comma.", hint: "Check the capitals and the mark at the end." },
      { parts: ["Which closing is written right?"], choices: ["Your friend,", "your friend,", "Your Friend,", "Your friend"], answer: 0, why: "Closing: capital on the first word only, then a comma.", hint: "Only the first word is capitalized. What ends the line?" },
      { parts: ["Which address line is right?"], choices: ["Dayton, OH 45402", "Dayton OH, 45402", "Dayton, OH, 45402", "Dayton OH 45402"], answer: 0, why: "A comma goes between the city and the state. No comma before the ZIP code.", hint: "Where does the comma go: after the city or before the ZIP?" }
    ];
    function shuffleChoices(it) { var right = it.choices[it.answer], c = shuffle(it.choices); return { parts: it.parts, choices: c, answer: c.indexOf(right), why: it.why, hint: it.hint }; }
    return [
      introStep(e, {
        title: "Short forms and letter parts",
        lead: "A short form starts with a capital and usually ends with a period. A state code is two capitals, no period.",
        example: function (box) {
          box.appendChild(h("p", { class: "sxg-line" }, "Doctor → ", h("strong", null, "Dr."), "   ·   Avenue → ", h("strong", null, "Ave."), "   ·   Ohio → ", h("strong", null, "OH")));
          box.appendChild(h("p", { class: "sxg-line" }, "Dayton, OH 45402"));
          box.appendChild(h("p", { class: "sxg-cap" }, "Comma between the city and the state. No comma before the ZIP code."));
        }
      }),
      quickPickStep(e, { title: "Pick the short form", lead: "Capital first. Period last (not for state codes).", items: abbrItems }),
      blockStep(e, "abbrev", "Type Case: abbreviations"),
      matchStep(e, { title: "Letter Station", lead: "Name each part of this letter.", tiles: shuffle(partsTiles), slots: letterSlots, layout: "list", done: "Heading, greeting, body, closing, signature." }),
      quickPickStep(e, { title: "Fix the letter", lead: "Greeting, closing, and address.", items: fixes.map(shuffleChoices) }),
      blockStep(e, "letters", "Letter Station"),
      finishStep(e, "Short forms: capital first, period last. State codes: two capitals, no periods. Letters: greeting and closing end with a comma; city, state ZIP.")
    ];
  });
})();
