/* Sentence Express — the question runner (window.SX_RUN).
   SX_RUN.start(mount, {ids, mode, ctx, title?, tools?, resume?, save?, missed?, onDone(summary)}) -> {destroy()}
   modes: scout | practice | check | test | fix | night | sunrise | doorway
   Contract: docs/sentence-express-contract.md section 4 (runner, feedback, ladder).
   ctx = {D, M, ENG, reduced, progress(), record(ev), award(points,label), saveRun(obj|null), loadRun(), rung(skill)}.
   Optional ctx/ENG pieces (ENG.requeue, ENG.message, ctx.rung, ctx.award...) are guarded: nothing here needs them to run.
   summary = {answers:[ev], missed:[id], clean, total, states:{id:state}} (states let the shell redraw a miss with showFix). */
(function (root) {
  "use strict";

  var TITLES = { scout: "Scout Run", practice: "Practice", check: "Departure check", test: "The Big Run", fix: "Fix My Misses", night: "Night check", sunrise: "Sunrise Run", doorway: "Doorway check" };
  var ONE_TRY = { scout: 1, night: 1, sunrise: 1, doorway: 1 };
  var LADDER_MODES = { practice: 1, check: 1, fix: 1 };
  var REQUEUE_MODES = { practice: 1, check: 1 };

  function start(mount, opts) {
    opts = opts || {};
    var QK = root.QuestKit, h = QK.h;
    var ctx = opts.ctx || {};
    var D = ctx.D || root.SX_DATA, M = ctx.M || root.SX_MARKUP, ENG = ctx.ENG || root.SX_ENGINE || null;
    var mode = opts.mode || "practice";
    var TEST = mode === "test", SCOUT = mode === "scout";
    var reduced = typeof ctx.reduced === "boolean" ? ctx.reduced : QK.reducedMotion();
    var fams = D.families();

    var queue = (opts.ids || []).filter(function (id) { return !!D.byId(id); });
    var pos = 0, answers = [], states = {}, bonus = {}, famReturns = {}, retry = {};
    var missedFam = {}, missedId = {}, helpCount = 0, destroyed = false, current = null, timers = [];

    // resume a saved run (test mode, or any mode with save:true)
    var rs = opts.resume === true && ctx.loadRun ? ctx.loadRun() : opts.resume;
    if (rs && typeof rs === "object" && rs.kind === "sx-run" && rs.ids && rs.ids.length && rs.pos <= rs.ids.length) {
      queue = rs.ids.filter(function (id) { return !!D.byId(id); });
      pos = Math.min(rs.pos || 0, queue.length);
      answers = (rs.answers || []).slice();
      states = rs.states || {};
      missedFam = rs.missedFam || {}; missedId = rs.missedId || {};
      bonus = rs.bonus || {};
      famReturns = rs.famReturns || {}; retry = rs.retry || {};
    }
    (opts.missed || []).forEach(function (id) { var it = D.byId(id); if (it) { missedId[id] = true; missedFam[it.family] = true; } });

    var skills = {};
    queue.forEach(function (id) { skills[D.byId(id).skill] = true; });
    var toolMode = opts.tools || (TEST || Object.keys(skills).length > 1 ? "full" : "auto");

    var rootEl = h("section", { class: "sx-run sx-mode-" + mode, "aria-label": (opts.title || TITLES[mode] || "Questions") });
    var counter = h("span", { class: "sx-run-count" });
    var bar = h("span", null);
    var head = h("div", { class: "sx-run-head" },
      h("div", { class: "sx-run-top" }, h("span", { class: "sx-run-title" }, opts.title || TITLES[mode] || ""), counter),
      h("div", { class: "qk-bar", role: "presentation" }, bar),
      TEST ? h("p", { class: "sx-run-note" }, "Practice, not your teacher's test. Change any answer until you press Next.") :
        SCOUT ? h("p", { class: "sx-run-note" }, "Scout: no score, just clues about what to practise.") : null);
    var stage = h("div", { class: "sx-run-stage" });
    rootEl.appendChild(head);
    rootEl.appendChild(stage);
    mount.textContent = "";
    mount.appendChild(rootEl);

    function later(fn, ms) { timers.push(setTimeout(function () { if (!destroyed) { fn(); } }, ms)); }

    /* ---------- run bookkeeping ---------- */
    function saveRun(nextPos) {
      if (!ctx.saveRun || !(TEST || opts.save)) { return; }
      try {
        ctx.saveRun({ kind: "sx-run", mode: mode, ids: queue.slice(), pos: nextPos, answers: answers.slice(), states: states, missedFam: missedFam, missedId: missedId,
          bonus: bonus, famReturns: famReturns, retry: retry, at: Date.now() });
      } catch (e) { /* storage trouble must never stop the quiz */ }
    }

    function requeue(item) {
      if (!REQUEUE_MODES[mode]) { return; }
      var fam = item.family;
      if ((famReturns[fam] || 0) >= 2) { return; }
      var before = queue.slice(), next = null, exclude = {};
      (opts.avoid || []).forEach(function (id) { exclude[id] = true; });
      if (ENG && typeof ENG.requeue === "function") {
        try {
          next = ENG.requeue(before, pos, item.id, ctx.progress ? ctx.progress() : null, (item.id.length * 31 + pos) | 0, { exclude: exclude });
        } catch (e) { next = null; }
      } else {
        before.forEach(function (id) {
          var queued = D.byId(id);
          exclude[id] = true;
          if (queued && queued.type === "paragraph") {
            queued.parts.forEach(function (part) { if (part.id) { exclude[part.id] = true; } });
          }
        });
        var pool = D.items().filter(function (it) { return it.pool === "p" && !exclude[it.id] && it.id !== item.id && it.type !== "paragraph"; });
        var pick = pool.filter(function (it) { return it.family === fam; })[0] || pool.filter(function (it) { return it.skill === item.skill; })[0];
        if (pick) { next = before.slice(); next.splice(Math.min(pos + 3, next.length), 0, pick.id); }
      }
      if (Array.isArray(next) && next.length > before.length) {
        next.forEach(function (id) { if (before.indexOf(id) < 0) { bonus[id] = true; } });
        queue = next;
        famReturns[fam] = (famReturns[fam] || 0) + 1;
      }
    }

    function resolved(item, r) {
      var clean = r.firstCorrect && !r.hintUsed, right = r.firstCorrect || r.correctedAfter;
      var ev = { qid: item.id, skill: item.skill, family: item.family, sec: item.sec, mode: mode, rung: r.rung || "solo", firstCorrect: !!r.firstCorrect, hintUsed: !!r.hintUsed, correctedAfter: !!r.correctedAfter, at: Date.now() };
      answers.push(ev);
      if (r.state) { states[item.id] = r.state; }
      if (ctx.record) { try { ctx.record(ev); } catch (e) { /* keep going */ } }
      var pts = 0, comeback = 0;
      if (!TEST && !SCOUT) {
        pts = clean ? 10 : right ? 4 : 0;
        if (clean && (missedId[item.id] || missedFam[item.family])) { comeback = 8; delete missedId[item.id]; delete missedFam[item.family]; }
        if (pts && ctx.award) { try { ctx.award(pts, clean ? "Clean answer" : "Helped answer"); } catch (e) { /* keep going */ } }
        if (comeback && ctx.award) { try { ctx.award(comeback, "Comeback"); } catch (e) { /* keep going */ } }
      }
      if (!r.firstCorrect) { missedId[item.id] = true; missedFam[item.family] = true; if (!SCOUT) { requeue(item); } }
      retry = {};
      saveRun(pos + 1);
      paintHead();
      return { points: pts, comeback: comeback };
    }

    function summary() {
      var missed = [];
      answers.forEach(function (a) { if (!a.firstCorrect && missed.indexOf(a.qid) < 0) { missed.push(a.qid); } });
      return { answers: answers.slice(), missed: missed, clean: answers.filter(function (a) { return a.firstCorrect && !a.hintUsed; }).length, total: answers.length, states: states };
    }

    function paintHead() {
      var total = Math.max(queue.length, 1), at = Math.min(pos + 1, total);
      counter.textContent = "Question " + at + " of " + total;
      bar.style.width = Math.round(100 * Math.min(pos, total) / total) + "%";
    }

    function finish() {
      if (current) { current.destroy(); current = null; }
      if (ctx.saveRun && (TEST || opts.save)) { try { ctx.saveRun(null); } catch (e) { /* ok */ } }
      var s = summary();
      stage.textContent = "";
      bar.style.width = "100%";
      if (opts.onDone) { opts.onDone(s); }
      else { stage.appendChild(h("div", { class: "qk-q sx-q" }, h("h2", { class: "qk-q-prompt" }, "All done"), h("p", null, s.clean + " of " + s.total + " clean."))); }
    }

    function show() {
      if (current) { current.destroy(); current = null; }
      if (pos >= queue.length) { return finish(); }
      var item = D.byId(queue[pos]);
      if (!item) { pos += 1; return show(); }
      paintHead();
      var o = {
        test: TEST, label: bonus[item.id] ? "Another one like it" : "",
        onResolved: function (r) { return resolved(item, r); },
        onNext: function () { pos += 1; show(); },
        nextLabel: pos + 1 >= queue.length ? "Finish" : "Next",
        labelNow: function () { return pos + 1 >= queue.length ? "Finish" : "Next"; }
      };
      stage.textContent = "";
      var host = h("div", { class: "sx-q-host" });
      stage.appendChild(host);
      current = item.type === "paragraph" ? runParagraph(item, host, o) : runQuestion(item, host, o);
    }

    /* ---------- one question ---------- */
    function runQuestion(item, host, o) {
      var fam = fams[item.family] || {};
      var why = item.why || fam.why || "";
      var edit = item.type === "edit", combine = item.type === "combine";
      var rung = "solo";
      if (edit && !o.silent && LADDER_MODES[mode] && ctx.rung) {
        try { rung = ctx.rung(item.skill) || "solo"; } catch (e) { rung = "solo"; }
        if (rung !== "watch" && rung !== "help") { rung = "solo"; }
        // Help with nothing to pre-place is just an honest Solo question (no chip, full credit)
        if (rung === "help" && M.decisions(item).length < 2) { rung = "solo"; }
      }
      var attempt = 1, phase = "answer", peeked = false, done = false, lastRes = null, placeBtn = null, task = null, qTimers = [], died = false;
      var previous = retry[item.id], lastTried = null;
      if (previous) { attempt = previous.attempt === 2 ? 2 : 1; peeked = previous.peeked === true; }
      var hintUsed = function () { return peeked || rung === "watch" || rung === "help"; };
      function holdAttempt() {
        // Paragraph parts use their own in-memory sequence inside a game.
        if (o.silent) { return; }
        retry[item.id] = { attempt: attempt, peeked: peeked };
        saveRun(pos);
      }

      var card = h("article", { class: "qk-q sx-q" });
      var chips = h("div", { class: "sx-chips" });
      var prompt = h("h2", { class: "qk-q-prompt", tabindex: "-1" }, item.prompt || "");
      var peekBtn = null, peekBox = h("div", { class: "sx-peek", hidden: true });
      var ladderBox = h("div", { class: "sx-ladder", hidden: true });
      var body = h("div", { class: "sx-q-body" });
      var fb = h("div", { class: "qk-feedback sx-fb", role: "status", "aria-live": "polite" });
      var checkBtn = h("button", { type: "button", class: "qk-btn qk-btn-primary sx-check", disabled: true, onclick: onCheck }, TEST ? "Next" : "Check");
      var nextBtn = h("button", { type: "button", class: "qk-btn qk-btn-primary sx-next", hidden: true, onclick: onNextClick }, o.nextLabel || "Next");
      var actions = h("div", { class: "sx-actions" }, checkBtn, nextBtn);
      if (o.label) { chips.appendChild(h("span", { class: "sx-chip is-again" }, o.label)); }
      if (rung === "watch") { chips.appendChild(h("span", { class: "sx-chip" }, "Watch first")); }
      if (rung === "help") { chips.appendChild(h("span", { class: "sx-chip" }, "Help: some marks are placed for you")); }
      card.appendChild(chips);
      card.appendChild(prompt);
      if (!TEST && !SCOUT && (why || fam.why)) {
        peekBtn = h("button", { type: "button", class: "sx-link sx-peekbtn", "aria-expanded": "false", onclick: function () {
          peeked = true;
          if (!done && phase === "answer") { holdAttempt(); }
          peekBox.hidden = false;
          peekBtn.setAttribute("aria-expanded", "true");
          peekBox.textContent = "";
          peekBox.appendChild(h("p", null, h("b", null, "Rule: "), fam.why || why));
          peekBox.appendChild(h("p", { class: "sx-peek-n" }, "Peeking counts as a hint."));
          peekBtn.hidden = true;
        } }, "Peek at the rule");
        card.appendChild(peekBtn);
        card.appendChild(peekBox);
      }
      card.appendChild(ladderBox);
      card.appendChild(body);
      card.appendChild(fb);
      card.appendChild(actions);
      host.appendChild(card);

      function setCheckState() {
        if (done || phase === "watch") { checkBtn.disabled = true; return; }
        checkBtn.disabled = !(task && task.isReady()) || (lastTried !== null && lastTried === JSON.stringify(task.getState()));
      }
      function onChange() {
        if (TEST) { nextBtn.disabled = !(task && task.isReady()); } else { setCheckState(); }
        if (o.live && task && task.liveHtml) { o.live(task.liveHtml()); }
      }

      /* ----- tasks ----- */
      if (edit) { task = editTask(); }
      else if (combine) { task = combineTask(); }
      else { task = widgetTask(); }

      function editTask() {
        var helpState = null, ed, askSel = null, askBtns = [], askRow = null;
        if (rung === "help") {
          var len = M.decisions(item).length, pre = helpCount === 0 ? len - 1 : Math.floor(len / 2);
          helpCount += 1;
          helpState = M.stateAfter(item, Math.max(0, pre));
        }
        var edHost = h("div");
        body.appendChild(edHost);
        ed = root.SX_EDITOR.create(edHost, { item: item, tools: toolMode, state: helpState || undefined, onChange: onChange });
        if (item.ask) {
          askRow = h("div", { class: "sx-ask", role: "group", "aria-label": item.ask.label });
          askRow.appendChild(h("p", { class: "sx-ask-l" }, item.ask.label + ":"));
          var wrap = h("div", { class: "sx-ask-row" });
          item.ask.choices.forEach(function (c, k) {
            var b = h("button", { type: "button", class: "sx-ask-b", "aria-pressed": "false", onclick: function () {
              if (done || phase === "watch") { return; }
              askSel = k; paintAsk(); onChange(); } }, c, h("span", { class: "sx-ask-flag", "aria-hidden": "true" }));
            askBtns.push(b);
            wrap.appendChild(b);
          });
          askRow.appendChild(wrap);
          body.appendChild(askRow);
        }
        function paintAsk(fix) {
          askBtns.forEach(function (b, k) {
            var on = askSel === k, isAns = k === item.ask.answer;
            b.setAttribute("aria-pressed", on ? "true" : "false");
            b.className = "sx-ask-b" + (on ? " is-on" : "") + (fix && isAns ? " is-answer" : "") + (fix && on && !isAns ? " is-wrong" : "");
            b.querySelector(".sx-ask-flag").textContent = fix && isAns ? " ✓" : fix && on && !isAns ? " ✗" : "";
          });
        }
        return {
          isReady: function () { return ed.isReady() && (!item.ask || askSel !== null); },
          check: function () {
            var g = M.grade(item, ed.getState(), D.ABBR), askRight = !item.ask || askSel === item.ask.answer;
            var parts = [{ name: "marks", right: g.right }];
            if (item.ask) { parts.push({ name: "question", right: askRight }); }
            return { right: g.right && askRight, parts: parts, g: g };
          },
          showFix: function (res) {
            ed.showFix(res.g.target);
            if (item.ask) { paintAsk(true); }
          },
          rebuild: function () { ed.reset(true); if (item.ask) { askSel = item.ask.answer; paintAsk(true); } },
          place: function (res) { ed.setState(res.g ? res.g.target : M.puzzle(item).target); },
          lock: function (on) { ed.lock(on); askBtns.forEach(function (b) { b.disabled = on !== false; }); },
          getState: function () { return { words: ed.getState(), ask: askSel, stamped: ed.stamped() }; },
          editor: ed,
          liveHtml: null,
          destroy: function () { ed.destroy(); },
          focus: function () { ed.focus(); }
        };
      }

      function combineTask() {
        var p = M.puzzle(item), idx = -1, chosen = null, ed = null, sel, edHost = h("div", { class: "sx-join-ed" });
        var aWords = D.wordCount ? D.wordCount(item.a) : String(item.a).trim().split(/\s+/).length;
        p.target.forEach(function (w, k) { if (idx < 0 && k >= aWords && w.t === item.conj) { idx = k; } });
        if (idx < 0) { p.target.forEach(function (w, k) { if (idx < 0 && w.t === item.conj) { idx = k; } }); }
        body.appendChild(h("div", { class: "sx-join-src" },
          h("p", null, h("span", { class: "sx-join-k" }, "Sentence 1"), item.a),
          h("p", null, h("span", { class: "sx-join-k" }, "Sentence 2"), item.b)));
        sel = h("select", { class: "sx-sel", "aria-label": "Joining word" },
          h("option", { value: "" }, "choose…"), h("option", { value: "and" }, "and"), h("option", { value: "but" }, "but"), h("option", { value: "or" }, "or"));
        var joinFlag = h("span", { class: "sx-sel-flag", "aria-hidden": "true" });
        body.appendChild(h("div", { class: "sx-join-pick" }, h("label", { class: "sx-join-l" }, "Join them with: "), sel, joinFlag));
        body.appendChild(edHost);
        sel.addEventListener("change", function () {
          if (done && phase !== "rebuild") { return; }
          chosen = sel.value || null;
          if (!chosen) { return; }
          if (!ed) { ed = root.SX_EDITOR.create(edHost, { item: item, tools: toolMode, onChange: onChange }); }
          if (idx >= 0) { ed.setWord(idx, chosen); }
          onChange();
        });
        return {
          isReady: function () { return !!chosen && !!ed && ed.isReady(); },
          check: function () {
            var g = M.grade(item, ed.getState(), D.ABBR), joinRight = chosen === item.conj;
            return { right: g.right && joinRight, parts: [{ name: "joining word", right: joinRight }, { name: "marks", right: g.right }], g: g };
          },
          showFix: function (res) {
            ed.showFix(res.g.target);
            joinFlag.textContent = chosen === item.conj ? " ✓" : " ✗ → “" + item.conj + "”";
          },
          rebuild: function () {
            chosen = item.conj; sel.value = item.conj; sel.disabled = true;
            if (idx >= 0) { ed.setWord(idx, item.conj); }
            ed.reset(true);
          },
          place: function (res) { ed.setState(res.g ? res.g.target : p.target); },
          lock: function (on) { sel.disabled = on !== false; if (ed) { ed.lock(on); } },
          getState: function () { return { conj: chosen, words: ed ? ed.getState() : null, stamped: ed ? ed.stamped() : false }; },
          liveHtml: function () { return ed ? ed.cleanHtml() : null; },
          destroy: function () { if (ed) { ed.destroy(); } },
          focus: function () { sel.focus(); }
        };
      }

      function widgetTask() {
        var wHost = h("div"), fixW = null, fixBox = null;
        body.appendChild(wHost);
        var w = root.SX_WIDGETS.create(wHost, item, { onChange: onChange });
        return {
          isReady: function () { return w.isReady(); },
          check: function () { return w.check(); },
          showFix: function () { w.showFix(); },
          rebuild: function () {
            // w already shows the corrected board: keep a locked copy above, then empty the live board
            if (fixBox && fixBox.parentNode) { fixBox.parentNode.removeChild(fixBox); }
            if (fixW) { fixW.destroy(); fixW = null; }
            var fx = h("div");
            fixBox = h("div", { class: "sx-wg-fix" }, h("p", { class: "sx-fix-k" }, "The right answer"), fx);
            body.insertBefore(fixBox, wHost);
            fixW = root.SX_WIDGETS.create(fx, item, { onChange: function () {} });
            fixW.setState(w.getState()); fixW.showFix(); fixW.lock(true);
            w.reset();
          },
          place: function () { w.showFix(); },
          lock: function (on) { w.lock(on); },
          getState: function () { return w.getState(); },
          liveHtml: null,
          noRebuild: item.type === "pick" || item.type === "tap",
          destroy: function () { if (fixW) { fixW.destroy(); } w.destroy(); },
          focus: function () { var b = wHost.querySelector("button,select"); if (b) { b.focus(); } }
        };
      }

      /* ----- watch ladder (edit items) ----- */
      if (rung === "watch") {
        phase = "watch";
        var decs = M.decisions(item), target = M.puzzle(item).target, step = 0;
        task.editor.lock(true);
        ladderBox.hidden = false;
        var stepTxt = h("p", { class: "sx-ladder-step", role: "status", "aria-live": "polite" });
        var shown = false;
        var stepBtn = h("button", { type: "button", class: "qk-btn qk-btn-primary", onclick: function () {
          if (!decs.length) {
            if (shown) { return tryIt(); }
            shown = true;
            stepTxt.textContent = "This sentence needs no marks. Nothing changes.";
            stepBtn.textContent = "Now you try it";
            return;
          }
          if (step >= decs.length) { return tryIt(); }
          step += 1;
          task.editor.setState(M.stateAfter(item, step));
          stepTxt.textContent = "";
          stepTxt.appendChild(h("b", null, "Mark " + step + " of " + decs.length + ": "));
          stepTxt.appendChild(document.createTextNode(describe(decs[step - 1], target)));
          stepBtn.textContent = step >= decs.length ? "Now you try it" : "Show the next mark";
        } }, decs.length ? "Show the first mark" : "Show me");
        function tryIt() {
          phase = "answer";
          ladderBox.hidden = true;
          task.editor.lock(false);
          task.editor.reset();
          prompt.focus();
          setCheckState();
        }
        ladderBox.appendChild(h("p", { class: "sx-ladder-t" }, "Watch how it is done, one mark at a time. Then you try it."));
        ladderBox.appendChild(stepTxt);
        if (why) { ladderBox.appendChild(h("p", { class: "sx-ladder-why" }, h("b", null, "Why: "), why)); }
        ladderBox.appendChild(stepBtn);
      }

      function describe(d, target) {
        var T = function (i) { return "“" + M.wordText(target[i]) + "”"; };
        if (d.kind === "pre") { return "An opening quotation mark goes before " + T(d.w) + "."; }
        if (d.kind === "abbr") { return "Write the short form " + (target[d.w].form && target[d.w].form.value) + " for " + T(d.w) + "."; }
        if (d.kind === "cap") { return T(d.w) + " gets a capital letter."; }
        if (d.kind === "under") { return "Underline " + (d.to > d.w ? T(d.w) + " to " + T(d.to) : T(d.w)) + "."; }
        if (d.kind === "apos") { return "An apostrophe goes in " + T(d.w) + ", after letter " + d.k + "."; }
        var post = target[d.w].post, q = -1;
        post.forEach(function (x, k) { if (x.m === '"') { q = k; } });
        if (d.m === '"') { return d.j > 0 ? "A closing quotation mark goes right after the " + (post[d.j - 1].m === "," ? "comma" : post[d.j - 1].m === "." ? "period" : post[d.j - 1].m === "?" ? "question mark" : "exclamation mark") + "." : "A closing quotation mark goes right after " + T(d.w) + "."; }
        var name = d.m === "," ? "A comma" : d.m === "." ? "A period" : d.m === "?" ? "A question mark" : "An exclamation mark";
        var tail = q < 0 ? "" : d.j < q ? " It sits inside the closing quotation mark." : " It sits outside the closing quotation mark.";
        return name + " goes after " + T(d.w) + "." + tail;
      }

      /* ----- feedback ----- */
      function counts(g) {
        var out = [];
        if (g.missing) { out.push(g.missing + (g.missing === 1 ? " mark is missing." : " marks are missing.")); }
        if (g.extra) { out.push(g.extra + (g.extra === 1 ? " does not belong." : " do not belong.")); }
        if (g.order && !g.missing && !g.extra) { out.push("The marks are in the wrong order."); }
        return out.join(" ");
      }
      function question(g) {
        if (g && g.order) { return "Does the comma or end mark go inside the closing quotation mark?"; }
        if (g && g.errors && g.errors.some(function (e) { return e.type === "apos-spot"; })) { return "Which letters were left out, or who owns it?"; }
        return fam.hint || "";
      }
      function firstMissLines(res) {
        var lines = [], g = res.g;
        var wrongParts = res.parts.filter(function (x) { return !x.right; }).map(function (x) { return x.name; });
        if (ONE_TRY[mode]) { return [h("p", { class: "sx-fb-t" }, "Not quite.")]; }
        lines.push(h("p", { class: "sx-fb-t" }, "Not quite — look again."));
        if (g) {
          if (!g.right) {
            var msg = null;
            if (ENG && typeof ENG.message === "function") { try { msg = ENG.message(item, g); } catch (e) { msg = null; } }
            var c = msg && msg.counts ? msg.counts : counts(g), qn = msg && msg.question ? msg.question : question(g);
            if (c) { lines.push(h("p", null, c)); }
            if (qn) { lines.push(h("p", { class: "sx-fb-q" }, qn)); }
          } else { lines.push(h("p", null, "Your marks are right.")); }
          if (wrongParts.indexOf("question") >= 0) { lines.push(h("p", null, "Look at the question under the sentence again.")); }
          if (wrongParts.indexOf("joining word") >= 0) { lines.push(h("p", null, "Which joining word fits the meaning of the two sentences?")); }
        } else {
          if (item.type === "paint") {
            var bad = wrongParts.map(function (x) { return x; }).join(" and ");
            lines.push(h("p", null, "Check your " + bad + " paint."));
          } else if (item.type === "tiles") {
            var nBad = res.parts.filter(function (x) { return !x.right; }).length;
            lines.push(h("p", null, nBad + (nBad === 1 ? " tile is" : " tiles are") + " not in the right spot."));
          } else if (item.type === "sort") {
            var nb = res.parts.filter(function (x) { return !x.right; }).length;
            lines.push(h("p", null, nb + (nb === 1 ? " card is" : " cards are") + " on the wrong shelf."));
          } else if (res.parts.length > 1) {
            lines.push(h("p", null, wrongParts.length + (wrongParts.length === 1 ? " blank needs" : " blanks need") + " another look."));
          }
          if (fam.hint) { lines.push(h("p", { class: "sx-fb-q" }, fam.hint)); }
        }
        return lines;
      }

      function showPoints(extra) {
        if (!extra || (!extra.points && !extra.comeback)) { return null; }
        var wrap = h("p", { class: "sx-points" });
        if (extra.points) { wrap.appendChild(h("span", { class: "sx-chip is-pts" }, "+" + extra.points + " points")); }
        if (extra.comeback) { wrap.appendChild(h("span", { class: "sx-chip is-pts is-comeback" }, "+" + extra.comeback + " Comeback!")); }
        return wrap;
      }

      function rollOut() {
        if (reduced) { return null; }
        var t = h("div", { class: "sx-roll", "aria-hidden": "true", title: "Tap to skip", onclick: function () { if (t.parentNode) { t.parentNode.removeChild(t); } } },
          h("span", { class: "sx-roll-e" }), h("span", { class: "sx-roll-c" }), h("span", { class: "sx-roll-c" }), h("span", { class: "sx-roll-c" }));
        qTimers.push(setTimeout(function () { if (t.parentNode) { t.parentNode.removeChild(t); } }, 1250));
        return t;
      }

      function setFb(kind, nodes) {
        fb.className = "qk-feedback sx-fb " + (kind === "right" ? "is-right" : "is-wrong");
        fb.textContent = "";
        nodes.forEach(function (n) { if (n) { fb.appendChild(n); } });
      }

      function conclude(r, text, extraNodes) {
        done = true;
        var extra = o.onResolved(r) || {};
        task.lock(true);
        var clean = r.firstCorrect && !r.hintUsed;
        var nodes = [h("p", { class: "sx-fb-t" }, text)];
        if (why) { nodes.push(h("p", { class: "sx-fb-why" }, why)); }
        if (extraNodes) { nodes = nodes.concat(extraNodes); }
        nodes.push(showPoints(extra));
        setFb("right", nodes);
        if (clean && !SCOUT) { var t = rollOut(); if (t) { fb.appendChild(t); } }
        showNext();
      }

      function showNext() {
        checkBtn.hidden = true;
        nextBtn.hidden = false;
        if (o.labelNow) { nextBtn.textContent = o.labelNow(); }
        if (placeBtn) { placeBtn.hidden = true; }
        nextBtn.focus();
        if (o.live && task.liveHtml) { o.live(task.liveHtml()); }
      }

      function twinNode() {
        if (!item.twin) { return null; }
        var html = "";
        try { html = M.cleanHtml(M.parse(item.twin)); } catch (e) { return null; }
        return h("div", { class: "sx-twin" }, h("p", { class: "sx-twin-k" }, "Twin sentence — one small change flips the answer:"), h("p", { class: "sx-twin-s", html: html }));
      }

      function bringFeedbackIntoView() {
        try { fb.scrollIntoView({ block: "end", behavior: reduced ? "auto" : "smooth" }); } catch (e) { /* ok */ }
      }

      function missed(res) {
        // final miss: the answer is shown, then he places the marks himself before Next
        var r = { firstCorrect: false, correctedAfter: false, hintUsed: hintUsed(), rung: rung, state: task.getState() };
        var extra = o.onResolved(r) || {};
        task.showFix(res);
        var rebuild = !SCOUT && !task.noRebuild;
        var nodes = [h("p", { class: "sx-fb-t" }, ONE_TRY[mode] ? "Not quite. Here is the right one." : "Let's look at the right one.")];
        if (why) { nodes.push(h("p", { class: "sx-fb-why" }, why)); }
        if (item.ask && res.parts.some(function (x) { return x.name === "question" && !x.right; })) { nodes.push(h("p", null, "The answer to the question was “" + item.ask.choices[item.ask.answer] + "”.")); }
        if (combine && res.parts.some(function (x) { return x.name === "joining word" && !x.right; })) { nodes.push(h("p", null, "The joining word that fits is “" + item.conj + "”.")); }
        nodes.push(twinNode());
        if (rebuild) { nodes.push(h("p", { class: "sx-fb-do" }, edit || combine ? "Now place the marks yourself, then press Next." : "The right answer is shown above. Now do it on the empty board, then press Next.")); }
        nodes.push(showPoints(extra));
        setFb("wrong", nodes);
        lastTried = null;
        if (rebuild) {
          phase = "rebuild";
          lastRes = res;
          task.rebuild();
          checkBtn.textContent = edit || combine ? "Check my marks" : "Check mine";
          setCheckState();
          done = false;
        } else { done = true; task.lock(true); showNext(); }
        bringFeedbackIntoView();
      }

      function onCheck() {
        if (TEST || checkBtn.disabled || done) { return; }
        var res = task.check();
        if (phase === "rebuild") {
          if (res.right) {
            done = true; phase = "done"; task.lock(true);
            setFb("right", [h("p", { class: "sx-fb-t" }, "Yes! That's the one."), why ? h("p", { class: "sx-fb-why" }, why) : null]);
            showNext();
          } else {
            setFb("wrong", [h("p", { class: "sx-fb-t" }, edit || combine ? "Not quite — compare with the circled marks above." : "Not quite — compare with the right answer above."), h("p", null, "Try again, or let me place them for you.")]);
            if (!placeBtn) {
              placeBtn = h("button", { type: "button", class: "qk-btn qk-btn-ghost", onclick: function () {
                task.place(lastRes || res);
                done = true; phase = "done"; task.lock(true);
                setFb("right", [h("p", { class: "sx-fb-t" }, "Placed. Read it, then press Next.")]);
                showNext();
              } }, "Place them for me");
              actions.insertBefore(placeBtn, checkBtn);
            }
          }
          return;
        }
        if (res.right) {
          var first = attempt === 1;
          var r = { firstCorrect: first, correctedAfter: !first, hintUsed: hintUsed(), rung: rung, state: task.getState() };
          var clean = first && !r.hintUsed;
          conclude(r, clean ? "Right!" : first ? "Right — with a little help." : "You fixed it!");
          return;
        }
        if (ONE_TRY[mode] || attempt >= 2) { return missed(res); }
        attempt = 2;
        lastTried = JSON.stringify(task.getState());
        holdAttempt();
        setFb("wrong", firstMissLines(res).concat(h("p", null, "Change your answer to try again.")));
        checkBtn.textContent = "Check again";
        setCheckState();
        bringFeedbackIntoView();
      }

      function onNextClick() {
        if (TEST) {
          var res = task.check();
          var r = { firstCorrect: !!res.right, correctedAfter: false, hintUsed: false, rung: "solo", state: task.getState() };
          o.onResolved(r);
          task.lock(true);
          return o.onNext();
        }
        o.onNext();
      }

      if (TEST) {
        checkBtn.hidden = true;
        nextBtn.hidden = false;
        nextBtn.disabled = true;
        nextBtn.title = "Answer the question to go on.";
      }

      if (attempt === 2) {
        checkBtn.textContent = "Check again";
        setFb("wrong", [h("p", null, "You have one try left on this question.")]);
      }
      setCheckState();
      later(function () { prompt.focus({ preventScroll: false }); }, 30);
      function later(fn, ms) { qTimers.push(setTimeout(function () { if (!died) { fn(); } }, ms)); }
      return { destroy: function () { died = true; qTimers.forEach(clearTimeout); task.destroy(); host.textContent = ""; } };
    }

    /* ---------- paragraph: run each combine part in order, the paragraph rewrites itself ---------- */
    function runParagraph(item, host, o) {
      var parts = item.parts.map(function (p) { return p.id ? { item: D.byId(p.id) } : { text: p.text }; });
      var combos = [];
      parts.forEach(function (p, k) { if (p.item) { combos.push(k); } });
      var view = h("p", { class: "sx-para", "aria-label": "The paragraph so far" });
      var live = {}, state = {}, results = [], ci = 0, sub = null;
      var subHost = h("div", { class: "sx-para-sub" });
      host.appendChild(h("div", { class: "sx-para-card qk-q" },
        h("p", { class: "sx-para-k" }, item.prompt || "Fix the paragraph."), view));
      host.appendChild(subHost);
      function paintPara() {
        view.textContent = "";
        parts.forEach(function (p, k) {
          var span = h("span", { class: "sx-para-p" });
          if (p.text) { span.textContent = p.text; }
          else if (live[k]) { span.className += (state[k] === "done" ? " is-done" : " is-cur"); span.innerHTML = live[k]; }
          else { span.className += " is-todo"; span.textContent = p.item.a + " " + p.item.b; }
          view.appendChild(span);
          view.appendChild(document.createTextNode(" "));
        });
      }
      function runPart() {
        if (sub) { sub.destroy(); }
        var k = combos[ci], last = ci === combos.length - 1;
        state[k] = "cur";
        paintPara();
        sub = runQuestion(parts[k].item, subHost, {
          test: o.test, silent: true, label: "Part " + (ci + 1) + " of " + combos.length,
          live: function (html) { if (html) { live[k] = html; paintPara(); } },
          onResolved: function (r) {
            state[k] = "done";
            results.push(r);
            paintPara();
            if (!last) { return {}; }
            var agg = {
              firstCorrect: results.every(function (x) { return x.firstCorrect; }),
              correctedAfter: false,
              hintUsed: results.some(function (x) { return x.hintUsed; }),
              rung: "solo", state: { parts: results.map(function (x) { return x.state; }) }
            };
            agg.correctedAfter = !agg.firstCorrect && results.every(function (x) { return x.firstCorrect || x.correctedAfter; });
            return o.onResolved(agg);
          },
          onNext: function () { if (last) { return o.onNext(); } ci += 1; runPart(); },
          nextLabel: last ? o.nextLabel : "Next part",
          labelNow: last ? o.labelNow : null
        });
      }
      if (!combos.length) { later(function () { o.onResolved({ firstCorrect: true, hintUsed: false, rung: "solo" }); o.onNext(); }, 0); return { destroy: function () { host.textContent = ""; } }; }
      runPart();
      return { destroy: function () { if (sub) { sub.destroy(); } host.textContent = ""; } };
    }

    show();
    return {
      destroy: function () {
        destroyed = true;
        timers.forEach(clearTimeout);
        if (current) { current.destroy(); current = null; }
        if (rootEl.parentNode) { rootEl.parentNode.removeChild(rootEl); }
      }
    };
  }

  root.SX_RUN = { start: start };
})(typeof window !== "undefined" ? window : this);
