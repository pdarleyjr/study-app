(function () {
  "use strict";

  const { h, celebrate, store } = window.QuestKit;
  const data = window.HoursData;
  const clock = window.HoursClock;
  const lesson = document.getElementById("lesson");
  const nav = document.querySelector(".lh-nav");
  const gameId = "spanish-hours";
  const scores = store("studyquest:spanish-hours:v1");
  const tabs = [
    ["study", "Explore"], ["read", "Read the clock"], ["set", "Set the clock"], ["challenge", "Clock challenge"]
  ];
  const levels = [
    ["hours", "On the hour", "Start with the long hand at 12."],
    ["landmarks", "Quarter and half hours", "Play with :00, :15, :30, and :45."],
    ["all", "All around the clock", "Play with every five-minute mark."]
  ];
  const speech = window.speechSynthesis;
  let activeMode = null;

  function button(label, action, attrs = {}) {
    return h("button", { type: "button", class: "qk-btn qk-btn-ghost", onclick: action, ...attrs }, label);
  }

  function heading(title, help) {
    return h("header", { class: "lh-heading" }, h("h2", { tabindex: "-1" }, title), help && h("p", null, help));
  }

  function listenLine(getPhrase) {
    const status = h("span", { class: "lh-speech-status", role: "status" });
    const listen = button(["Listen", h("span", { "aria-hidden": "true" }, "◖))")], () => {
      const voices = speech?.getVoices().filter(voice => /^es(?:[-_]|$)/i.test(voice.lang)) || [];
      const voice = voices.find(item => item.localService && /^es[-_](US|MX)$/i.test(item.lang)) ||
        voices.find(item => item.localService) || voices[0];
      if (!voice || typeof window.SpeechSynthesisUtterance !== "function") {
        status.textContent = "No Spanish voice is available here. You can still read it aloud.";
        return;
      }
      status.textContent = "";
      speech.cancel();
      const reading = new window.SpeechSynthesisUtterance(getPhrase() + ".");
      reading.lang = voice.lang;
      reading.voice = voice;
      reading.rate = .8;
      reading.addEventListener("error", event => {
        if (event.error !== "canceled" && event.error !== "interrupted") {
          status.textContent = "Audio is unavailable. You can still read it aloud.";
        }
      });
      speech.speak(reading);
    }, { class: "qk-btn qk-btn-ghost lh-listen", "data-listen": "" });
    return h("div", { class: "lh-listen-line" }, listen, status);
  }

  function spanishPhrase(hour, minute) {
    const { stem, tail } = data.parts(hour, minute);
    return [stem + " ", h("span", { class: minute > 30 ? "lh-menos" : "lh-tail" }, tail)];
  }

  function study() {
    let hour = 1, minute = 0;
    const spoken = h("p", { class: "lh-say", lang: "es", "data-spoken": "", tabindex: "-1", "aria-live": "polite" });
    const digital = h("output", { class: "lh-digital", "aria-label": "Time shown", "aria-live": "off", "data-digital": "" });
    const tip = h("p", { class: "lh-tip" });
    const examples = [[1, 0], [2, 5], [2, 40]];
    function chooseTime(hr, min) {
      dial.show(hr, min);
      update(hr, min);
    }
    const samples = h("div", { class: "lh-examples" }, examples.map(([hr, min]) => button(
      data.digital(hr, min), () => chooseTime(hr, min), { "data-example": data.digital(hr, min), "aria-label": "Show " + data.digital(hr, min) })));
    const dial = clock.create({ hour, minute, guide: true, label: "Practice clock", onChange: update });
    lesson.append(
      h("div", { class: "lh-explore-intro" },
        heading("Move the hands", "Choose a hand. Tap a number, drag the hand, or use + and −."),
        button("Try 2:05 →", () => {
          chooseTime(2, 5);
          spoken.focus();
        }, { class: "qk-btn qk-btn-primary", "data-try-clock": "" })),
      h("div", { class: "lh-study-grid" },
        h("section", { class: "lh-reading-panel" },
          h("div", { class: "lh-reading-header" }, h("h3", { lang: "es" }, "¿Qué hora es?"), digital),
          spoken, tip,
          listenLine(() => data.phrase(hour, minute))),
        h("section", { class: "lh-clock-panel", "aria-label": "Interactive clock" }, dial.el),
        h("div", { class: "lh-source-examples" }, h("h3", null, "Times from class"), samples)),
      h("section", { class: "lh-rules", "aria-label": "Clock tips" },
        h("article", null, h("strong", { lang: "es" }, "En punto"), h("p", null, "Long hand on 12. Say the hour.")),
        h("article", null, h("strong", { lang: "es" }, "Y"), h("p", null, "Long hand from 1 to 6. Count minutes past the hour.")),
        h("article", null, h("strong", { lang: "es" }, "Menos"), h("p", null, "Long hand from 7 to 11. Say the next hour and count back."))),
      h("details", { class: "lh-minute-guide" },
        h("summary", null, "See all 12 minute phrases"),
        h("div", { class: "lh-minute-map", "aria-label": "Choose minutes for the practice clock" },
          data.minutes.map(min => button([
            h("span", { class: "lh-minute-number" }, ":" + String(min).padStart(2, "0")),
            h("span", { lang: "es" }, data.parts(hour, min).tail)
          ], () => {
            chooseTime(hour, min);
            spoken.focus();
          }, { "data-minute-example": min })))));

    function update(hr, min) {
      hour = hr;
      minute = min;
      spoken.replaceChildren(...spanishPhrase(hr, min));
      digital.value = data.digital(hr, min);
      tip.textContent = data.explain(hr, min);
      samples.querySelectorAll("button").forEach(example =>
        example.setAttribute("aria-pressed", String(example.dataset.example === digital.value)));
    }
    update(hour, minute);
  }

  function launch(title, description, action, attrs) {
    return button([
      h("span", { class: "lh-launch-title" }, title), h("span", { class: "lh-launch-copy" }, description),
      h("span", { class: "lh-launch-arrow", "aria-hidden": "true" }, "→")
    ], action, { class: "lh-launch", ...attrs });
  }

  function practice(mode) {
    const read = mode === "read";
    const title = read ? "Read the clock" : "Set the clock";
    lesson.append(heading(title, read ? "Look at the clock. Pick the matching time in Spanish." : "Read or listen to the time. Move both hands to match."),
      h("div", { class: "lh-levels" }, levels.map(([id, name, help]) => launch(name, help,
        () => startRound(mode, id), { "data-level": id }))));
  }

  function challenge() {
    const best = scores.get();
    lesson.append(heading("Clock challenge", "Read the clock, set the hands, and finish Spanish time phrases."),
      h("section", { class: "qk-panel lh-challenge-start" },
        h("h3", { lang: "es" }, "¡A jugar!"),
        h("p", null, "12 questions. Every five-minute mark appears once."),
        Number.isFinite(best.best) && h("p", { class: "lh-best", "data-best-score": "" }, "Best score " + best.best + "%"),
        button("Start challenge →", () => startRound("challenge", "all"), { class: "qk-btn qk-btn-primary", "data-start-challenge": "" })));
  }

  function startRound(mode, level, redo) {
    speech?.cancel();
    const questions = redo || data.rounds(mode, level);
    const title = tabs.find(([key]) => key === mode)[1];
    let index = 0, right = 0, streak = 0;
    const missed = [];
    const panel = h("div", { class: "lh-round" });
    lesson.replaceChildren(heading(redo ? "Try the missed clocks" : title),
      button("← " + (mode === "challenge" ? "Challenge menu" : "Choose a level"), () => show(mode, true), { class: "qk-btn qk-btn-ghost lh-round-back" }),
      panel);
    renderQuestion();

    function renderQuestion() {
      const question = questions[index];
      if (!question) {
        finish();
        return;
      }
      speech?.cancel();
      const { hour, minute, type } = question;
      const isSet = type === "set";
      const isParts = type === "parts";
      const total = questions.length;
      const questionTitle = isSet ? "Set the hands to this time" : isParts ? "Finish the Spanish time" : "What time is it?";
      const prompt = h("h3", { class: "lh-round-question", tabindex: "-1" }, questionTitle);
      const { stem, tail } = data.parts(hour, minute);
      const reference = data.phrase(hour, minute);
      const correct = isParts ? tail : reference;
      const starter = hour === 12 ? 1 : hour + 1;
      let selectedHour = starter, selectedMinute = 0, answered = false;
      const dial = clock.create(isSet ? {
        hour: starter, minute: 0, label: "Set your clock",
        onChange(hr, min) { selectedHour = hr; selectedMinute = min; }
      } : { hour, minute, label: "Read this clock" });
      const feedback = h("div", { class: "qk-feedback lh-feedback", role: "status" });
      const next = button(index + 1 === total ? "See results →" : "Next clock →",
        () => { index += 1; renderQuestion(); },
        { class: "qk-btn qk-btn-primary", "data-next": "", hidden: true });
      const actions = h("div", { class: "lh-answers" });
      const questionHeader = h("header", { class: "lh-question-header" }, prompt);
      const response = h("div", { class: "lh-response" });
      if (isSet) questionHeader.append(
        h("p", { class: "lh-say", lang: "es" }, spanishPhrase(hour, minute)),
        listenLine(() => reference));
      if (isParts) questionHeader.append(h("p", { class: "lh-say", lang: "es" }, stem + " …"));

      if (isSet) {
        actions.append(button("Check the hands", () => grade(selectedHour === hour && selectedMinute === minute),
          { class: "qk-btn qk-btn-primary", "data-check": "" }));
      } else {
        actions.append(...question.choices.map(value => button(value,
          event => grade(value === correct, event.currentTarget),
          { "data-choice": value, lang: "es" })));
      }
      response.append(actions, feedback, next);
      const tickets = h("div", { class: "lh-tickets", "aria-hidden": "true" },
        questions.map((_, idx) => h("span", { class: idx < index ? "is-done" : idx === index ? "is-current" : "" })));
      panel.replaceChildren(
        h("div", { class: "lh-progress" }, h("strong", null, "Clock " + (index + 1) + " of " + total),
          streak > 1 ? h("span", { class: "lh-streak" }, streak + " in a row!") : null, tickets),
        h("div", { class: "lh-round-grid" }, questionHeader, h("div", { class: "lh-clock-panel" }, dial.el), response));
      prompt.focus({ preventScroll: true });
      panel.scrollIntoView({ block: "start" });

      function grade(ok, picked) {
        if (answered) return;
        answered = true;
        if (ok) { right += 1; streak += 1; }
        else { missed.push(question); streak = 0; }
        for (const control of actions.querySelectorAll("button")) {
          control.disabled = true;
          if (control.dataset.choice === correct) control.classList.add("is-correct");
          else if (control === picked) control.classList.add("is-miss");
        }
        dial.setEnabled(false);
        if (isSet && !ok) dial.show(hour, minute);
        feedback.classList.add(ok ? "is-right" : "is-wrong");
        feedback.append(h("strong", null, ok ? "¡Muy bien!" : "Here’s the matching time"),
          h("p", { class: "lh-correction" }, h("span", { lang: "es" }, reference), " · " + data.digital(hour, minute)),
          h("p", null, data.explain(hour, minute)));
        if (!isSet) feedback.append(listenLine(() => reference));
        next.hidden = false;
        next.focus();
      }
    }

    function finish() {
      const pct = Math.round(right / questions.length * 100);
      if (mode === "challenge" && !redo) {
        scores.update(saved => ({ best: Math.max(saved.best || 0, pct), last: pct }));
        window.StudyQuest?.record(gameId, pct);
      }
      const title = h("h3", { tabindex: "-1" }, redo ? "Nice practice!" : "Clock round complete!");
      const buttons = h("div", { class: "qk-row" },
        missed.length ? button("Practice missed clocks", () => startRound(mode, level, missed),
          { class: "qk-btn qk-btn-primary", "data-retry": "" }) : null,
        button("Play again", () => startRound(mode, level),
          { class: "qk-btn " + (missed.length ? "qk-btn-ghost" : "qk-btn-primary") }));
      panel.replaceChildren(h("section", { class: "qk-panel qk-center lh-result", "data-result": "" },
        title, h("p", { class: "qk-big" }, right + " / " + questions.length),
        h("p", null, "Correct on this round"), buttons));
      title.focus();
      if (right === questions.length) celebrate("¡Muy bien!");
    }
  }

  const screens = { study, read: () => practice("read"), set: () => practice("set"), challenge };
  function show(mode, focus) {
    speech?.cancel();
    activeMode = mode;
    lesson.replaceChildren();
    for (const link of nav.querySelectorAll("a")) {
      if (link.dataset.mode === mode) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    screens[mode]();
    if (focus) lesson.querySelector("h2").focus();
  }

  function fromHash() {
    const key = window.location.hash.slice(1);
    return Object.hasOwn(screens, key) ? key : "study";
  }

  nav.append(...tabs.map(([id, title]) => h("a", {
    href: "#" + id, "data-mode": id, onclick: event => {
      if (event.button !== 0 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (window.location.hash !== "#" + id) window.history.pushState(null, "", "#" + id);
      show(id, true);
    }
  }, title)));
  nav.hidden = false;
  document.querySelector(".qk-skip").addEventListener("click", event => {
    event.preventDefault();
    lesson.querySelector("h2").focus();
  });
  document.querySelector(".lh-hero-art").append(clock.create({ hour: 10, minute: 10 }).el);
  window.addEventListener("hashchange", () => {
    const key = fromHash();
    if (key !== activeMode) show(key, true);
  });
  show(fromHash(), false);
}());
