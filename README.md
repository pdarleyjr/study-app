# Study Quest

Interactive study games for a 5th grader and a 2nd grader, hosted on GitHub Pages:
**https://pdarleyjr.github.io/study-app/**

Everything is plain HTML, CSS and JavaScript. There is no build step and no server. Each game lives in its own folder with an `index.html`.

The home page (`index.html`) shows two big grade cards:

- **5th Grade Study Guides** opens `fifth-grade/index.html`, which shows Today's Plan (while it is active), the newer guides (see "Newer 5th-grade guides" below) and the seven original 5th-grade games below. Those games stay at their original URLs (for example `math-mission/`), so old bookmarks and home-screen links still work.
- **2nd Grade Study Guides** opens `second-grade/index.html`, which lists Spanish Days of the Week and Las horas. New 2nd-grade games live under `second-grade/<guide>/`.

| Game | Folder | What it covers |
| --- | --- | --- |
| Math Mission: Prime & Fraction Power-Up | `math-mission/` | Closed-book 5th-grade math review: primes, multiples, LCM, LCD, simplifying and equivalent fractions. One-tap 10-minute Morning Mission, a 5-minute review, three mini-games, and a 15-question Test Ready Challenge. See `docs/math-mission-rationale.md`. |
| Cosmic Quest: Stars & Galaxies | `stars-galaxies/` | Science Unit 3, Lesson 3 plus the Unit 3 Benchmark Review: stars, galaxies, solar system, comets, planets, star charts and orbit diagrams. Four missions, one open-book Chapter Detective, and a 15-question Benchmark Challenge. Has several files (see below). |
| European Exploration Quest | `european-exploration/` | Unit 4 L.4 and Unit 1 L.5: why Europeans sailed, astrolabe/compass/maps, nine explorers, motives, gold and silver, new foods, tobacco. Four short missions plus a final challenge. Has several files (see below). |
| Northeast States & Capitals | `northeast-states/` | Find the 11 states on a map, match capitals, spell every name, memory match, and a final challenge. Earns passport stamps. |
| Padre Nuestro | `spanish/` | The Our Father in Spanish: missing words, next line, meaning match, and a practice test. |
| First Americans & Cultural Regions | `social-studies-unit1/` | Social Studies Unit 1, Lessons 2 and 3. |
| Map Skills Mission | `map-skills/` | Map parts, map types, symbols, scale, grids, and contour lines. |
| Spanish Quest: ¿Cómo vivimos? | `spanish-unit2/` | 5th grade Spanish, *Descubre el español con Santillana E*, Unidad 2 (workbook pp. 19–32): housing, places and map directions, clothing/colors/prices, cleaning and household commands, community workers and ESTAR. Tonight's Study Mission, Quick Practice, 24-question Practice Test, 7-minute Morning Warm-Up. See "Spanish Quest files" below. |
| Sentence Express | `sentence-express/` | 5th grade English: subordinate conjunctions (6.5), commas in a series and with and, but, or or (8.2, 8.3), and the Chapter 8 punctuation and capitalization review. Tap-to-punctuate editor, rail-yard games, Tonight's Plan, 23-question Big Run, Night Check and Sunrise Run. See "Sentence Express files" below. |
| Ave María Quest | `ave-maria/` | 5th grade: recite the Ave María in Latin word for word (the class test is scored out of 31, one point per word). Tonight's Plan (~45 min with a break), learning games, challenge games, Test-day practice /31, Bedtime lock-in, Morning warm-up. See "Ave María Quest files" below. |
| Spanish Days of the Week Adventure | `second-grade/spanish-days/` | 2nd grade: the seven days in Spanish (lunes–domingo), order, before/after, listening, parent-checked oral recitation, Monday Morning Quick Review. See `docs/spanish-days-rationale.md`. |

## Works on iPad, phone, and desktop

- Layouts adapt to tablet (portrait and landscape), phone, and desktop screens.
- Buttons and tap targets are large (48 px or more), text is readable without zooming, and the games respect the "reduce motion" setting.
- After the first visit the games open without Wi-Fi (service worker). On an iPad, use Share → Add to Home Screen to get a Study Quest app icon.
- Progress is saved in the browser on that device only. Each grade page shows a best score for each game, and the home page shows how many 5th-grade games have been played.

