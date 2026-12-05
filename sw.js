/* Study Quest service worker: lets the games open with no Wi-Fi after the first visit.
   Pages: network first (so updates show up), falling back to the saved copy.
   Other files: saved copy first, refreshed in the background. */
var CACHE = "studyquest-v15";
var SCOPE = self.registration.scope;
var PRECACHE = [
  "", "index.html", "manifest.webmanifest",
  "assets/app.js", "assets/icon.svg", "assets/icon-192.png", "assets/icon-512.png", "assets/apple-touch-icon.png",
  "assets/quest-kit.js", "assets/quest-kit.css",
  "todays-plan/", "todays-plan/styles.css", "todays-plan/plan-data.js", "todays-plan/plan.js",
  "fractions-review/", "fractions-review/styles.css", "fractions-review/data.js", "fractions-review/app.js",
  "fractions-review/homework/mixed-numbers-worksheet-p47.png",
  "sacraments-quest/", "sacraments-quest/styles.css", "sacraments-quest/data.js", "sacraments-quest/app.js",
  "sacraments-quest/homework/about-the-sacraments-p46.jpg", "sacraments-quest/homework/sacraments-in-review-p47.png",
  "sacraments-quest/homework/unit1-review-p45.jpg",
  "vessels-and-vestments/", "vessels-and-vestments/styles.css", "vessels-and-vestments/data.js", "vessels-and-vestments/art.js",
  "vessels-and-vestments/pictures.js", "vessels-and-vestments/app.js",
  "matter-lab/", "matter-lab/styles.css", "matter-lab/data.js", "matter-lab/app.js",
  "wild-robot-quest/", "wild-robot-quest/styles.css", "wild-robot-quest/data.js", "wild-robot-quest/app.js",
  "spanish-unit2/", "spanish-unit2/styles.css", "spanish-unit2/data.js", "spanish-unit2/art.js", "spanish-unit2/ui.js",
  "spanish-unit2/speech.js", "spanish-unit2/engine.js", "spanish-unit2/activities.js", "spanish-unit2/app.js",
  "ave-maria/", "ave-maria/styles.css", "ave-maria/learn.css", "ave-maria/challenge.css", "ave-maria/data.js",
  "ave-maria/speech.js", "ave-maria/art.js", "ave-maria/games-learn.js", "ave-maria/games-challenge.js", "ave-maria/app.js",
  "ave-maria/catch.css", "ave-maria/window.css", "ave-maria/games-catch.js", "ave-maria/games-window.js",
  "sentence-express/", "sentence-express/styles.css", "sentence-express/editor.css", "sentence-express/games.css", "sentence-express/markup.js",
  "sentence-express/data.js", "sentence-express/bank-m1.js", "sentence-express/bank-m2.js", "sentence-express/bank-m3.js", "sentence-express/bank-m4.js",
  "sentence-express/engine.js", "sentence-express/art.js", "sentence-express/editor.js", "sentence-express/widgets.js", "sentence-express/runner.js",
  "sentence-express/games.js", "sentence-express/app.js",
  "spanish/", "social-studies-unit1/", "map-skills/", "northeast-states/",
  "european-exploration/", "european-exploration/styles.css", "european-exploration/data.js", "european-exploration/art.js", "european-exploration/game.js",
  "stars-galaxies/", "stars-galaxies/styles.css", "stars-galaxies/art-core.js", "stars-galaxies/art-stars.js", "stars-galaxies/art-galaxies.js",
  "stars-galaxies/art-system.js", "stars-galaxies/data.js", "stars-galaxies/game.js",
  "math-mission/", "math-mission/styles.css", "math-mission/gen.js", "math-mission/game.js",
  "fifth-grade/", "second-grade/",
  "second-grade/spanish-days/", "second-grade/spanish-days/styles.css", "second-grade/spanish-days/data.js", "second-grade/spanish-days/speech.js",
  "second-grade/spanish-days/store.js", "second-grade/spanish-days/ui.js", "second-grade/spanish-days/quiz.js", "second-grade/spanish-days/parent.js",
  "second-grade/spanish-days/game.js",
  "second-grade/spanish-hours/", "second-grade/spanish-hours/styles.css", "second-grade/spanish-hours/data.js",
  "second-grade/spanish-hours/clock.js", "second-grade/spanish-hours/app.js"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(PRECACHE.map(function (p) {
        return c.add(new Request(new URL(p, SCOPE), { cache: "reload" })).catch(function () { /* one miss must not block install */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf("studyquest-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== location.origin || url.href.indexOf(SCOPE) !== 0) return;

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match(new URL("index.html", SCOPE).href);
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) { // "?v=2" version tags still match the precached file
      var refresh = fetch(req).then(function (res) {
        if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      }).catch(function () { return hit; });
      return hit || refresh;
    })
  );
});
