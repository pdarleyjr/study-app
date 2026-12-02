# Sentence Express — build contract (Wed Dec 2; test Thu Dec 3, 2026)

A 5th grader studies alone on a school iPad tonight for a grammar test tomorrow: *Voyages in English* Grade 5,
**6.5 Subordinate Conjunctions**, **8.2 Commas in a Series**, **8.3 Commas with Conjunctions** and the **Chapter 8
Punctuation and Capitalization review (8.1–8.11)**. Folder `sentence-express/`, StudyQuest id `sentence-express`,
storage key `studyquest:sentence-express:v1`, globals `SX_*`, CSS prefix `sx-`. Static HTML/CSS/ES5-style JS only
(no framework, build, CDN, network, external fonts or images). Follow `docs/new-guides-contract.md`. Label practice
tests "practice, not your teacher's test"; promise no score. Original sentences only (no textbook sentences,
subjects, names, photos or art). Never put the child's name anywhere.

## 1. Theme
A night rail yard; he is the Yard Chief; a sentence-train leaves only when built right. One metaphor only:
**engine** = independent (main) clause; **trailer** = dependent clause; **hitch** = subordinate conjunction (front
of the trailer, part of it); **coupler** = and/but/or joining two engines. Always show the real grammar terms too.
Progress map: a 15-car train, one car per skill, state shown by shape + icon + word. Navy and amber; sunrise orange
in the morning. Plain, calm question screens. No mascots, timers, lives, buzzers, speech, free typing or drag.

## 2. Files and ownership (one owner per file; never edit another part's files)

| Part | Owns |
| --- | --- |
| lead (done — read only) | `sentence-express/markup.js`, `sentence-express/data.js`, `sentence-express/bank-m1.js`…`bank-m4.js` (seed now; full banks arrive from the lead), `tests/sentence-express-bank.test.js`, `sw.js`, `fifth-grade/index.html`, `tests/offline-precache.test.js`, `README.md`, `docs/**` |
| A engine | `sentence-express/engine.js`, `tests/sentence-express-engine.test.js` |
| B interaction | `sentence-express/editor.js`, `sentence-express/widgets.js`, `sentence-express/runner.js`, `sentence-express/editor.css` |
| C shell | `sentence-express/index.html`, `sentence-express/styles.css`, `sentence-express/art.js`, `sentence-express/app.js` |
| D games | `sentence-express/games.js`, `sentence-express/games.css` |

Script order (all `defer`): `../assets/app.js`, `../assets/quest-kit.js`, `markup.js`, `data.js`, `bank-m1.js`,
`bank-m2.js`, `bank-m3.js`, `bank-m4.js`, `engine.js`, `art.js`, `editor.js`, `widgets.js`, `runner.js`, `games.js`,
`app.js`. Styles: `../assets/quest-kit.css`, `styles.css`, `editor.css`, `games.css`. Body `class="qk qk-express sx"`.

**`markup.js` and `data.js` are the source of truth for data shapes — read them first.** `SX_MARKUP` gives
`parse, copy, puzzle, diff, grade(item,state,D.ABBR), decisions, stateAfter, wordText, fullWord, cleanText,
cleanHtml, plainWords, markType, toolsFor, ALL_TOOLS`. `SX_DATA` gives `META, SECTIONS, SKILLS, MISSIONS, GAMES,
PLAN, SHORT_PLAN, EXAM, MIN_P, SCOUT_SKILLS, CONJ, ABBR, items(), families(), byId(), bySkill(skill,pool),
skill(id), mission(id), validate(item)`. A word is `{t, cap, apos:[k], pre:[{m,lock}], post:[{m,lock}], u, lock,
br, form:{full,short,value}|null, capLock, aposLock, uLock, formLock}`. Item types: `edit` (with optional
`ask:{label,choices,answer}`, `twin`, `alt`), `combine` (`a`, `b`, `conj`, `ans`, `strip`), `paragraph`
(`parts:[{text}|{id}]`), `pick` (`choices`+`answer`, or `template`+`drops`), `tap` (`ans`, `targets` word indices),
`paint` (`ans`, `engine:[from,to]`, `trailer:[from,to]`, `hitch`), `sort` (`bins`, `cards:[{t,bin}]`), `tiles`
(`slots:[{first?,answer}]`, `bank`, `anyOrderWithinFirst?`). Common: `{id, skill, family, sec, pool:"p"|"t"|"m",
form:"A"|"B" (pool t), scout?, tag?, why?, source}`. Families: `{skill, side:"need"|"leave"|null, hint, why}`.
Pools: `p` practice, `t` Big Run (forms A and B), `m` morning only. Items of pool `t` never appear in practice.

