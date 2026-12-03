/* Guide navigation, study cards, flashcards, and Quest Kit activity launchers. */
(function () {
  "use strict";

  const { h, runQuiz, shuffle, store } = window.QuestKit;
  const data = window.VesselsData;
  const art = window.VesselsArt;
  const pictures = window.VesselsPictures;
  const id = "vessels-and-vestments";
  const storeKey = "studyquest:" + id + ":v1";
  const local = store(storeKey);
  const main = document.getElementById("vv-content");
  const nav = document.getElementById("vv-nav");

  const tabs = [
    ["study", "Study"], ["pictures", "Pictures"], ["flashcards", "Flashcards"],
    ["games", "Games"], ["tests", "Practice Tests"]
  ];
  const flashModes = [
    ["image-name", "Picture → name"], ["name-definition", "Name → definition"],
    ["definition-name", "Definition → name"], ["name-image", "Name → picture"]
  ];
  const games = [
    ["choice", "Multiple choice", "Recognize each item from its clues."],
    ["spelling", "Spelling bee", "Type the names and check your spelling."],
    ["sort", "Category sort", "Decide which group each item belongs to."],
    ["confused", "Look-alikes", "Tell apart items that are easy to mix up."],
    ["matching-words", "Words and definitions", "Pair each name with its meaning."],
    ["matching-picture-names", "Pictures and names", "Pair each picture with its name."],
    ["matching-picture-definitions", "Pictures and definitions", "Pair each picture with its meaning."]
  ];
  const tests = [[10, "Quick practice"], [20, "Standard test"], [30, "Comprehensive test"]];

  function button(label, action, attrs = {}) {
    return h("button", { type: "button", class: "qk-btn qk-btn-ghost", onclick: action, ...attrs }, label);
  }

  function heading(title, instruction) {
    return h("header", { class: "vv-heading" },
      h("h2", { tabindex: "-1" }, title),
      instruction && h("p", null, instruction));
  }

  function showStudy() {
    main.append(heading("Get ready for the picture test", "Practice naming all 10 items from the pictures on page 39."),
      h("div", { class: "qk-row vv-start" },
        button("Start picture test →", () => { selectTab("tests"); startPictureTest(); },
          { class: "qk-btn qk-btn-primary", "data-start-picture-test": "" }),
        button("Page 39 worksheet", () => { selectTab("pictures"); show("pictures", true, "worksheet"); },
          { "data-start-worksheet": "" })),
      heading("Explore the priest and altar", "Tap a number to see the item’s name and what it’s used for."),
      pictures.studyScenes());
    for (const category of data.categories) {
      const terms = data.items.filter(item => item.category === category.id);
      main.append(h("section", { class: "vv-category" },
        h("h2", null, category.name),
        h("div", { class: "vv-term-grid" }, terms.map(item =>
          h("article", { class: "qk-panel vv-term", "data-term": item.id },
            h("div", { class: "vv-term-art", html: art.item(item.id) }),
            h("h3", null, item.name),
            h("p", null, item.definition),
            h("p", { class: "vv-appearance" }, item.appearance))))));
    }
  }

  function flashcards() {
    let mode = "image-name";
    let deck = shuffle(data.items);
    let index = 0;
    let revealed = false;
    const deckArea = h("div");
    const modes = h("div", { class: "vv-options", role: "group", "aria-label": "Flashcard direction" },
      flashModes.map(([key, title]) => button(title, () => {
        mode = key;
        index = 0;
        revealed = false;
        paint();
      }, { "data-flash-mode": key })));
    main.append(heading("Flashcards", "Think of the answer, then turn the card over."), modes, deckArea);

    function paint(focus) {
      modes.querySelectorAll("button").forEach(control =>
        control.setAttribute("aria-pressed", String(control.dataset.flashMode === mode)));
      const item = deck[index];
      const faces = {
        "image-name": ["picture", "name"],
        "name-definition": ["name", "definition"],
        "definition-name": ["definition", "name"],
        "name-image": ["name", "picture"]
      };
      const [front, back] = faces[mode];
      const answer = h("div", { id: "vv-flash-answer", class: "vv-flash-answer", hidden: !revealed },
        face(item, back, false));
      const flip = button(revealed ? "Hide answer" : "Show answer", () => {
        revealed = !revealed;
        paint("flip");
      }, { class: "qk-btn qk-btn-primary", "data-flip": "", "aria-expanded": String(revealed), "aria-controls": "vv-flash-answer" });
      function move(by) {
        index += by;
        revealed = false;
        paint("flip");
      }
      const shuffleButton = button("Shuffle cards", () => {
        deck = shuffle(data.items);
        index = 0;
        revealed = false;
        paint("flip");
      });
      deckArea.replaceChildren(h("section", { class: "qk-panel qk-center vv-flash" },
        h("p", { class: "vv-counter" }, "Card " + (index + 1) + " of " + deck.length),
        face(item, front, true), answer, flip,
        h("div", { class: "qk-row vv-flash-controls" },
          button("← Previous", () => move(-1), { disabled: index === 0 }),
          button("Next card →", () => move(1), { disabled: index === deck.length - 1 }),
          shuffleButton)));
      if (focus === "flip") flip.focus({ preventScroll: true });
      if (revealed && focus) window.QuestKit.announce(back === "picture" ? item.appearance : item[back]);
    }
    paint();
  }

  function face(item, side, isFront) {
    if (side === "picture") return h("div", { class: "vv-flash-art", html: art.item(item.id, { answerHidden: isFront }) });
    return h(isFront ? "h3" : "p", { class: "vv-flash-words" }, item[side]);
  }

  function quiz(title, build, assessment, quizName) {
    const host = h("div", { class: "vv-quiz" });
    const tab = assessment ? "tests" : "games";
    const back = button(assessment ? "← Practice tests" : "← All games", () => show(tab, true), { class: "qk-btn qk-btn-ghost vv-quiz-back" });
    main.replaceChildren(heading(title), back, host);
    runQuiz(host, build(), {
      title,
      reshuffle: build,
      quizName,
      ...(assessment ? { id, storeKey } : {})
    });
    host.scrollIntoView({ block: "start" });
  }

  function showGames() {
    main.append(heading("Learning games"),
      h("div", { class: "vv-launch-grid" }, games.map(([mode, title, description]) =>
        launch(title, description, { "data-game": mode }, () =>
          quiz(title, () => data.buildPractice(mode, art.item), false)))));
  }

  function launch(title, description, attrs, action) {
    return h("button", { type: "button", class: "qk-panel vv-launch", onclick: action, ...attrs },
      h("span", { class: "vv-launch-title" }, title),
      h("span", { class: "vv-launch-copy" }, description),
      h("span", { class: "vv-launch-arrow", "aria-hidden": "true" }, "→"));
  }

  function startPictureTest() {
    quiz("Page 39 picture test", pictures.classTest, true, "class-picture");
  }

  function showTests() {
    const results = local.get().quiz || {};
    const picture = results["class-picture"];
    main.append(heading("Practice tests"),
      launch("Page 39 picture test", "Name all 10 items from the pictures." + (picture ? " Best " + picture.best + "%." : ""),
        { "data-test-picture": "" }, startPictureTest),
      h("section", { class: "vv-category" },
        heading("Extra review tests", "Try pictures, definitions, matching, and spelling."),
        h("div", { class: "vv-launch-grid vv-test-grid" }, tests.map(([count, title]) => {
        const key = "test-" + count;
        const previous = results[key];
        const text = count + " questions" + (previous ? " · Best " + previous.best + "%" : "");
        return launch(title, text, { "data-test": count }, () =>
          quiz(title, () => data.buildTest(count, art.item), true, key));
      }))));
  }

  const screens = { study: showStudy, pictures: mode => pictures.practice(main, mode), flashcards, games: showGames, tests: showTests };

  function selectTab(tab) {
    if (window.location.hash !== "#" + tab) window.history.pushState(null, "", "#" + tab);
    markTab(tab);
  }

  function markTab(tab) {
    nav.querySelectorAll("a").forEach(link => {
      if (link.dataset.tab === tab) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  function show(tab, focus, mode) {
    main.replaceChildren();
    markTab(tab);
    screens[tab](mode);
    if (focus) main.querySelector("h2").focus();
  }

  function tabFromHash() {
    const hash = window.location.hash.slice(1);
    return tabs.some(([key]) => key === hash) ? hash : "study";
  }

  nav.replaceChildren(...tabs.map(([key, label]) => h("a", {
    href: "#" + key, "data-tab": key, onclick: event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (window.location.hash !== "#" + key) window.history.pushState(null, "", "#" + key);
      show(key, true);
    }
  }, label)));
  nav.hidden = false;
  document.querySelector(".qk-skip").addEventListener("click", event => {
    event.preventDefault();
    main.querySelector("h2").focus();
  });
  document.querySelector(".vv-hero-illustration").innerHTML = art.item("chalice", { answerHidden: true });
  window.addEventListener("hashchange", () => show(tabFromHash(), true));
  show(tabFromHash(), false);
}());