## Shared files

- `index.html`: the home page with the two grade cards (5th grade and 2nd grade).
- `fifth-grade/index.html`: the list of 5th-grade games, with a best-score badge on each card.
- `second-grade/index.html`: the list of 2nd-grade games, a one-tap Monday Morning Quick Review button, and a "coming soon" row.
- `assets/app.js`: saves best scores (`StudyQuest.record(gameId, percent)`) and registers the service worker.
- `sw.js`: offline support. Bump `CACHE` in this file when you want every device to refresh its saved copy.
- `manifest.webmanifest` and `assets/icon*.png`: home-screen icon and app name.
- `404.html`: friendly "page not found" screen.

## Adding another study guide

1. Create the folder. A 2nd-grade game goes in `second-grade/my-new-guide/`. A 5th-grade game goes in a top-level folder such as `my-new-guide/`, like the existing ones.
2. In the `<head>`, copy the manifest, icon, and `app.js` lines from any game at the same depth. A top-level game uses `../`; a game in `second-grade/` uses `../../` (for example `<script defer src="../../assets/app.js"></script>`).
3. When a round ends, call `if (window.StudyQuest) StudyQuest.record("my-new-guide", percentCorrect);`.
4. Add a card for it on its grade page: `second-grade/index.html` (copy a `.guide` card, set its `href`, and set `data-best="my-new-guide"`) or `fifth-grade/index.html` (copy a `.card`, use an `href` such as `../my-new-guide/`, and add a `data-best` badge). The root `index.html` only has the two grade cards and does not need a new card.
5. Add the folder (and any extra files it loads) to the `PRECACHE` list in `sw.js` so it works offline, for example `"second-grade/my-new-guide/"`. Bump `CACHE` too.

## Spanish Days of the Week files (2nd grade)

- `second-grade/spanish-days/data.js`: the seven days (Monday first, accents, sound-it-out spelling, picture, move) and every question builder (después/antes, translation, listening, missing day, Challenge, Quick Review). Pure functions; `node --test` from the repo root runs `tests/spanish-days.test.js`, which checks spelling, every before/after pair (including domingo → lunes), unique choices, and that the Challenge always covers all seven days.
- `speech.js`: Spanish audio through the browser's own text-to-speech. It picks an `es-*` voice (preferring ones that work offline). If the device has none, the game shows sound-it-out spellings instead. There is no microphone use.
- `store.js`: progress under its own key `studyquest:spanish-days:v1` (first try, used a hint, and fixed after feedback are kept separately for each question). The Challenge's first-try percent goes to `StudyQuest.record("spanish-days", percent)`.
- `ui.js` (shared pieces and the train ordering board), `quiz.js` (question runner: hints, second try, missed items come back 2-3 questions later), `game.js` (screens; `#quick`, `#parent`, `#meet` and so on open a screen directly), `parent.js` (grown-ups page and printable review card), `styles.css`.
- Spoken recitation is checked by a grown-up tapping each card. It is never scored from a microphone.
- Why it is built this way: `docs/spanish-days-rationale.md`.

## European Exploration Quest files

- `european-exploration/data.js`: all the content. Every lesson and question has the handout photo it came from in `src`. To add another worksheet, add lessons, questions, and a mission here.
- `european-exploration/game.js`: the game engine (missions, questions with a hint and second try, matching, sorting, results).
- `european-exploration/art.js`: hand-drawn SVG pictures. `styles.css`: the look.
- Finished rounds call `StudyQuest.record("european-exploration", percent)`. Missed questions and per-mission scores are kept under the separate local key `studyquest:european-exploration:v1`.
- A few handout lines were reworded on purpose: the Americas are "new to Europeans" (not "discovered"), and the Cortés line avoids saying he killed Montezuma II.

## Math Mission files

- `math-mission/gen.js`: question generators for the 15 skills. Every question is built from numbers, then checked (exactly one correct option, no duplicates). Also holds the short worked examples shown after a miss. Pure functions, so it can be tested in Node.
- `math-mission/game.js`: engine (Morning Mission, 5-minute review, mini-games, Test Ready Challenge, practice-my-misses, skill tracking). `styles.css`: the look.
- Skill tracking (`studyquest:math-mission:v1`) keeps first-try success separate from fixed-after-explanation. Results go to `StudyQuest.record("math-mission", percent)` where percent is the share of questions answered correctly on the first try.
- Everything is closed-book. There is no lookup, notes or open-book mode.

