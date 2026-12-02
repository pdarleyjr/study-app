/* Sentence Express — original flat SVG art for the night rail yard. No images, no network.
   SX_ART.hero(opts)        the yard scene (opts.sunrise for the morning version)
   SX_ART.car(state, label) one train car: shape + icon per state (new, practicing, tonight, in)
   SX_ART.icon(name)        small square icons for games, cards and routes (unknown name -> placeholder)
   All functions return an SVG string, never throw. Decorative art is aria-hidden; pass label for role="img". */
(function (root) {
  "use strict";
  var NAVY = "#14203f", NAVY2 = "#26437f", NAVY3 = "#0c1836", AMBER = "#f5a524", AMBER2 = "#ffd27a", AMBER3 = "#8a4b06",
    CREAM = "#fff7e6", STEEL = "#7b8bb0", PALE = "#eef2fb", GREEN = "#1f8f63", RED = "#d6453d";
  var uid = 0;

  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"); }
  function wrap(vb, inner, o, cls, defLabel) {
    o = o || {};
    var label = o.label || null;
    var a = label ? 'role="img" aria-label="' + esc(label) + '"' : 'aria-hidden="true" focusable="false"';
    if (!label && defLabel && o.decorative === false) { a = 'role="img" aria-label="' + esc(defLabel) + '"'; }
    return '<svg class="' + cls + (o.class ? " " + esc(o.class) : "") + '" xmlns="http://www.w3.org/2000/svg" viewBox="' + vb + '" ' + a + ">" + inner + "</svg>";
  }
  function star(cx, cy, R, r, n) {
    var pts = [], k, ang, rad;
    for (k = 0; k < n * 2; k++) {
      ang = Math.PI / n * k - Math.PI / 2; rad = k % 2 ? r : R;
      pts.push((cx + Math.cos(ang) * rad).toFixed(1) + "," + (cy + Math.sin(ang) * rad).toFixed(1));
    }
    return pts.join(" ");
  }
  function wheels(xs, y, r, fill) {
    return xs.map(function (x) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (fill || NAVY3) + '" stroke="' + STEEL + '" stroke-width="2.5"/><circle cx="' + x + '" cy="' + y + '" r="2" fill="' + STEEL + '"/>'; }).join("");
  }

  /* ---------- hero: the rail yard ---------- */
  function hero(o) {
    o = o || {};
    var id = "sxh" + (++uid), sun = !!o.sunrise, s = "", i;
    var sky1 = sun ? "#7c2d12" : "#0a1430", sky2 = sun ? "#f97316" : "#27447f", sky3 = sun ? "#fde68a" : "#3a5ca3";
    var win = sun ? CREAM : AMBER2;
    s += '<defs><linearGradient id="' + id + 'k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sky1 + '"/><stop offset=".7" stop-color="' + sky2 + '"/><stop offset="1" stop-color="' + sky3 + '"/></linearGradient>' +
      '<radialGradient id="' + id + 'g"><stop offset="0" stop-color="#fff6c8" stop-opacity=".95"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient></defs>';
    s += '<rect width="360" height="190" fill="url(#' + id + 'k)"/>';
    if (sun) {
      s += '<circle cx="268" cy="150" r="62" fill="url(#' + id + 'g)"/><circle cx="268" cy="150" r="30" fill="#fff3bf"/>';
      for (i = 0; i < 7; i++) { var a = (-170 + i * 26) * Math.PI / 180; s += '<path d="M268 150 L' + (268 + Math.cos(a) * 190).toFixed(0) + " " + (150 + Math.sin(a) * 190).toFixed(0) + " L" + (268 + Math.cos(a + .08) * 190).toFixed(0) + " " + (150 + Math.sin(a + .08) * 190).toFixed(0) + 'Z" fill="#fff3bf" opacity=".12"/>'; }
    } else {
      [[24, 20, 1.6], [60, 44, 1.2], [96, 16, 1.8], [140, 36, 1.2], [180, 14, 1.6], [214, 40, 1.2], [246, 22, 1.8], [330, 70, 1.4], [20, 80, 1.2], [118, 70, 1.2]].forEach(function (p) {
        s += '<polygon points="' + star(p[0], p[1], p[2] * 2.2, p[2] * .9, 4) + '" fill="#fff3c4" opacity=".9"/>';
      });
      s += '<circle cx="300" cy="38" r="26" fill="url(#' + id + 'g)"/><circle cx="300" cy="38" r="14" fill="#ffe9b0"/><circle cx="306" cy="33" r="12" fill="' + sky1 + '" opacity=".92"/>';
    }
    /* yard skyline: sheds and a signal mast */
    s += '<path d="M0 132 H30 V114 L50 104 L70 114 V132 H120 V120 H146 V132 H360 V190 H0Z" fill="' + (sun ? "#5b1f0e" : NAVY3) + '" opacity=".85"/>';
    s += '<rect x="316" y="84" width="5" height="52" fill="' + (sun ? "#3b1408" : NAVY3) + '"/><rect x="309" y="70" width="19" height="30" rx="5" fill="' + (sun ? "#3b1408" : NAVY3) + '" stroke="' + STEEL + '" stroke-width="1.5"/>' +
      '<circle cx="318.5" cy="79" r="4.5" fill="' + RED + '"/><circle cx="318.5" cy="91" r="4.5" fill="' + (sun ? "#5ee0a0" : "#3fd08d") + '"/>';
    /* ground and rails */
    s += '<rect y="150" width="360" height="40" fill="' + (sun ? "#3b1408" : "#09112a") + '"/>';
    for (i = 0; i < 18; i++) { s += '<rect x="' + (i * 21 - 4) + '" y="171" width="12" height="5" rx="1.5" fill="' + (sun ? "#6b3317" : "#1d2c55") + '"/>'; }
    s += '<rect y="167" width="360" height="4" fill="' + STEEL + '"/><rect y="176" width="360" height="3" fill="' + STEEL + '" opacity=".6"/>';
    /* engine */
    s += '<rect x="34" y="104" width="38" height="62" rx="5" fill="' + NAVY2 + '"/><rect x="28" y="98" width="50" height="9" rx="3" fill="' + NAVY + '"/>' +
      '<rect x="44" y="114" width="18" height="18" rx="3" fill="' + win + '"/>' +
      '<rect x="72" y="122" width="76" height="44" rx="5" fill="' + NAVY2 + '"/><path d="M72 140 H148" stroke="' + AMBER + '" stroke-width="5"/>' +
      '<rect x="104" y="102" width="16" height="22" rx="3" fill="' + NAVY + '"/><rect x="100" y="97" width="24" height="7" rx="3" fill="' + NAVY + '"/>' +
      '<path d="M148 136 L166 166 H148Z" fill="' + AMBER3 + '"/>' +
      '<circle cx="149" cy="130" r="5" fill="#fff6c8"/>';
    if (!sun) { s += '<path d="M152 130 L228 112 L228 150Z" fill="#fff6c8" opacity=".14"/>'; }
    s += wheels([52, 92, 130], 166, 10);
    /* two cars */
    [[168, 82], [256, 82]].forEach(function (c, ci) {
      var x = c[0], w = c[1];
      s += '<rect x="' + (x - 6) + '" y="150" width="8" height="4" fill="' + STEEL + '"/><rect x="' + x + '" y="112" width="' + w + '" height="54" rx="5" fill="' + (ci ? "#345a9e" : NAVY2) + '"/>' +
        '<path d="M' + x + " 158 H" + (x + w) + '" stroke="' + AMBER + '" stroke-width="4"/>';
      for (var k = 0; k < 3; k++) { s += '<rect x="' + (x + 9 + k * 24) + '" y="122" width="16" height="16" rx="3" fill="' + (ci && k === 1 ? "#2a3f73" : win) + '"/>'; }
      s += wheels([x + 16, x + w - 16], 166, 9);
    });
    return wrap("0 0 360 190", s, o, "sx-art sx-hero-svg", sun ? "A train leaving the rail yard at sunrise" : "A night rail yard with a lit train");
  }

  /* ---------- skill car: shape + icon change with the state ---------- */
  function car(state, label) {
    var st = { "new": 1, practicing: 1, tonight: 1, "in": 1 }[state] ? state : "new", s = "";
    s += '<rect x="0" y="57" width="9" height="6" rx="2" fill="' + STEEL + '"/><rect x="111" y="57" width="9" height="6" rx="2" fill="' + STEEL + '"/>';
    if (st === "new") {
      s += '<rect x="7" y="54" width="106" height="11" rx="3" fill="' + PALE + '" stroke="' + STEEL + '" stroke-width="3" stroke-dasharray="6 4"/>' +
        '<path d="M16 54 V38 M104 54 V38" stroke="' + STEEL + '" stroke-width="3" stroke-dasharray="4 4" stroke-linecap="round"/>' +
        '<circle cx="60" cy="36" r="10" fill="none" stroke="' + STEEL + '" stroke-width="3.5" stroke-dasharray="4 4"/>';
    } else if (st === "practicing") {
      s += '<path d="M10 14 H110 L100 56 H20Z" fill="#dbe6ff" stroke="#345a9e" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M16 40 H104 L100 56 H20Z" fill="' + AMBER + '"/><path d="M10 14 H110 L100 56 H20Z" fill="none" stroke="#345a9e" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<circle cx="60" cy="27" r="8.5" fill="#fff" stroke="#345a9e" stroke-width="3"/><path d="M60 18.5 A8.5 8.5 0 0 1 60 35.5Z" fill="#345a9e"/>';
    } else if (st === "tonight") {
      s += '<rect x="8" y="16" width="104" height="42" rx="7" fill="' + AMBER + '" stroke="' + AMBER3 + '" stroke-width="3.5"/>' +
        '<path d="M60 16 V58" stroke="' + AMBER3 + '" stroke-width="2" opacity=".45"/>' +
        '<rect x="49" y="33" width="22" height="17" rx="4" fill="' + NAVY + '"/><path d="M54 33 V28 a6 6 0 0 1 12 0 V33" fill="none" stroke="' + NAVY + '" stroke-width="3.5"/><circle cx="60" cy="41" r="2.4" fill="' + AMBER2 + '"/>';
    } else {
      s += '<path d="M8 58 V28 Q8 9 30 9 H90 Q112 9 112 28 V58Z" fill="' + NAVY + '" stroke="' + AMBER + '" stroke-width="3.5"/>' +
        '<rect x="8" y="48" width="104" height="6" fill="' + AMBER + '"/>' +
        '<polygon points="' + star(60, 30, 14, 6, 5) + '" fill="' + AMBER2 + '" stroke="' + AMBER + '" stroke-width="1.5" stroke-linejoin="round"/>';
    }
    s += wheels([32, 88], 74, 8.5, st === "new" ? "#fff" : NAVY3);
    return wrap("0 0 120 84", s, label ? { label: label } : {}, "sx-art sx-car-svg");
  }

  /* ---------- small square icons ---------- */
  function sq(bg, glyph, o) { return wrap("0 0 48 48", '<rect width="48" height="48" rx="13" fill="' + bg + '"/>' + glyph, o, "sx-art sx-icon-svg"); }
  var W = "#fff";
  function T(x, y, size, txt, fill) { return '<text x="' + x + '" y="' + y + '" font-family="ui-rounded,Arial Rounded MT Bold,system-ui,sans-serif" font-weight="800" font-size="' + size + '" fill="' + (fill || W) + '" text-anchor="middle">' + txt + "</text>"; }
  var ICONS = {
    scout: function (o) { return sq(NAVY2, '<circle cx="21" cy="21" r="10" fill="none" stroke="#fff" stroke-width="4"/><path d="M29 29 L39 39" stroke="#fff" stroke-width="5" stroke-linecap="round"/><polygon points="' + star(21, 21, 4.5, 2, 4) + '" fill="' + AMBER2 + '"/>', o); },
    hitches: function (o) { return sq("#345a9e", '<rect x="6" y="19" width="22" height="10" rx="5" fill="none" stroke="#fff" stroke-width="4"/><rect x="20" y="19" width="22" height="10" rx="5" fill="none" stroke="' + AMBER2 + '" stroke-width="4"/>', o); },
    coupler: function (o) { return sq("#7a3fb0", '<rect x="5" y="22" width="14" height="14" rx="3" fill="#fff"/><rect x="29" y="22" width="14" height="14" rx="3" fill="' + AMBER2 + '"/><path d="M19 29 H29" stroke="#fff" stroke-width="4"/><path d="M12 22 V14 H36 V22" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>', o); },
    casefiles: function (o) { return sq("#8a4b06", '<path d="M8 14 H20 L24 19 H40 V38 H8Z" fill="' + AMBER2 + '"/><rect x="8" y="22" width="32" height="16" rx="2" fill="#fff"/>' + T(18, 36, 16, ",", NAVY) + T(30, 36, 16, ",", NAVY), o); },
    splice: function (o) { return sq("#1f8f63", '<rect x="5" y="17" width="16" height="14" rx="3" fill="#fff"/><rect x="27" y="17" width="16" height="14" rx="3" fill="' + AMBER2 + '"/><path d="M21 24 H27" stroke="#fff" stroke-width="3"/><path d="M24 8 V15 M24 33 V40" stroke="#fff" stroke-width="3" stroke-linecap="round"/>', o); },
    conductor: function (o) { return sq("#a23a6f", T(24, 40, 44, "“", W), o); },
    shelf: function (o) { return sq("#2a7aa8", '<rect x="7" y="10" width="14" height="22" rx="2" fill="#fff"/><path d="M10 31 H18" stroke="' + NAVY + '" stroke-width="2.2"/><rect x="25" y="19" width="16" height="12" rx="2" fill="' + AMBER2 + '"/><path d="M25 19 L33 26 L41 19" fill="none" stroke="' + NAVY + '" stroke-width="2"/><path d="M5 36 H43" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>', o); },
    signal: function (o) { return sq(NAVY, '<rect x="16" y="6" width="16" height="30" rx="6" fill="#26437f"/><circle cx="24" cy="14" r="4" fill="' + RED + '"/><circle cx="24" cy="22" r="4" fill="' + AMBER + '"/><circle cx="24" cy="30" r="4" fill="#3fd08d"/><rect x="22" y="36" width="4" height="8" fill="' + STEEL + '"/>', o); },
    patch: function (o) { return sq("#b4532a", '<rect x="8" y="8" width="32" height="32" rx="6" fill="' + AMBER2 + '" stroke="#fff" stroke-width="2.5" stroke-dasharray="4 3"/>' + T(24, 35, 30, "’", NAVY), o); },
    headlights: function (o) { return sq("#345a9e", '<path d="M28 15 L44 8 V40 L28 33Z" fill="' + AMBER2 + '" opacity=".6"/><circle cx="20" cy="24" r="11" fill="#fff"/><circle cx="20" cy="24" r="6.5" fill="' + AMBER + '"/>' + T(20, 28.5, 11, "A", NAVY), o); },
    typecase: function (o) { return sq("#5b4fb3", T(15, 34, 22, "A", W) + T(33, 34, 22, "b.", AMBER2), o); },
    plan: function (o) { return sq("#7a3fb0", '<rect x="11" y="8" width="26" height="33" rx="5" fill="#fff"/><path d="M16 17 L18.5 19.5 L23 14.5" fill="none" stroke="' + GREEN + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M27 17 H33 M16 26 H18 M27 26 H33 M16 34 H18 M27 34 H33" stroke="#345a9e" stroke-width="2.6" stroke-linecap="round"/>', o); },
    bigrun: function (o) { return sq("#b45309", '<rect x="6" y="20" width="22" height="14" rx="3" fill="#fff"/><rect x="28" y="26" width="14" height="8" rx="2" fill="' + AMBER2 + '"/><circle cx="14" cy="38" r="4" fill="' + NAVY + '"/><circle cx="35" cy="38" r="4" fill="' + NAVY + '"/><path d="M10 20 V8 L22 12 L10 16" fill="' + AMBER2 + '" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>', o); },
    fix: function (o) { return sq("#0f8a7a", '<path d="M32 8 A9 9 0 0 0 24 20 L8 36 L12 40 L28 24 A9 9 0 0 0 40 16 L34 21 L29 16Z" fill="#fff" stroke="#fff" stroke-width="1" stroke-linejoin="round"/>', o); },
    top: function (o) { return sq("#a23a6f", '<polygon points="' + star(24, 25, 17, 7.5, 5) + '" fill="' + AMBER2 + '" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>', o); },
    mini: function (o) { return sq("#2a7aa8", '<rect x="6" y="14" width="36" height="20" rx="4" fill="#fff"/><path d="M16 14 V34" stroke="#2a7aa8" stroke-width="2" stroke-dasharray="3 3"/>' + T(30, 30, 15, "8", NAVY), o); },
    pencil: function (o) { return sq("#c26a1a", '<path d="M10 38 L12 28 L32 8 L40 16 L20 36Z" fill="' + AMBER2 + '"/><path d="M10 38 L12 28 L20 36Z" fill="#fff"/><path d="M32 8 L40 16" stroke="' + NAVY + '" stroke-width="3"/>', o); },
    night: function (o) { return sq(NAVY, '<path d="M30 8 A16 16 0 1 0 40 32 A13 13 0 1 1 30 8Z" fill="' + AMBER2 + '"/><polygon points="' + star(34, 14, 3.4, 1.3, 4) + '" fill="#fff3c4"/>', o); },
    sunrise: function (o) { return sq("#f97316", '<path d="M6 34 H42" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><path d="M13 34 A11 11 0 0 1 35 34Z" fill="#fff3bf"/><path d="M24 9 V15 M9 20 L13 23 M39 20 L35 23" stroke="#fff3bf" stroke-width="3" stroke-linecap="round"/>', o); },
    doorway: function (o) { return sq("#c2410c", '<rect x="12" y="7" width="24" height="34" rx="3" fill="#fff3bf"/><rect x="12" y="7" width="24" height="34" rx="3" fill="none" stroke="#fff" stroke-width="2"/><circle cx="31" cy="25" r="2.2" fill="' + AMBER3 + '"/>', o); },
    "break": function (o) { return sq("#1f8f63", '<path d="M10 18 H34 V30 A8 8 0 0 1 26 38 H18 A8 8 0 0 1 10 30Z" fill="#fff"/><path d="M34 21 H38 A4 4 0 0 1 38 29 H34" fill="none" stroke="#fff" stroke-width="3"/><path d="M16 8 Q19 12 16 14 M23 8 Q26 12 23 14" fill="none" stroke="' + AMBER2 + '" stroke-width="2.4" stroke-linecap="round"/>', o); },
    rules: function (o) { return sq("#345a9e", '<path d="M8 12 C14 10 20 11 24 14 V38 C20 35 14 34 8 36Z" fill="#fff"/><path d="M40 12 C34 10 28 11 24 14 V38 C28 35 34 34 40 36Z" fill="#fff" opacity=".85"/><path d="M12 19 H19 M12 25 H19 M29 19 H36 M29 25 H36" stroke="#345a9e" stroke-width="2" stroke-linecap="round"/>', o); },
    lock: function (o) { return sq(AMBER3, '<rect x="13" y="22" width="22" height="17" rx="4" fill="' + AMBER2 + '"/><path d="M18 22 V16 a6 6 0 0 1 12 0 V22" fill="none" stroke="#fff" stroke-width="4"/>', o); },
    check: function (o) { return sq(GREEN, '<path d="M11 25 L21 34 L38 14" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>', o); },
    star: function (o) { return sq(NAVY2, '<polygon points="' + star(24, 25, 17, 7.5, 5) + '" fill="' + AMBER2 + '" stroke="' + AMBER + '" stroke-width="2" stroke-linejoin="round"/>', o); },
    engine: function (o) { return sq(NAVY2, '<rect x="6" y="18" width="12" height="16" rx="2" fill="#fff"/><rect x="18" y="22" width="22" height="12" rx="2" fill="' + AMBER2 + '"/><rect x="24" y="13" width="6" height="9" fill="#fff"/><circle cx="14" cy="37" r="4" fill="' + NAVY + '" stroke="#fff" stroke-width="1.5"/><circle cx="32" cy="37" r="4" fill="' + NAVY + '" stroke="#fff" stroke-width="1.5"/>', o); },
    trailer: function (o) { return sq("#345a9e", '<rect x="7" y="16" width="34" height="18" rx="3" fill="#fff"/><path d="M7 25 H41" stroke="#345a9e" stroke-width="2" stroke-dasharray="4 3"/><circle cx="15" cy="38" r="4" fill="' + NAVY + '" stroke="#fff" stroke-width="1.5"/><circle cx="33" cy="38" r="4" fill="' + NAVY + '" stroke="#fff" stroke-width="1.5"/>', o); },
    pocket: function (o) { return sq("#c2410c", '<rect x="9" y="12" width="30" height="26" rx="5" fill="#fff3bf"/><path d="M9 22 H39" stroke="' + AMBER3 + '" stroke-width="2"/><path d="M15 29 H33" stroke="' + AMBER3 + '" stroke-width="2.4" stroke-linecap="round"/>', o); }
  };
  function placeholder(o) {
    return sq(PALE, '<rect x="9" y="9" width="30" height="30" rx="8" fill="none" stroke="' + STEEL + '" stroke-width="3" stroke-dasharray="5 4"/><circle cx="24" cy="24" r="4" fill="' + STEEL + '"/>', o);
  }
  function icon(name, o) {
    try { var f = ICONS[name]; return f ? f(o || {}) : placeholder(o || {}); } catch (e) { return ""; }
  }
  function safe(fn) { return function () { try { return fn.apply(null, arguments); } catch (e) { return ""; } }; }

  var SX_ART = { hero: safe(hero), car: safe(car), icon: icon, names: Object.keys(ICONS) };
  if (typeof module !== "undefined" && module.exports) { module.exports = SX_ART; }
  if (root) { root.SX_ART = SX_ART; }
})(typeof window !== "undefined" ? window : null);