The seed banks have only a few items; build and test against them (and, if you need more, temporary fixtures you
do NOT commit). Everything must also work with the full banks (about 190 items, same shapes).

## 3. Signature mechanic: the Send-It Editor (part B)
- The sentence is a row of word tiles (font 22px+, wraps) with a FIXED slot (at least 44×52px) before the first
  word and after each word. Slots never resize or reflow when marks are added. aria-label "slot after dogs".
- Tool tray: `,` `.` `?` `!`, apostrophe, open quote, close quote, **Aa** capital, **underline**, **Abbr**, eraser.
  Tap a tool, then a slot or word; the tool stays selected; tapping a placed mark with the same tool (or the eraser)
  removes it. Locked marks (`lock:true`, `capLock`, …) look "pre-inked" and cannot change.
- Slot between words i and i+1 holds `post` of word i and, for an open quote, `pre` of word i+1. The slot before
  word 0 accepts only an open quote.
- A closing quote sharing a slot with `, . ? !` opens two big buttons showing both orders (mark inside / outside).
- Apostrophe tool: tap a word → it zooms into large letters with gaps; tap the exact gap (tap again to remove).
- Aa flips a word's first letter. Underline: tap the first then the last word of the title (tap again to clear).
- Abbr: tap a word → picker built from `D.ABBR[word.form.full]` (correct short form plus distractors, shuffled;
  never offer an accepted variant as wrong). Other words say "No short form".
- A large **No marks needed** stamp is a real answer. **Check** is disabled until he edits or stamps.
- A live "clean copy" line (`M.cleanHtml`) shows the sentence as on paper.
- Single-skill rounds show only the item's tools (`puzzle.tools`); mixed rounds and tests show every tool
  (`M.ALL_TOOLS`) in two rows plus a sweep prompt: "Start (capitals) · Middle (commas, apostrophes, quotes) ·
  End (end mark)".
- `showFix(target)`: render the correct sentence with changed marks enlarged and circled.
- Tap only. No keyboard typing, so iPad autocorrect cannot answer for him. Everything is a button (keyboard works).

## 4. Runner, feedback, ladder (part B)
- Right first try: one line naming the rule (`item.why || family.why`); a short train roll-out (≤1.2s, skippable,
  none with reduced motion).