## Cosmic Quest files

- `stars-galaxies/data.js`: all content. 15 benchmark objectives (one per Unit 3 Benchmark Review question), each with several question variants (`real` = reworded test question, `fresh` = new example), plus supporting chapter questions, lessons, missions, and the open-book tasks. Every question has a `src` (book page or "extra context").
- `stars-galaxies/game.js`: engine (missions, hint and second try, picture and tap-the-star questions, Benchmark Challenge, practice-my-misses, open-book Chapter Detective). `art-core.js` plus `art-stars.js`, `art-galaxies.js`, `art-system.js`: original SVG pictures. `styles.css`: the look.
- Only the Chapter Detective is open-book. Every other mode works without the textbook.
- The Benchmark Challenge result goes to `StudyQuest.record("stars-galaxies", percent)`. Mission stars, skill mastery and missed questions live under the local key `studyquest:stars-galaxies:v1`.
- The textbook's galaxy percentages (spiral/irregular/elliptical) are the textbook's claims, labelled that way in the game. Solar-system, comet, planet and model questions come from the benchmark itself and are marked as extra context because pages 137-143 do not teach them.

## Sentence Express files (5th grade English, Voyages in English 6.5 and 8.1–8.11)

- `sentence-express/markup.js`: each practice sentence is one correct string with light markup; the puzzle and the
  answer key are derived from it, so they cannot drift apart. Grading is deterministic and word by word.
- `sentence-express/data.js` (skills, plan, Big Run blueprint, abbreviations, item validation) and `bank-m1.js` …
  `bank-m4.js` (original sentences for each mission; no textbook sentences or art).
- `sentence-express/engine.js` (mastery, scheduling, set builders), `editor.js` (tap-only punctuation editor),
  `widgets.js`, `runner.js`, `games.js`, `app.js`, `art.js` and styles.
- Progress lives under `studyquest:sentence-express:v1`; the Big Run's first-try percent goes to
  `StudyQuest.record("sentence-express", percent)`. The Sunrise Run (morning review) never expires.
- Design and learning notes: `docs/sentence-express-contract.md`, `docs/sources/sentence-express-sources.md`.
  Tests: `tests/sentence-express-*.test.js`.
## Ave María Quest files (5th grade, Latin prayer)

- `ave-maria/data.js`: the prayer exactly as on the class test sheet (8 lines, 31 words, accents included), word
  meanings, kid pronunciation, English and Spanish lines, memory hooks, phrases, "spot the slip" mistakes, tonight's
  plan, and pure helpers (`vanishMask`, `scoreRecital`, `firstLetters`, `speechText`). `tests/ave-maria.test.js` pins
  the text to the sheet.
