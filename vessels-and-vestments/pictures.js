/* Illustrated scenes, numbered worksheet, and picture identification. */
(function () {
  "use strict";

  const { h, shuffle } = window.QuestKit;
  const { items, worksheet } = window.VesselsData;
  const art = window.VesselsArt;
  const terms = new Map(items.map(item => [item.id, item]));
  const numbers = new Map(worksheet.map((id, index) => [id, index + 1]));
  const groups = { priest: "The priest’s vestments", altar: "At the altar" };
  const scenes = { priest: art.scene("priest"), altar: art.scene("altar") };
  const modes = [
    ["find", "Find the object"],
    ["name", "Name the object"],
    ["match", "Match the labels"],
    ["worksheet", "Page 39 worksheet"]
  ];

  function button(label, action, attrs = {}) {
    return h("button", { type: "button", class: "qk-btn qk-btn-ghost", onclick: action, ...attrs }, label);
  }

  function sceneCard(group, opts = {}) {
    const scene = scenes[group];
    const frame = h("div", { class: "vv-scene-frame", "data-scene": group },
      h("div", { class: "vv-scene-illustration", html: scene.html }));
    for (const { id, x, y } of scene.spots) {
      const number = numbers.get(id);
      const named = opts.study ? " · " + terms.get(id).name : "";
      const highlight = opts.highlight === id;
      const matched = opts.matched?.has(id);
      if (opts.onlyHighlight && !highlight) continue;
      if (opts.pick && !matched) {
        const label = opts.study ? number + named : number + " · " + terms.get(id).appearance;
        frame.append(button(String(number), () => opts.pick(id), {
          class: "vv-pin" + (highlight ? " is-highlight" : ""),
          "data-item": id,
          "aria-label": label,
          "aria-pressed": opts.study ? String(highlight) : null,
          style: "--pin-x:" + x + "%;--pin-y:" + y + "%"
        }));
      } else {
        frame.append(h("span", {
          class: "vv-pin vv-pin-static" + (highlight ? " is-highlight" : "") + (matched ? " is-matched" : ""),
          "aria-hidden": "true",
          "data-item": id,
          style: "--pin-x:" + x + "%;--pin-y:" + y + "%"
        }, opts.onlyHighlight ? "?" : number));
      }
    }
    return h("section", { class: "vv-scene" }, h("h3", null, groups[group]), frame, opts.detail);
  }

  function studyScenes() {
    return h("div", { class: "vv-scenes" }, Object.keys(groups).map(group => {
      const detail = h("div", { class: "vv-scene-detail", role: "status" });
      const update = id => {
        const item = terms.get(id);
        detail.replaceChildren(h("strong", null, item.name), h("p", null, item.definition));
        card.querySelectorAll("button.vv-pin").forEach(pin => {
          const selected = pin.dataset.item === id;
          pin.classList.toggle("is-highlight", selected);
          pin.setAttribute("aria-pressed", String(selected));
        });
      };
      const card = sceneCard(group, { study: true, pick: update, detail });
      update(scenes[group].spots[0].id);
      return card;
    }));
  }

  function classTest() {
    return shuffle(worksheet).map(id => {
      const item = terms.get(id);
      const group = numbers.get(id) <= 3 ? "priest" : "altar";
      const close = window.VesselsData.confused.find(pair => pair.includes(id))
        ?.filter(key => key !== id) || [];
      const sameCategory = shuffle(items.filter(term =>
        term.id !== id && term.category === item.category && !close.includes(term.id)));
      const options = shuffle([item, ...close.map(key => terms.get(key)), ...sameCategory.slice(0, Math.max(0, 3 - close.length))]);
      const visual = sceneCard(group, { highlight: id, onlyHighlight: true });
      return {
        id: "class-picture-" + id,
        itemId: id,
        type: "mc",
        prompt: "Which item is marked in the picture?",
        visualHtml: h("div", { class: "vv-class-visual" }, visual, h("span", { class: "qk-sr" }, item.appearance)).outerHTML,
        choices: options.map(term => term.name),
        answer: options.indexOf(item),
        explain: item.name + " · " + item.appearance
      };
    });
  }

  function practice(host, initialMode = "find") {
    let mode = "find", order, step, right, missed, matched, label, labels;
    const round = h("div", { class: "vv-picture-round" });
    const controls = h("div", { class: "vv-options", role: "group", "aria-label": "Picture game" },
      modes.map(([key, name]) => button(name, () => start(key), { "data-picture-mode": key })));
    host.append(h("header", { class: "vv-heading" },
      h("h2", { tabindex: "-1" }, "Picture practice")), controls, round);

    function start(newMode, only) {
      mode = newMode;
      step = 0;
      right = 0;
      missed = [];
      matched = new Set();
      label = null;
      const pool = only || worksheet;
      order = mode === "worksheet" ? worksheet.filter(id => pool.includes(id)) : shuffle(pool);
      labels = shuffle(order);
      controls.querySelectorAll("button").forEach(control =>
        control.setAttribute("aria-pressed", String(control.dataset.pictureMode === mode)));
      question(false);
    }

    function question(focus) {
      if (step === order.length) {
        finish();
        return;
      }
      label = null;
      const id = order[step];
      const number = numbers.get(id);
      const item = terms.get(id);
      const find = mode === "find";
      const match = mode === "match";
      const write = mode === "worksheet";
      const prompt = h("h3", { class: "vv-picture-prompt", tabindex: "-1" },
        find ? "Find the " + item.name.toLowerCase() + "." :
          match ? "Pick a label, then tap its number." :
          "What is item " + number + "?",
        find || match ? null : h("span", { class: "qk-sr" }, " " + item.appearance));
      const feedback = h("div", { class: "qk-feedback", role: "status" });
      const labelNote = match ? h("p", { class: "vv-label-note", role: "status" }, "Choose a label to begin.") : null;
      const next = button("Next →", () => { step += 1; question(true); },
        { hidden: true, class: "qk-btn qk-btn-primary" });
      const panel = h("section", { class: "qk-panel vv-picture-panel" },
        h("p", { class: "vv-counter" }, (match ? "Label " : "Question ") + (step + 1) + " of " + order.length),
        prompt);
      let lock = false;

      function grade(guess, chosenId = id) {
        if (lock) return;
        lock = true;
        const correct = guess === chosenId;
        const answer = terms.get(chosenId);
        if (correct) right += 1;
        else missed.push(chosenId);
        if (match) matched.add(chosenId);

        for (const control of panel.querySelectorAll("button, select")) control.disabled = true;
        panel.querySelectorAll(".vv-pin").forEach(pin => {
          pin.classList.toggle("is-highlight", pin.dataset.item === chosenId);
        });
        feedback.classList.add(correct ? "is-right" : "is-wrong");
        feedback.append(h("strong", null, correct ? "You got it! " + answer.name : "The answer is " + answer.name + "."),
          h("p", null, answer.definition));
        next.textContent = step + 1 === order.length ? "See results →" : "Next →";
        next.disabled = false;
        next.hidden = false;
        next.focus();
      }

      if (match) {
        const bank = h("div", { class: "vv-options", role: "group", "aria-label": "Labels" },
          labels.filter(key => !matched.has(key)).map(key =>
            button(terms.get(key).name, () => {
              label = key;
              labelNote.textContent = terms.get(key).name + " selected. Tap its number.";
              bank.querySelectorAll("button").forEach(control =>
                control.setAttribute("aria-pressed", String(control.dataset.label === label)));
            }, { "data-label": key, "aria-pressed": "false" })));
        panel.append(bank, labelNote);
      }

      const groupKeys = find || match ? Object.keys(groups) : [number <= 3 ? "priest" : "altar"];
      panel.append(h("div", { class: "vv-scenes" + (groupKeys.length === 1 ? " vv-scenes-single" : "") },
        groupKeys.map(group => sceneCard(group, {
          matched,
          highlight: find || match ? null : id,
          pick: find ? grade : match ? guess => {
            if (label) grade(guess, label);
            else labelNote.textContent = "Choose a label before you tap a number.";
          } : null
        }))));

      if (write) {
        const select = h("select", { id: "vv-worksheet-answer", class: "qk-input", required: true },
          h("option", { value: "" }, "Choose a name"),
          items.map(term => h("option", { value: term.id }, term.name)));
        panel.append(h("form", { class: "qk-short vv-worksheet-form", onsubmit: event => {
          event.preventDefault();
          if (select.value) grade(select.value);
        } }, h("label", { class: "qk-sr", for: select.id }, "Name for item " + number),
        select, h("button", { type: "submit", class: "qk-btn qk-btn-primary" }, "Check")));
      } else if (mode === "name") {
        const neighbors = items.filter(term => term.id !== id && term.category === item.category);
        const choices = shuffle([item, ...shuffle(neighbors).slice(0, 3)]);
        panel.append(h("div", { class: "vv-options", role: "group", "aria-label": "Answer choices" },
          choices.map(term => button(term.name, () => grade(term.id), { "data-picture-answer": term.id }))));
      }
      panel.append(feedback, h("div", { class: "qk-row" }, next));
      round.replaceChildren(panel);
      if (focus) prompt.focus();
    }

    function finish() {
      const review = missed.length ? h("details", { class: "qk-review" },
        h("summary", null, "Review the items to practice"),
        h("ul", { class: "qk-review-list" }, missed.map(id => {
          const item = terms.get(id);
          return h("li", null, h("strong", null, numbers.get(id) + ". " + item.name), " · " + item.definition);
        }))) : null;
      const title = h("h3", { tabindex: "-1" }, "Picture practice complete");
      round.replaceChildren(h("section", { class: "qk-panel qk-center vv-picture-result" },
        title, h("p", { class: "qk-big" }, right + " / " + order.length), review,
        h("div", { class: "qk-row" },
          missed.length ? button("Practice missed items", () => { start(mode, missed); round.querySelector(".vv-picture-prompt").focus(); },
            { class: "qk-btn qk-btn-primary" }) : null,
          button("Play again", () => { start(mode); round.querySelector(".vv-picture-prompt").focus(); }))));
      title.focus();
    }
    start(initialMode);
  }

  window.VesselsPictures = { studyScenes, practice, classTest };
}());
