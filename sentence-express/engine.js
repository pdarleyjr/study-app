/* Sentence Express — adaptive learning engine (contract section 5).
   Pure and immutable: no DOM, no storage, no clock. All randomness comes from a seeded rng.
   Loads in Node with require() and in the browser as window.SX_ENGINE.
   Every function that needs the curriculum takes an optional options object with `data`
   (same functions as SX_DATA); the default is SX_DATA. */
(function (root) {
  "use strict";

  var HOUR = 3600 * 1000;
  var LOCK_IN_MS = 6 * HOUR;
  var LOG_MAX = 120, RECENT_MAX = 40, QUAL_MAX = 8, SCORE_MAX = 6;
  var LOCK_MODES = ["practice", "check", "test", "night"];
  var LABELS = { "new": "New", practicing: "Practicing", tonight: "Locked Tonight", "in": "Locked In" };

  /* ---------- small helpers ---------- */
  function defaultData() {
    if (typeof module !== "undefined" && module.exports && typeof require === "function") { return require("./data.js"); }
    return root.SX_DATA || null;
  }
  function dataOf(opts) { return (opts && opts.data) || defaultData(); }
  function hashSeed(s) {
    var h = 2166136261, i;
    s = String(s);
    for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function createRng(seed) {
    var a = (typeof seed === "number" && isFinite(seed) ? Math.floor(seed) : hashSeed(seed == null ? 1 : seed)) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(list, rng) {
    var a = list.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(rng() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function isObj(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function num(x, d) { return typeof x === "number" && isFinite(x) ? x : d; }
  function str(x) { return typeof x === "string" && x ? x : ""; }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function secKey(sec) { return sec === "8.8" ? "8.6" : sec; }
  function has(map, key) { return Object.prototype.hasOwnProperty.call(map, key); }

  /* order a list so neighbours share no key when avoidable (take from the biggest remaining group) */
  function arrange(list, keyOf) {
    var rest = list.slice(), out = [], last = null, counts = {};
    rest.forEach(function (x) { var k = keyOf(x); counts[k] = (counts[k] || 0) + 1; });
    while (rest.length) {
      var best = -1, bestCount = -1, i, k;
      for (i = 0; i < rest.length; i++) {
        k = keyOf(rest[i]);
        if (k !== last && counts[k] > bestCount) { best = i; bestCount = counts[k]; }
      }
      if (best < 0) { best = 0; }
      k = keyOf(rest[best]);
      counts[k]--; last = k;
      out.push(rest.splice(best, 1)[0]);
    }
    return out;
  }

  /* ---------- progress ---------- */
  function newProgress() { return { v: 1, seq: 0, items: {}, skills: {}, fam: {}, log: [], recent: [] }; }

  function scoreOf(ev) {
    if (ev.firstCorrect === true && !ev.hintUsed) { return 1; }
    if (ev.hintUsed === true && ev.firstCorrect === true) { return 0.5; }
    if (ev.correctedAfter === true) { return 0.5; }
    return 0;
  }
  function validScore(s) { return s === 0 || s === 0.5 || s === 1; }

  function cleanSkill(s) {
    s = isObj(s) ? s : {};
    var out = {
      tries: Math.max(0, Math.floor(num(s.tries, 0))), practised: Math.max(0, Math.floor(num(s.practised, 0))),
      clean: Math.max(0, Math.floor(num(s.clean, 0))), helped: Math.max(0, Math.floor(num(s.helped, 0))),
      missed: Math.max(0, Math.floor(num(s.missed, 0))),
      locked: s.locked === true, lockedAt: Math.max(0, num(s.lockedAt, 0)), lockedIn: s.lockedIn === true,
      scout: validScore(s.scout) ? s.scout : null,
      recent: arr(s.recent).filter(validScore).slice(-SCORE_MAX),
      last: arr(s.last).filter(function (e) { return isObj(e) && validScore(e.s); }).slice(-2).map(function (e) {
        return { s: e.s, rung: str(e.rung) || "solo", mode: str(e.mode) };
      }),
      qual: arr(s.qual).filter(function (e) { return isObj(e) && str(e.q); }).slice(-QUAL_MAX).map(function (e) {
        return { q: String(e.q), side: str(e.side) || null, n: Math.max(0, Math.floor(num(e.n, 0))) };
      })
    };
    if (out.lockedIn) { out.locked = true; }
    if (!out.locked) { out.lockedIn = false; }
    return out;
  }

  /* Anything -> a valid progress object (never the same reference, never mutates the input). */
  function normalize(saved) {
    var out = newProgress();
    if (!isObj(saved) || saved.v !== 1) { return out; }
    out.seq = Math.max(0, Math.floor(num(saved.seq, 0)));
    if (isObj(saved.items)) {
      Object.keys(saved.items).forEach(function (id) {
        var it = saved.items[id];
        if (!isObj(it)) { return; }
        out.items[id] = {
          seen: Math.max(0, Math.floor(num(it.seen, 0))), clean: Math.max(0, Math.floor(num(it.clean, 0))),
          helped: Math.max(0, Math.floor(num(it.helped, 0))), missed: Math.max(0, Math.floor(num(it.missed, 0))),
          last: validScore(it.last) ? it.last : null, at: Math.max(0, num(it.at, 0))
        };
      });
    }
    if (isObj(saved.skills)) {
      Object.keys(saved.skills).forEach(function (id) { if (isObj(saved.skills[id])) { out.skills[id] = cleanSkill(saved.skills[id]); } });
    }
    if (isObj(saved.fam)) {
      Object.keys(saved.fam).forEach(function (id) { var w = num(saved.fam[id], 0); if (w > 0) { out.fam[id] = Math.min(w, 20); } });
    }
    out.log = arr(saved.log).filter(function (e) { return isObj(e) && str(e.q) && validScore(e.s); }).slice(-LOG_MAX).map(function (e) {
      return {
        n: Math.max(0, Math.floor(num(e.n, 0))), q: String(e.q), skill: str(e.skill), fam: str(e.fam), sec: str(e.sec),
        mode: str(e.mode), rung: str(e.rung) || "solo", s: e.s, at: Math.max(0, num(e.at, 0))
      };
    });
    out.recent = arr(saved.recent).filter(function (e) { return isObj(e) && str(e.q); }).slice(-RECENT_MAX).map(function (e) {
      return { n: Math.max(0, Math.floor(num(e.n, 0))), q: String(e.q) };
    });
    var maxN = 0;
    out.log.forEach(function (e) { if (e.n > maxN) { maxN = e.n; } });
    out.recent.forEach(function (e) { if (e.n > maxN) { maxN = e.n; } });
    if (out.seq < maxN) { out.seq = maxN; }
    return out;
  }

  function sideOf(D, family) {
    var f = D && typeof D.families === "function" ? D.families() : null;
    var row = f && f[family];
    return row && row.side ? row.side : null;
  }
  function skillRow(D, id) { return D && typeof D.skill === "function" ? D.skill(id) : null; }

  /* two qualifying answers: different items, 3+ other answered items between, need+leave when required */
  function spaced(p, a, b, needsLeave) {
    if (a.q === b.q || a.n === b.n) { return false; }
    var lo = Math.min(a.n, b.n), hi = Math.max(a.n, b.n), between = hi - lo - 1;
    p.recent.forEach(function (r) { if (r.n > lo && r.n < hi && (r.q === a.q || r.q === b.q)) { between -= 1; } });
    if (between < 3) { return false; }
    if (needsLeave && !((a.side === "need" && b.side === "leave") || (a.side === "leave" && b.side === "need"))) { return false; }
    return true;
  }

  function recordAnswer(progress, ev, opts) {
    var p = normalize(progress), D = dataOf(opts);
    if (!isObj(ev) || !str(ev.qid)) { return p; }
    var s = scoreOf(ev), at = Math.max(0, num(ev.at, 0)), rung = str(ev.rung) || "solo", mode = str(ev.mode);
    var skill = str(ev.skill), family = str(ev.family);
    var side = family ? sideOf(D, family) : null;
    p.seq += 1;
    var n = p.seq;

    var it = p.items[ev.qid] || { seen: 0, clean: 0, helped: 0, missed: 0, last: null, at: 0 };
    it.seen += 1; it.last = s; it.at = at;
    if (s === 1) { it.clean += 1; } else if (s === 0.5) { it.helped += 1; } else { it.missed += 1; }
    p.items[ev.qid] = it;

    if (family) {
      var w = p.fam[family] || 0;
      w = s === 0 ? w + 1 : s === 0.5 ? w + 0.5 : Math.max(0, w - 1);
      if (w > 0) { p.fam[family] = Math.min(w, 20); } else { delete p.fam[family]; }
    }

    p.log.push({ n: n, q: ev.qid, skill: skill, fam: family, sec: str(ev.sec), mode: mode, rung: rung, s: s, at: at });
    if (p.log.length > LOG_MAX) { p.log = p.log.slice(-LOG_MAX); }
    p.recent.push({ n: n, q: ev.qid });
    if (p.recent.length > RECENT_MAX) { p.recent = p.recent.slice(-RECENT_MAX); }

    if (skill) {
      var sk = p.skills[skill] || cleanSkill({});
      var row = skillRow(D, skill), needsLeave = !!(row && row.needsLeave);
      var scout = mode === "scout";
      sk.tries += 1;
      if (!scout) { sk.practised += 1; }
      if (s === 1) { sk.clean += 1; } else if (s === 0.5) { sk.helped += 1; } else { sk.missed += 1; }
      if (scout) { sk.scout = s; } else {
        sk.last.push({ s: s, rung: rung, mode: mode });
        if (sk.last.length > 2) { sk.last = sk.last.slice(-2); }
      }
      sk.recent.push(s);
      if (sk.recent.length > SCORE_MAX) { sk.recent = sk.recent.slice(-SCORE_MAX); }

      var earns = s === 1 && !scout && rung !== "watch" && rung !== "help";
      if (s === 0) {
        sk.qual = []; sk.locked = false; sk.lockedAt = 0; sk.lockedIn = false;
      } else if (earns) {
        var wasLocked = sk.locked;
        if (LOCK_MODES.indexOf(mode) >= 0) {
          var entry = { q: ev.qid, side: side, n: n };
          if (!sk.locked) {
            var ok = sk.qual.some(function (a) { return spaced(p, a, entry, needsLeave); });
            sk.qual.push(entry);
            if (sk.qual.length > QUAL_MAX) { sk.qual = sk.qual.slice(-QUAL_MAX); }
            if (ok) { sk.locked = true; sk.lockedAt = at; }
          }
        }
        if (wasLocked && !sk.lockedIn) {
          if (mode === "sunrise" || (sk.lockedAt > 0 && at > 0 && at - sk.lockedAt >= LOCK_IN_MS)) { sk.lockedIn = true; }
        }
      }
      p.skills[skill] = sk;
    }
    return p;
  }

  function skillState(progress, skill, now, opts) {
    var p = normalize(progress);
    var sk = p.skills[skill] ? cleanSkill(p.skills[skill]) : cleanSkill({});
    var state = sk.lockedIn ? "in" : sk.locked ? "tonight" : sk.practised > 0 ? "practicing" : "new";
    var out = { state: state, label: LABELS[state], clean: sk.clean, tries: sk.tries };
    if (sk.locked) {
      out.lockedAt = sk.lockedAt;
      out.readyAt = sk.lockedAt + LOCK_IN_MS;
      out.ready = !sk.lockedIn && num(now, 0) > 0 && sk.lockedAt > 0 && num(now, 0) - sk.lockedAt >= LOCK_IN_MS;
    }
    return out;
  }

  /* ---------- priority ---------- */
  function weakness(sk) {
    if (sk.lockedIn) { return 0.3; }
    if (sk.locked) { return 0.7; }
    if (sk.practised === 0) { return sk.scout === 1 ? 2.5 : 4; }
    var recent = sk.recent.slice(-3);
    if (recent.indexOf(0) >= 0) { return 3; }
    return 2;
  }

  function ranked(progress, opts) {
    var p = normalize(progress), D = dataOf(opts), list = arr(D && D.SKILLS);
    return list.map(function (row, i) {
      var sk = p.skills[row.id] ? cleanSkill(p.skills[row.id]) : cleanSkill({});
      return { id: row.id, pri: num(row.weight, 1) * weakness(sk), i: i };
    }).sort(function (a, b) { return b.pri - a.pri || a.i - b.i; }).map(function (x) { return x.id; });
  }

  function startRung(progress, skill) {
    var p = normalize(progress), sk = p.skills[skill] ? cleanSkill(p.skills[skill]) : cleanSkill({});
    var l = sk.last;
    if (l.length === 2 && l.every(function (e) { return e.s === 0 && e.rung === "solo"; })) { return "help"; }
    if (l.length) {
      var e = l[l.length - 1];
      if (e.rung === "watch") { return "help"; }
      if (e.rung === "help") { return e.s > 0 ? "solo" : "help"; }
      return "solo";
    }
    if (sk.scout === 0) { return "watch"; }
    if (sk.scout === 1) { return "solo"; }
    return "help";
  }

  /* ---------- item selection ---------- */
  function ctxOf(progress, opts, kind) {
    var p = normalize(progress), D = dataOf(opts);
    var rng = createRng((opts && opts.seed != null ? opts.seed : 1));
    var all = D && typeof D.items === "function" ? arr(D.items()) : [];
    var rand = {};
    all.forEach(function (it) { rand[it.id] = rng(); });
    return {
      p: p, D: D, rng: rng, all: all, rand: rand, kind: kind,
      seen: function (id) { return p.items[id] ? p.items[id].seen : 0; },
      side: function (it) { return sideOf(D, it.family); },
      skills: arr(D && D.SKILLS).map(function (s) { return s.id; })
    };
  }

  function hasCombineAnswer(c) {
    return Object.keys(c.p.items).some(function (id) {
      var it = c.D.byId(id);
      return it && it.type === "combine" && c.p.items[id].seen > 0;
    });
  }

  /* candidates of one skill in a pool, best first; needsLeave skills lead with a need and a leave item */
  function ordered(c, skill, pool, o) {
    o = o || {};
    var keyFn = o.keyFn || function (it) { return c.seen(it.id); };
    var list = c.all.filter(function (it) {
      return it.skill === skill && it.pool === pool && (it.type !== "paragraph" || o.allowPara);
    }).map(function (it) { return { it: it, k: keyFn(it), r: c.rand[it.id] }; })
      .sort(function (a, b) { return a.k - b.k || a.r - b.r; }).map(function (x) { return x.it; });
    var row = skillRow(c.D, skill);
    if (row && row.needsLeave && list.length > 2) {
      var need = list.filter(function (it) { return c.side(it) === "need"; })[0];
      var leave = list.filter(function (it) { return c.side(it) === "leave"; })[0];
      if (need && leave) {
        var head = list.indexOf(need) < list.indexOf(leave) ? [need, leave] : [leave, need];
        list = head.concat(list.filter(function (it) { return it !== need && it !== leave; }));
      }
    }
    return list;
  }

  function missionSkills(c, skills) {
    var out = [];
    arr(c.D && c.D.SKILLS).forEach(function (row) {
      if (skills.indexOf(row.id) >= 0) { return; }
      var mine = skills.some(function (id) { var r = skillRow(c.D, id); return r && r.mission === row.mission; });
      if (mine) { out.push(row.id); }
    });
    return out;
  }

  function roundRobin(queues, n, used, out) {
    var progress = true;
    while (out.length < n && progress) {
      progress = false;
      for (var i = 0; i < queues.length && out.length < n; i++) {
        while (queues[i].length) {
          var it = queues[i].shift();
          if (!used[it.id]) { used[it.id] = true; out.push(it.id); progress = true; break; }
        }
      }
    }
    return out;
  }

  /* n items from the skills (round-robin, best first); short pools fill from the same mission, then stop */
  function allocate(c, skills, n, used, o) {
    var out = [];
    roundRobin(skills.map(function (sk) { return ordered(c, sk, "p", o); }), n, used, out);
    if (out.length < n) {
      var more = missionSkills(c, skills);
      var rk = ranked(c.p, { data: c.D });
      more.sort(function (a, b) { return rk.indexOf(a) - rk.indexOf(b); });
      roundRobin(more.map(function (sk) { return ordered(c, sk, "p", o); }), n, used, out);
    }
    return out;
  }

  function skillOfId(c, id) { var it = c.D.byId(id); return it ? it.skill : ""; }
  function validSkills(c, list) {
    var out = [];
    arr(list).forEach(function (s) { if (c.skills.indexOf(s) >= 0 && out.indexOf(s) < 0) { out.push(s); } });
    return out;
  }
  function famWeak(c) { return function (it) { return c.seen(it.id) - 1.5 * (c.p.fam[it.family] || 0); }; }

  function examOrder(c, ids) {
    var order = arr(c.D && c.D.EXAM && c.D.EXAM.sectionOrder);
    var decorated = ids.map(function (id, i) {
      var it = c.D.byId(id), at = order.indexOf(secKey(it.sec));
      return { id: id, at: at < 0 ? order.length : at, i: i };
    });
    decorated.sort(function (a, b) { return a.at - b.at || a.i - b.i; });
    return decorated.map(function (x) { return x.id; });
  }

  function validForm(c, f) {
    var forms = arr(c.D && c.D.EXAM && c.D.EXAM.forms);
    return forms.indexOf(f) >= 0 ? f : null;
  }

  function freshSibling(c, it, used, exclude) {
    exclude = exclude || {};
    function pick(match) {
      return c.all.filter(function (x) {
        return x.pool === "p" && x.type !== "paragraph" && x.id !== it.id && !used[x.id] && !exclude[x.id] && match(x);
      }).map(function (x) { return { it: x, k: c.seen(x.id), r: c.rand[x.id] }; })
        .sort(function (a, b) { return a.k - b.k || a.r - b.r; }).map(function (x) { return x.it; })[0] || null;
    }
    return pick(function (x) { return x.family === it.family; }) || pick(function (x) { return x.skill === it.skill; });
  }

  function lastScores(c, wantScore) {
    var seen = {}, out = [], i, e;
    for (i = c.p.log.length - 1; i >= 0; i--) {
      e = c.p.log[i];
      if (seen[e.q]) { continue; }
      seen[e.q] = true;
      if (e.s === wantScore) { out.push(e.q); }
    }
    return out;
  }

  function sunriseList(c, o, n) {
    var used = {}, out = [], missedCap = Math.ceil(n / 3);
    arr(o.missed).forEach(function (id) {
      var it = c.D.byId(id);
      if (!it || used[id] || out.length >= missedCap || it.pool === "t" || it.type === "paragraph") { return; }
      used[id] = true; out.push(id);
    });
    ranked(c.p, { data: c.D }).forEach(function (sk) {
      if (out.length >= n) { return; }
      if (skillState(c.p, sk, 0, { data: c.D }).state === "in") { return; }
      var pick = ordered(c, sk, "m").filter(function (it) { return !used[it.id]; })[0];
      if (pick) { used[pick.id] = true; out.push(pick.id); }
    });
    if (!out.length) {
      /* no morning items at all: fall back to practice items, one per skill by priority */
      ranked(c.p, { data: c.D }).forEach(function (sk) {
        if (out.length >= n) { return; }
        var pick = ordered(c, sk, "p").filter(function (it) { return !used[it.id]; })[0];
        if (pick) { used[pick.id] = true; out.push(pick.id); }
      });
    }
    return out.slice(0, n);
  }

  function build(kind, progress, opts) {
    opts = opts || {};
    var c = ctxOf(progress, opts, kind), D = c.D, used = {}, out = [], list;
    if (!D) { return []; }
    var skills = validSkills(c, opts.skills);
    var rk = ranked(c.p, { data: D });
    var n = typeof opts.n === "number" && opts.n > 0 ? Math.floor(opts.n) : 0;
    var needPara = (kind === "block" || kind === "mixed") && skills.indexOf("compound") >= 0;
    var allowPara = needPara && hasCombineAnswer(c);
    var o = { allowPara: allowPara };

    if (kind === "scout") {
      arr(D.SCOUT_SKILLS).forEach(function (sk) {
        var pool = ordered(c, sk, "p");
        var pick = pool.filter(function (it) { return it.scout === true; })[0] || pool[0];
        if (pick && !used[pick.id]) { used[pick.id] = true; out.push(pick.id); }
      });
      return out;
    }
    if (kind === "block") {
      if (!skills.length) { skills = [rk[0]]; }
      var per = n || 4;
      skills.forEach(function (sk) { out = out.concat(allocate(c, [sk], per, used, o)); });
      return out;
    }
    if (kind === "mixed") {
      if (!skills.length) { skills = rk.slice(0, 4); }
      skills.sort(function (a, b) { return rk.indexOf(a) - rk.indexOf(b); });
      list = allocate(c, skills, n || 8, used, o);
      return arrange(shuffled(list, c.rng), function (id) { return skillOfId(c, id); });
    }
    if (kind === "check") {
      if (!skills.length && opts.mission && D.mission(opts.mission)) { skills = validSkills(c, D.mission(opts.mission).skills); }
      if (!skills.length) { skills = rk.slice(0, 4); }
      skills.sort(function (a, b) { return rk.indexOf(a) - rk.indexOf(b); });
      list = allocate(c, skills, Math.max(clamp(n || 5, 4, 6), Math.min(skills.length, 6)), used, {});
      return arrange(shuffled(list, c.rng), function (id) { return skillOfId(c, id); });
    }
    if (kind === "car") {
      var one = skills[0] || rk[0];
      return allocate(c, [one], n || 5, used, { keyFn: famWeak(c) });
    }
    if (kind === "test") {
      var form = validForm(c, opts.form) || "A";
      c.all.forEach(function (it) { if (it.pool === "t" && it.form === form && !used[it.id]) { used[it.id] = true; out.push(it.id); } });
      return examOrder(c, out);
    }
    if (kind === "mini") {
      var f = validForm(c, opts.form);
      var queues = rk.map(function (sk) {
        return c.all.filter(function (it) { return it.skill === sk && it.pool === "t" && (!f || it.form === f); })
          .map(function (it) { return { it: it, k: c.seen(it.id), r: c.rand[it.id] }; })
          .sort(function (a, b) { return a.k - b.k || a.r - b.r; }).map(function (x) { return x.it; });
      });
      roundRobin(queues, n || 8, used, out);
      return examOrder(c, out);
    }
    if (kind === "fix") {
      var missed = [], seenM = {};
      arr(opts.missed).forEach(function (id) { if (c.D.byId(id) && !seenM[id]) { seenM[id] = true; missed.push(id); } });
      var originals = [];
      missed.forEach(function (id) {
        var it = D.byId(id), sib = freshSibling(c, it, used, seenM);
        if (sib) { used[sib.id] = true; out.push(sib.id); }
        if (it.pool === "p" && it.type !== "paragraph") { originals.push(id); }
      });
      originals.forEach(function (id) { if (!used[id]) { used[id] = true; out.push(id); } });
      return n ? out.slice(0, n) : out;
    }
    if (kind === "night") {
      var cap = Math.min(n || 6, 6);
      var add = function (id) { if (id && !used[id] && out.length < cap) { used[id] = true; out.push(id); } };
      var covered = {};
      lastScores(c, 0).concat(lastScores(c, 0.5)).forEach(function (id) {
        var it = D.byId(id), sib = it ? freshSibling(c, it, used, null) : null;
        if (sib && out.length < cap) { covered[sib.skill] = true; add(sib.id); }
      });
      var open = rk.filter(function (sk) { var st = skillState(c.p, sk, 0, { data: D }).state; return st !== "tonight" && st !== "in"; });
      var pass = function (skillsList) {
        skillsList.forEach(function (sk) {
          var pick = ordered(c, sk, "p").filter(function (it) { return !used[it.id]; })[0];
          if (pick) { covered[sk] = true; add(pick.id); }
        });
      };
      pass(open.filter(function (sk) { return !covered[sk]; }));
      pass(open);
      if (!out.length) { pass(rk); }
      return out;
    }
    if (kind === "sunrise") { return sunriseList(c, opts, Math.min(n || 15, 15)); }
    if (kind === "doorway") { return sunriseList(c, opts, 5); }
    if (kind === "top") {
      var lists = [];
      var top = rk.filter(function (sk) { return ordered(c, sk, "p").length > 0; }).slice(0, 4);
      top.forEach(function (sk) { lists.push(allocate(c, [sk], 3, used, {})); });
      var i, j, rr = [];
      for (i = 0; i < 3; i++) { for (j = 0; j < lists.length; j++) { if (lists[j][i]) { rr.push(lists[j][i]); } } }
      return arrange(rr, function (id) { return skillOfId(c, id); });
    }
    return [];
  }

  /* ---------- requeue ---------- */
  function requeue(queue, pos, itemId, progress, seed, opts) {
    var q = arr(queue);
    var c = ctxOf(progress, { data: opts && opts.data, seed: seed }, "requeue");
    var it = c.D && c.D.byId ? c.D.byId(itemId) : null;
    if (!it || typeof pos !== "number" || pos < 0) { return queue; }
    var returns = (opts && isObj(opts.returns) ? opts.returns : null) || (queue && isObj(queue.returns) ? queue.returns : {});
    var done = num(returns[it.family], 0);
    if (done >= 2) { return queue; }
    var inQueue = {};
    q.forEach(function (id) {
      inQueue[id] = true;
      var queued = c.D.byId(id);
      if (queued && queued.type === "paragraph") {
        queued.parts.forEach(function (part) { if (part.id) { inQueue[part.id] = true; } });
      }
    });
    var pending = q.slice(pos + 1).filter(function (id) { var x = c.D.byId(id); return x && x.family === it.family; }).length;
    if (pending >= 2) { return queue; }
    var sib = freshSibling(c, it, inQueue, opts && opts.exclude);
    if (!sib) { return queue; }
    var at = pos + 3 + (c.rng() < 0.5 ? 0 : 1);
    var next = q.slice();
    if (at >= next.length) { next.push(sib.id); } else { next.splice(at, 0, sib.id); }
    var r = {};
    Object.keys(returns).forEach(function (k) { r[k] = returns[k]; });
    r[it.family] = done + 1;
    next.returns = r;
    return next;
  }

  /* ---------- feedback ---------- */
  function plural(n, one, many) { return n === 1 ? one : many; }
  function message(item, grade, opts) {
    var D = dataOf(opts), g = isObj(grade) ? grade : {};
    var fams = D && typeof D.families === "function" ? D.families() : {};
    var fam = item && fams[item.family];
    var missing = Math.max(0, Math.floor(num(g.missing, 0))), extra = Math.max(0, Math.floor(num(g.extra, 0)));
    var order = Math.max(0, Math.floor(num(g.order, 0)));
    var parts = [];
    if (missing) { parts.push(missing + " " + plural(missing, "mark is missing.", "marks are missing.")); }
    if (extra) { parts.push(extra + " " + plural(extra, "does not belong.", "do not belong.")); }
    if (order) { parts.push(order + " " + plural(order, "mark is in the wrong order.", "marks are in the wrong order.")); }
    var types = arr(g.errors).map(function (e) { return e && e.type; });
    var question = fam && fam.hint ? fam.hint : "";
    if (types.indexOf("order") >= 0 || order) { question = "Does the comma or end mark go inside the closing quotation mark?"; }
    else if (types.indexOf("apos-spot") >= 0) { question = "Which letters were left out, or who owns it?"; }
    return { title: "Not quite — look again.", counts: parts.join(" "), question: question };
  }

  /* ---------- scoring ---------- */
  function scoreRun(answers) {
    var list = arr(answers).filter(isObj), res = { total: list.length, clean: 0, pct: 0, bySection: {}, missed: [] }, seen = {};
    list.forEach(function (a) {
      var good = a.firstCorrect === true && !a.hintUsed, key = secKey(str(a.sec)) || "?";
      var row = res.bySection[key] || (res.bySection[key] = { clean: 0, total: 0 });
      row.total += 1;
      if (good) { res.clean += 1; row.clean += 1; }
      if (a.firstCorrect !== true && str(a.qid) && !seen[a.qid]) { seen[a.qid] = true; res.missed.push(a.qid); }
    });
    res.pct = res.total ? Math.round(res.clean / res.total * 100) : 0;
    return res;
  }

  var API = {
    createRng: createRng, newProgress: newProgress, normalize: normalize, recordAnswer: recordAnswer, skillState: skillState,
    ranked: ranked, startRung: startRung, build: build, requeue: requeue, message: message, scoreRun: scoreRun,
    shuffled: shuffled
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = API; }
  if (typeof window !== "undefined") { window.SX_ENGINE = API; }
})(typeof window !== "undefined" ? window : this);