- `ave-maria/app.js` (screens, Tonight's Plan, word heat map, points and Latin ranks, prayer card), `games-learn.js` +
  `learn.css` (meet, learn parts A–D, disappearing words, bedtime, morning), `games-challenge.js` + `challenge.css`
  (what comes next, spot the slip, fill in the blank — typed or word bank, 8/16/31 blanks favouring shaky words,
  accent-tolerant with the right spelling shown — meaning match, word builder, test-day /31), `speech.js` (optional voice: an Italian
  voice reads Church Latin well, Spanish as fallback; no microphone), `art.js`, `styles.css`, `index.html`.
- Test-day practice is scored like the sheet (one point per word, attempts 1–3) and goes to
  `StudyQuest.record("ave-maria", percent)`. Everything else lives under `studyquest:ave-maria:v1`.
- Why it is built this way: `docs/ave-maria-contract.md`.

## Spanish Quest files (5th grade, Spanish Unit 2)

- `spanish-unit2/data.js`: all content — skills, exam blueprint, ESTAR chart, vocabulary, the fixed neighborhood `MAP`
  (direction answers are computed from it with `satisfies()`), the question bank (every item has a skill, family,
  difficulty, hint, explanation and workbook page source) and the four missions. Pure data/functions, testable in Node.
- `spanish-unit2/engine.js`: deterministic mastery tracking and set builders (diagnostic, practice, 24-question exam,
  fix-my-mistakes, morning warm-up). First-try correctness is stored separately from answers fixed after feedback.
- `spanish-unit2/app.js` (screens and question runner), `activities.js` (map explorer, closet, clean-up, ESTAR lab),
  `ui.js` (components), `art.js` (original SVG art and the map), `speech.js` (optional Spanish text-to-speech, no
  microphone), `styles.css`, `index.html`.
- Routes: `#mission`, `#mission/m1`…`m4`, `#practice`, `#test`, `#warmup`, `#fix`, `#progress`, `#sheet`.
- Progress lives under `studyquest:spanish-unit2:v1`; the Practice Test's first-try percent goes to
  `StudyQuest.record("spanish-unit2", percent)`. The warm-up never expires.
- Contract: `docs/spanish-unit2-contract.md`. Sources and uncertainties: `docs/sources/spanish-unit2-sources.md`.
  Tests: `tests/spanish-unit2.test.js`.

## Map data

The state outlines in `northeast-states/` come from US Census Bureau boundary data (public domain, via the `us-atlas` package). They were projected with an Albers projection and simplified so the whole game stays one small file.

## Newer 5th-grade guides

These guides share a small toolkit, `assets/quest-kit.js` + `assets/quest-kit.css` (quiz runner with first-try scoring and one fix-it round, full-screen zoom/pan image viewer, step bar, safe storage, confetti). The build contract is `docs/new-guides-contract.md`; source notes are in `docs/sources/`.

| Guide | Folder | What it covers |
| --- | --- | --- |
| Fractions: Quick Review | `fractions-review/` | Mixed numbers and fractions ≥ 1 (workbook p.47). 25 min: check homework against the original answer photo (odd problems only), visual review cards, 8-question quiz, fix your misses. |
| Religion Quest: Sacraments | `sacraments-quest/` | Unit 1 Review pp. 45–47. 25 min: check pages 46–47 against the original answer photos, Sacraments of Initiation + vocabulary review and sorting game, 10-question quiz. |
| Vessels and Vestments | `vessels-and-vestments/` | Religion, Chapter 5, p. 39. Illustrated priest and altar, numbered worksheet, 10-question picture test, flashcards, vocabulary games, and optional 10-, 20-, or 30-question mixed reviews. |
| Matter Lab: Solids, Liquids & Gases | `matter-lab/` | HMH Florida Science pp. 231–241 (SC.5.P.8.1). `#lesson`: 10-minute lab (Particle Explorer, Heat & Cool Lab, Density Detective, Matter Detective). `#challenge`: 15-minute Science Challenge. |
| Wild Robot Quest: The Truth & The Allies | `wild-robot-quest/` | *The Wild Robot Escapes* chapters 38–39 (family summary of pp. 103–107). 10 minutes: chapter cards, tap-through timeline, big ideas, 6-question quiz. |

- **Homework photos** live in `fractions-review/homework/` and `sacraments-quest/homework/`. They are the family's original files, byte-for-byte; `tests/source-images.test.js` checks their SHA-256. Never edit, re-encode or replace them.
- **Scores:** each quiz calls `StudyQuest.record(<folder name>, firstTryPercent)`. Answers fixed in the fix-it round are saved as "corrected" in the guide's own key (`studyquest:<folder>:v1`) and never raise the score.
- **Today's Plan** (`todays-plan/`): a one-day checklist for Wed Nov 11, 2026 shown at the top of `fifth-grade/` and full-screen at `todays-plan/`. All times live in `todays-plan/plan-data.js`. Ticks are saved under `studyquest:plan:2026-11-11:v1`, separate from scores. From **2026-11-13 00:00 Eastern** the plan disappears by itself (checked on load, on return to the tab, and every 30 s). The guides and all scores stay. `?now=<ISO time>` previews another time. For a future day, copy `plan-data.js` with new items, a new `id`/`storageKey` and a new `expiresAt`.
- All progress is stored in this browser on this device only (no accounts, no cloud sync).
- Tests: `node --test tests/*.test.js`.
