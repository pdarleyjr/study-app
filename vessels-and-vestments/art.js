(function () {
  "use strict";

  const ink = "#514039";
  const cream = "#fffdf1";
  const linen = "#e4d9cf";
  const rose = "#8c1d40";
  const gold = "#e9ad52";
  const paleGold = "#ffdd8b";

  function cross(x, y, size, color) {
    return `<path d="M${x} ${y - size}v${size * 2}m${-size} ${-size}h${size * 2}" fill="none" stroke="${color}"/>`;
  }

  function shadow(x, y, rx, ry) {
    return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#5c0f28" opacity=".12" stroke="none"/>`;
  }

  const alb = `
    <path fill="${cream}" d="M37 13Q41 8 43 6Q50 12 57 6L64 13L74 17Q82 19 86 31L98 59
      L81 68L72 54L82 111Q50 120 18 111L28 54L19 68L2 59L14 31Q18 19 26 17Z"/>
    <path fill="${linen}" stroke="none" d="M28 54L32 42L30 107Q46 113 76 107L82 111Q50 120 18 111Z"/>
    <path fill="none" stroke="#b5a09b" d="M43 11Q50 16 57 11M32 31L28 54M68 31L72 54
      M39 75L36 103M60 70L64 103M5 55l16 8m58 0 16-8M21 107q29 9 58 0"/>
    <path fill="none" stroke="#a59182" d="M29 55Q50 60 71 55M51 58q8 13 2 19m0-19q-8 11-7 16"/>
  `;

  function stole(color, trim) {
    return `
      <path fill="${color}" d="M28 101L30 24Q32 15 40 10L50 6L60 10Q68 15 70 24L72 101H56L55 26
        Q54 21 50 19Q46 21 45 26L44 101Z"/>
      <path fill="none" stroke="${trim}" d="M31 95h10m18 0h10M32 98h8m20 0h8"/>
      ${cross(37, 83, 3.5, trim)}
      ${cross(63, 83, 3.5, trim)}
      <path fill="none" stroke="#aa612e" d="M30 101v4m4-4v4m4-4v4m4-4v4m16-4v4m4-4v4m4-4v4m4-4v4"/>
    `;
  }

  const chasuble = `
    <path fill="${rose}" d="M34 13Q50 40 66 13Q84 17 96 41C87 54 83 69 77 87
      Q66 107 50 111Q34 107 23 87C17 69 13 54 4 41Q16 17 34 13Z"/>
    <path fill="#bf5476" stroke="none" d="M10 40Q21 24 32 20Q24 38 24 53Q17 44 10 40Z"/>
    <path fill="#6d1736" stroke="none" d="M91 43Q82 60 73 81Q65 100 50 106Q77 72 75 38Z"/>
    <path fill="none" stroke="${paleGold}" d="M8 41Q19 58 26 84Q35 102 50 107Q65 102 74 84Q81 58 92 41
      M32 17Q50 44 68 17M46 36V104M54 36V104"/>
    <path fill="${paleGold}" stroke="none" d="M50 43l8 9-8 9-8-9Z"/>
    ${cross(50, 52, 3, rose)}
  `;

  const chalice = `
    ${shadow(50, 91, 29, 5)}
    <path fill="${gold}" d="M44 44H56V68Q56 78 76 82V88Q50 96 24 88V82Q44 78 44 68Z"/>
    <path fill="none" stroke="${paleGold}" d="M25 82Q50 87 75 82M47 66V74"/>
    <ellipse cx="50" cy="62" rx="10" ry="5" fill="${paleGold}"/>
    <path fill="${gold}" d="M15 22Q22 53 50 54Q78 53 85 22Z"/>
    <path fill="${paleGold}" stroke="none" d="M23 30Q28 43 42 48L35 32Z"/>
    <ellipse cx="50" cy="22" rx="35" ry="10" fill="${paleGold}"/>
    <ellipse cx="50" cy="22" rx="28" ry="5.5" fill="#82502e"/>
    <path d="M62 39l7-5" stroke="#aa612e"/>
  `;

  const ciborium = `
    ${shadow(50, 90, 35, 5)}
    <path fill="${gold}" d="M43 61H57V73Q63 79 78 81V88Q50 95 22 88V81Q37 79 43 73Z"/>
    <path fill="none" stroke="${paleGold}" d="M25 82q25 6 50 0"/>
    <path fill="${gold}" d="M9 43C12 61 25 72 50 72S88 61 91 43Z"/>
    <path fill="${paleGold}" stroke="none" d="M17 51Q23 64 40 66Q33 60 30 54Z"/>
    <path fill="${paleGold}" d="M9 43Q19 27 47 25H53Q81 27 91 43V48Q50 58 9 48Z"/>
    <path fill="none" d="M9 43Q50 53 91 43"/>
    <path fill="${gold}" d="M47 25V19H41V14H47V8H53V14H59V19H53V25Z"/>
    <path d="M25 37Q32 32 43 31" stroke="#fff3c3"/>
  `;

  const pall = `
    ${shadow(53, 76, 41, 6)}
    <path fill="${linen}" d="M8 58L61 76L92 39V46L62 83L8 65Z"/>
    <path fill="${cream}" d="M8 58L39 22L92 39L61 76Z"/>
    <path fill="none" stroke="#9c5869" d="M17 56L42 28L83 41L59 69Z" stroke-dasharray="2 3"/>
    <g transform="matrix(.92 .3 -.6 .7 50 48)">${cross(0, 0, 7, rose)}</g>
  `;

  const purificator = `
    ${shadow(51, 77, 40, 6)}
    <path fill="${linen}" d="M8 46Q45 48 83 25Q98 28 94 41L83 58Q67 75 7 77
      Q13 69 8 62Q5 54 8 46Z"/>
    <path fill="${cream}" d="M8 46Q47 47 83 25Q95 26 95 34Q88 41 87 46Q55 67 8 62Q5 54 8 46Z"/>
    <path fill="none" stroke="#b5a09b" d="M14 49Q12 53 14 58M14 72Q48 73 77 60M81 31Q85 31 89 35"/>
    <g transform="translate(49 50) rotate(-15)">${cross(0, 0, 5, "#9c5869")}</g>
  `;

  function pitcher(x, y, liquid) {
    return `<g transform="translate(${x} ${y})">
      <path fill="#e9f4f2" d="M27 25C54 15 54 47 35 52L32 44C46 39 45 27 30 33Z"/>
      <path fill="#e9f4f2" d="M10 14L4 7Q17 2 33 7L28 13V29C29 36 37 40 37 53
        Q37 65 22 66Q4 66 4 53C4 42 13 36 14 28V16Z"/>
      <path fill="${liquid}" stroke="none" d="M9 45Q21 50 32 44Q35 50 33 57Q29 64 20 63Q8 63 8 54Z"/>
      <path fill="none" d="M10 10Q19 13 28 10" stroke="#729198"/>
      <path fill="none" d="M14 47Q11 51 13 56M18 20v10" stroke="white"/>
    </g>`;
  }

  const cruets = `
    ${shadow(50, 84, 44, 6)}
    ${pitcher(3, 11, "#ad5262")}
    ${pitcher(50, 20, "#8dc3d3")}
  `;

  const paten = `
    ${shadow(50, 69, 42, 7)}
    <path fill="${gold}" d="M6 52Q6 75 50 75Q94 75 94 52Z"/>
    <ellipse cx="50" cy="52" rx="44" ry="18" fill="${paleGold}"/>
    <ellipse cx="50" cy="52" rx="33" ry="12" fill="${gold}" stroke="#aa612e"/>
    <ellipse cx="50" cy="50" rx="16" ry="8.5" fill="#e8c997"/>
    <ellipse cx="50" cy="47" rx="16" ry="8.5" fill="${cream}"/>
    <g transform="translate(50 47) scale(1 .67)">${cross(0, 0, 4, "#a87c49")}</g>
  `;

  const corporal = `
    ${shadow(50, 78, 44, 6)}
    <path fill="${cream}" d="M24 20Q50 23 77 20L96 77Q75 82 50 78Q26 81 4 77Z"/>
    <path fill="none" stroke="#c1ada5" stroke-width="1.2"
      d="M20 38Q52 40 82 38M14 57Q50 59 88 57M41 22L36 78M59 22L65 78"/>
    <path fill="none" stroke="#9c5869" stroke-width="1.2" stroke-dasharray="2 3"
      d="M26 25Q50 27 74 25L90 74Q51 75 10 74Z"/>
    ${cross(50, 68, 3.5, rose)}
  `;

  // Individual illustrations and scene objects share the same drawing primitives.
  const items = {
    stole: ["Stole", "A narrow, fringed band that loops over the neck and hangs in two straight strips.", "-6 -1 112 116", stole(gold, rose)],
    alb: ["Alb", "A long white robe with sleeves and a cord at the waist.", "-12 0 124 122", alb],
    chasuble: ["Chasuble", "A wide, rose-colored outer garment with a rounded neck, gold trim and no sleeves.", "-6 2 112 118", chasuble],
    chalice: ["Chalice", "An open gold cup with a tall stem and broad foot.", "-4 0 108 108", chalice],
    ciborium: ["Ciborium", "A wide gold bowl on a foot, with a domed lid topped by a cross.", "-5 0 110 102", ciborium],
    pall: ["Pall", "A small, stiff white square with a stitched edge and a cross in the center.", "-6 4 112 96", pall],
    purificator: ["Purificator", "A long, soft white cloth folded into layers, with a small cross.", "-6 5 112 92", purificator],
    cruets: ["Cruets", "Two little glass pitchers with curved handles and pouring lips, one holding red liquid and one holding water.", "-4 0 108 100", cruets],
    paten: ["Paten", "A shallow round gold plate holding a thin, round white wafer.", "-5 18 110 70", paten],
    corporal: ["Corporal", "A white square of cloth spread flat, with a grid of creases and a cross near the edge.", "-6 4 112 94", corporal]
  };

  function svg(viewBox, title, description, drawing) {
    const accessibleName = title ? `${title}. ${description}` : description;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img"
      aria-label="${accessibleName}" style="display:block;width:100%;height:auto">
      ${title ? `<title>${title}</title>` : ""}<desc>${description}</desc>
      <g stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${drawing}</g>
    </svg>`;
  }

  function item(id, { answerHidden = false } = {}) {
    if (!Object.prototype.hasOwnProperty.call(items, id)) return "";
    const [name, description, viewBox, drawing] = items[id];
    return svg(viewBox, answerHidden ? "" : name, description, drawing);
  }

  function leader(path, x, y) {
    return `<path d="${path}" fill="none" stroke="${rose}" stroke-width="1.6"/>
      <circle cx="${x}" cy="${y}" r="3.1" fill="${rose}" stroke="#fff9f2" stroke-width="1.3"/>`;
  }

  function spot(id, x, y, height) {
    return { id, x: x / 320 * 100, y: y / height * 100 };
  }

  function priestScene() {
    const height = 330;
    const drawing = `
      <rect width="320" height="${height}" rx="18" fill="#faedf0" stroke="none"/>
      <path d="M35 279V127Q35 62 132 23Q229 62 229 127V279Z"
        fill="#f3dce4" stroke="#e4bbc9" stroke-width="1.5"/>
      <path d="M47 269V130Q47 73 132 37Q217 73 217 130V269" fill="none" stroke="#fff8f8"/>
      ${shadow(132, 313, 88, 8)}
      <g transform="translate(24 43) scale(2.16)">
        <g transform="scale(1 1.09)">${alb}</g>
        <g transform="translate(11 1) scale(.78)">${items.stole[3]}</g>
        ${chasuble}
      </g>
      ${leader("M152 85L202 53H272", 152, 85)}
      ${leader("M179 296L222 230H272", 179, 296)}
      ${leader("M174 156H272", 174, 156)}
    `;
    return {
      html: svg("0 0 320 330", "Three layers",
        "A long white robe shows at the hem. Two narrow gold bands peek out at the neck of a wide rose-colored outer garment.", drawing),
      spots: [
        spot("stole", 272, 53, height),
        spot("alb", 272, 230, height),
        spot("chasuble", 272, 156, height)
      ]
    };
  }

  // Each entry places the object and its callout independently on the table.
  const altarLayout = [
    { id: "chalice", x: 20, y: 25, scale: 1, pinX: 130, pinY: 47, dotX: 102, dotY: 47 },
    { id: "ciborium", x: 173, y: 25, scale: 1, pinX: 284, pinY: 48, dotX: 250, dotY: 62 },
    { id: "pall", x: 20, y: 124, scale: 1, pinX: 130, pinY: 145, dotX: 99, dotY: 159 },
    { id: "purificator", x: 166, y: 124, scale: 1.08, pinX: 284, pinY: 147, dotX: 253, dotY: 158 },
    { id: "cruets", x: 17, y: 230, scale: 1.08, pinX: 130, pinY: 249, dotX: 100, dotY: 283 },
    { id: "paten", x: 172, y: 238, scale: 1, pinX: 284, pinY: 251, dotX: 247, dotY: 277 },
    { id: "corporal", x: 52, y: 332, scale: 1.64, pinX: 249, pinY: 383, dotX: 192, dotY: 401 }
  ];

  function altarScene() {
    const height = 484;
    const drawings = altarLayout.map(({ id, x, y, scale }) =>
      `<g transform="translate(${x} ${y}) scale(${scale})">${items[id][3]}</g>`
    ).join("");
    const leaders = altarLayout.map(({ dotX, dotY, pinX, pinY }) =>
      leader(`M${dotX} ${dotY}L${pinX - 17} ${pinY}H${pinX}`, dotX, dotY)
    ).join("");
    return {
      html: svg(`0 0 320 ${height}`, "Seven objects on the altar",
        "From the upper left, row by row: an open gold cup and a covered gold bowl, a stiff white square and a long folded cloth, two handled pitchers and a shallow plate with a wafer. A large cloth is spread flat at the bottom.", `
        <rect width="320" height="${height}" rx="18" fill="#f4dce2" stroke="none"/>
        <rect x="7" y="7" width="306" height="470" rx="13" fill="#fff4e9" stroke="#d8a7b6"/>
        <path d="M14 124H306M14 227H306M14 331H306" fill="none"
          stroke="#e4c3ba" stroke-width="1" stroke-dasharray="2 5"/>
        ${drawings}${leaders}`),
      spots: altarLayout.map(({ id, pinX, pinY }) => spot(id, pinX, pinY, height))
    };
  }

  function scene(group) {
    if (group === "priest") return priestScene();
    if (group === "altar") return altarScene();
    return { html: "", spots: [] };
  }

  const VesselsArt = { item, scene };
  if (typeof module !== "undefined" && module.exports) module.exports = VesselsArt;
  else window.VesselsArt = VesselsArt;
})();