- First miss: keep what he did; say how many are missing and how many do not belong, NOT where; show
  `ENG.message(item, grade)` (the family's rule question; `order` and `apos-spot` have their own). Second try.
- Second miss: show the correct sentence (changed marks circled), one reason, and the `twin` sentence if present
  (the case where the decision flips). Then the board resets and he places the marks himself before Next.
- "Peek at the rule" counts as a hint. No rule text is visible otherwise.
- Ladder for edit items (`ctx.rung(skill)`): **Watch** = tap through `M.decisions`/`M.stateAfter`, one mark per tap
  with its reason; **Help** = all but the last decision pre-placed (then half placed on the next Help item);
  **Solo** = blank. Watch/Help never earn a lock (ev.rung records it).
- `ask` sub-question: a drop-down/choice row under the editor; both parts must be right for a clean answer; record
  the item once, and name the wrong part in feedback.
- `combine`: first choose and/but/or from a drop-down by meaning, then punctuate the joined sentence in the editor.
- `paragraph`: show the paragraph, run each combine part in order, and rewrite the paragraph live.
- Practice/check modes: a missed item comes back later as a sibling via `ENG.requeue`.
- Test mode: one pass, answers changeable until Next, full tray, no hints, no correctness until the end, saved
  after every item (`ctx.saveRun`), resumable.
- Night mode: short feedback and immediate fix. Sunrise/doorway: one try, short feedback, immediate fix.
- Points: 10 clean, 4 helped or fixed on second try, +8 "comeback" for beating an item/family missed earlier.
  Nothing is ever taken away. Call `ctx.record(ev)` once per answered item (not per tap), `ctx.award` for points.

Interfaces (part B provides):
- `SX_EDITOR.create(mount, {item, tools:"auto"|"full", state?, onChange}) → {getState(), setState(words), reset(),
  touched(), stamped(), isReady(), showFix(target), lock(), destroy()}`
- `SX_WIDGETS.create(mount, item, {onChange}) → {isReady(), check() → {right, parts:[{name,right}]}, showFix(),
  reset(), lock(), destroy()}` for `pick|tap|paint|sort|tiles` (paint: choose the labelled, patterned highlighter
  **Engine: independent** or **Trailer: dependent**, tap first and last word; when right the trailer unhooks and
  reads "cannot stand alone". sort: tap card then bin. tiles: tap tiles into slots; with `anyOrderWithinFirst`
  any order within the same first letter is right.)
- `SX_RUN.start(mount, {ids, mode, ctx, title?, resume?, onDone(summary)}) → {destroy()}` with modes
  `scout|practice|check|test|fix|night|sunrise|doorway`. `summary = {answers:[ev], missed:[id], clean, total}`.
  Scout: feedback, no score, no requeue. Test: onDone fires after the last item; the shell shows results.

## 5. Engine (part A, pure, immutable, Node-testable; `module.exports` / `window.SX_ENGINE`)
`createRng(seed)`, `newProgress()`, `normalize(saved)` (corrupt input → fresh), `recordAnswer(p, ev) → p'` with
`ev = {qid, skill, family, sec, mode, rung, firstCorrect, hintUsed, correctedAfter, at}`,
`skillState(p, skill, now) → {state:"new"|"practicing"|"tonight"|"in", label, clean, tries}`,
`ranked(p) → skill ids` (priority = weight × weakness, highest first), `startRung(p, skill) → "watch"|"help"|"solo"`,
`build(kind, p, {skills, n, seed, form, missed}) → [itemId]`, `requeue(queue, pos, itemId, p, seed) → queue'`,
`message(item, grade) → {title, counts, question}`, `scoreRun(answers) → {total, clean, pct,
bySection:{sec:{clean,total}}, missed}`.

Rules:
- Per answer: **clean** (first try, no hint) = 1, **helped** (hint, or fixed on second try) = 0.5, **missed** = 0.
  Watch, Help and Scout answers never earn a lock.
- States: New, Practicing, **Locked Tonight** = two clean Solo answers (practice, check, test or night) on different
  items with at least 3 other answered items between them; `needsLeave` skills (series, compound, address-yesno,
  apostrophe) need at least one clean `need` and one clean `leave` family among them. A later miss → Practicing.
  **Locked In** = a locked skill answered clean 6+ hours after locking, or clean in sunrise.
- startRung: last scout answer for the skill missed → "watch"; scout clean → "solo"; no data → "help"; two Solo
  misses in a row → "help" once.
- Priority weight from `D.SKILLS[].weight`; weakness: new > recent misses > practicing > locked.
- `build` kinds: `scout` (one item per `D.SCOUT_SKILLS`, preferring `scout:true` pool-p items), `block`
  (opts.skills, n default 4, pool p, least-seen first, includes both need and leave for needsLeave skills),
  `mixed` (opts.skills, n, interleaved, no two same skill in a row when avoidable), `check` (mission skills, 4–6,
  at least one per skill, interleaved), `car` (opts.skills[0], n 5, weak-weighted), `test` (all pool-t items of
  `opts.form`, ordered by `D.EXAM.sectionOrder`, section 8.8 grouped with 8.6), `mini` (8 pool-t items favouring the
  weakest skills), `fix` (for each id in opts.missed: a sibling first — same family, else same skill, pool p,
  unseen preferred — and the original later), `night` (≤6: missed, then helped, then unlocked skills; fresh pool-p
  items), `sunrise` (opts.missed first, then one pool-m item per skill not Locked In by priority, ≤15), `doorway`
  (5 from sunrise logic), `top` (the 4 highest-priority skills, 3 items each, interleaved).
  Never return duplicates; never include pool t outside test/mini; paragraph items only in block/mixed of compound
  after at least one combine answer; return [] only if no item exists.
- requeue: insert a NEW sibling (same family, else same skill; pool p) 3–4 positions later; max 2 returns per
  block per family; return the unchanged queue when nothing suits.
- message: counts like "1 mark is missing. 1 does not belong." plus the family hint; for an `order` error ask
  "Does the comma or end mark go inside the closing quotation mark?"; for `apos-spot` "Which letters were left out,
  or who owns it?".

## 6. Shell (part C)
Routes (hash, back button on every screen, deep-linkable, unknown → home): `#home #plan #scout #g/<game>
#check/<mission> #car/<skill> #bigrun #fix #top #mini #pencil #night #sunrise #doorway #break #rules`.
Plan steps come from `D.PLAN` (52 min with a 5-minute real break) and `D.SHORT_PLAN` ("Only 25 minutes?"), deep
links `#route?plan=<stepId>`; a step's last route ticks it; finish card offers "Next: <step>". Plan resumes at the
exact item (`ctx.saveRun/loadRun`). Start-early hint ("Sleep helps memory").
- Home: hero (hidden/slim on inner screens), lead card Start/Continue tonight's plan, "Only 25 minutes?", the
  **train map** of 15 skill cars (state by shape + icon + word; tap → `#car/<skill>`), Big Run card (best/last),
  Sunrise Run (labelled "Tomorrow morning", never date-locked) + 2-minute Doorway, games grid, Rule book.
- `#break`: 5-minute countdown from a saved timestamp (survives backgrounding), shows come-back time; "I'm back"
  early needs a second tap.
- `#bigrun`: alternate forms A/B per attempt; runner in test mode; results by section; every miss with the circled
  fix and one reason; **Fix My Misses** (`#fix`, never raises the score). Call
  `StudyQuest.record("sentence-express", firstTryPct)` exactly once per finished run.
- `#pencil`: copy 3 sentences from the screen onto paper (shown without marks), fix them by hand (underline titles),
  then reveal the answers and tap what he got right.
- `#night`: night mode (max 6), ends calmly: "Yard closed. Sleep helps your memory. Lights out." No next button.
- `#sunrise`: sunrise theme; ends with a pocket card: the nine words (when, whenever, while / before, after, until /
  as, once, since), "Can both sides stand alone?", his top 3 traps as questions, "Underline long titles on paper;
  commas and periods go inside closing quotes." `#doorway`: 5 items.
- `#rules`: a short rule book (one card per skill, textbook-consistent, with a tiny original example); never shown
  inside a question unless he taps "Peek".
- Provides to runner and games `ctx = {D, M, ENG, reduced, progress(), record(ev), award(points,label),
  saveRun(obj|null), loadRun(), rung(skill), done(summary), exit()}`. `done` ({title, correct, total, points, note})
  shows a finish card; "car departs" animation ≤1.5s.
- Storage `studyquest:sentence-express:v1` = `{v:1, progress, plan:{}, short:{}, breakStart, run, tests:[], points,
  missed:[], formNext:"A"}` via `QK.store`; normalise on every load; never touch other keys.
- `art.js` → `window.SX_ART` (+ module.exports): `hero()`, `car(state, label)`, `icon(name)` (game and card icons),
  original flat SVG; decorative ones `aria-hidden`; unknown name → placeholder; never throws.

## 7. Games (part D)
`window.SX_GAMES.<name>(mount, ctx, opts) → {destroy()}`; render only inside mount; use `SX_RUN.start` for item
playlists and add each game's own teaching and flavour. Each game: a very short intro with one worked example
(≤30 seconds), then retrieval; ends with `ctx.done`. Block length: up to 4 items per weak skill, 2 for scout-clean
skills; stop a skill early once `ENG.skillState` is tonight/in.
- `hitches` (sc-terms, sc-find): the nine-word tiles (first-letter slots), definition drop-downs, then a few finds.
- `coupler` (sc-find, sc-clauses, sc-build): tap the hitch, paint engine/trailer, finish the train, "swap the trailer
  to the front" (bonus comma), optional paper sentence with a 3-point self-check.
- `casefiles` (series, series-job, compound, address-yesno): short blocked "case files", then mixed; every third mixed
  item first asks which case it is (drop-down includes "No comma needed"). State the tie-break: action verb + what? =
  direct objects.
- `splice` (compound): combine pairs, then the paragraph rewrite.
- `conductor` (quotes): the ladder Watch → Help → Solo; tag last, tag first, ?/! and split patterns.
- `shelf` (titles): sort into Underline shelf (book, magazine, newspaper, movie, play, TV series) vs Quotation
  envelope (article, story, poem, song, chapter, report), then mark titles inside sentences.
- `signal` (end-types): end mark + sentence type; look-alike pairs (What…? vs What a…!).
- `patch` (apostrophe): contractions and possessives with plain-plural traps.
- `headlights` (capitals): tap every needed capital; trap words stay lowercase.
- `typecase` (abbrev, letters): build abbreviations from tiles, place letter parts, fix greeting, closing, address.
Departure checks (`#check/<mission>`) are the shell's job (runner mode "check").

## 8. Quality bar
11-year-old reader: short sentences, never punitive ("Not quite — look again"), no guilt. Targets ≥48px (editor
slots ≥44×52). Works at 320×640, 390×844, 820×1180, 1180×820, 1280×800 with no horizontal scroll. Keyboard and
visible focus; script-focused headings show no box (`[tabindex="-1"]:focus{outline:none}`); `.sx a.qk-btn-primary`
stays white; `[hidden]` respected. `prefers-reduced-motion` honoured; meaning never by colour alone; aria-live
feedback. Tolerate missing/corrupt storage. No console errors. Offline after first load (lead precaches).
Verify in a real browser before committing (Playwright Chromium on this worker; temporary harness/scripts outside
the repo or deleted before commit — commit only your own files).
