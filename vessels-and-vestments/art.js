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

  const patenBase = `
    ${shadow(50, 69, 42, 7)}
    <path fill="${gold}" d="M6 52Q6 75 50 75Q94 75 94 52Z"/>
    <ellipse cx="50" cy="52" rx="44" ry="18" fill="${paleGold}"/>
    <ellipse cx="50" cy="52" rx="33" ry="12" fill="${gold}" stroke="#aa612e"/>
  `;

  const paten = `
    ${patenBase}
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
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="${accessibleName}">
      ${title ? `<title>${title}</title>` : ""}<desc>${description}</desc>
      <g stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${drawing}</g>
    </svg>`;
  }

  function item(id, { answerHidden = false } = {}) {
    if (!Object.prototype.hasOwnProperty.call(items, id)) return "";
    const [name, description, viewBox, drawing] = items[id];
    return svg(viewBox, answerHidden ? "" : name, description, drawing);
  }

  function illustratedScene(height, description, drawing, callouts) {
    const leaders = callouts.map(({ id, target, bend, pin }) => `
      <g data-leader="${id}" aria-hidden="true">
        <path d="M${target.join(" ")}L${bend.join(" ")}L${pin.join(" ")}" fill="none"
          stroke="#fffdf5" stroke-width="4"/>
        <path d="M${target.join(" ")}L${bend.join(" ")}L${pin.join(" ")}" fill="none"
          stroke="${rose}" stroke-width="1.4"/>
        <circle cx="${target[0]}" cy="${target[1]}" r="3" fill="${rose}" stroke="#fffdf5" stroke-width="1.2"/>
      </g>`).join("");
    return {
      html: svg(`0 0 320 ${height}`, "", description, drawing + leaders),
      spots: callouts.map(({ id, pin }) => ({ id, x: pin[0] / 320 * 100, y: pin[1] / height * 100 }))
    };
  }

  const raisedHand = `
    <path fill="#bd825b" d="M49 113L45 103Q38 98 34 91L30 81Q28 77 30 76Q32 75 35 79
      L39 85L33 70Q32 67 34 66Q36 65 38 68L45 80L41 67Q40 64 42 63Q44 62 46 66
      L51 80L49 70Q48 67 50 66Q52 66 53 70L59 88L62 83Q65 80 67 83Q68 85 66 89
      L62 101L64 110Z"/>
    <path d="M45 87Q53 87 56 95M45 101Q50 102 54 106" fill="none" stroke="#94573f" stroke-width="1.3"/>`;

  function priestScene() {
    const height = 274;
    const drawing = `
      <rect width="320" height="${height}" fill="#e1eef3" stroke="none"/>
      <path d="M0 241Q160 219 320 241V274H0Z" fill="#d6e5ea" stroke="none"/>
      ${shadow(160, 257, 64, 7)}
      <path fill="#383236" d="M130 247H150V255H124Q124 250 130 247ZM170 247H190Q196 250 196 255H170Z"/>
      ${raisedHand}<g transform="translate(320 0) scale(-1 1)">${raisedHand}</g>
      <path fill="#a86b4d" d="M147 94H173L178 120Q160 130 142 120Z"/>
      <path fill="#bd825b" d="M135 78C126 75 127 94 138 93M185 78C194 75 193 94 182 93"/>
      <path fill="#c88b62" d="M135 65Q160 47 185 65V85Q185 101 174 109Q160 117 146 109Q135 101 135 85Z"/>
      <path fill="#392c30" d="M133 83Q126 68 133 55Q137 47 146 44Q160 34 174 45Q184 45 188 55
        Q193 68 187 83L182 75Q180 64 175 60Q160 70 143 66Q139 72 138 81Z"/>
      <path fill="none" stroke="#5a413f" stroke-width="1.5" d="M138 56Q148 45 165 47M147 77q4-3 8 0m10 0q4-3 8 0
        M161 81l-2 10 4 1m-9 7q6 4 12 0"/>
      <circle cx="152" cy="82" r="1.5" fill="${ink}" stroke="none"/>
      <circle cx="169" cy="82" r="1.5" fill="${ink}" stroke="none"/>

      <path fill="#fffcf1" d="M143 110Q160 120 177 110L183 124L217 140L251 114L268 104L278 129
        Q259 157 227 178L221 185L217 247Q160 260 103 247L99 185L93 178Q61 157 42 129L52 104
        L69 114L103 140L137 124Z"/>
      <path d="M142 117Q160 128 178 117M141 124Q159 134 179 123M48 132l20-14m184 0 20 14
        M114 244q8 4 15 2m62 0q7 2 15-2" fill="none" stroke="#c6b8aa" stroke-width="1.4"/>
      <path fill="#397354" d="M139 114L129 118Q121 123 118 136L124 201H142L140 130Z
        M181 114L191 118Q199 123 202 136L196 201H178L180 130Z"/>
      <path fill="none" stroke="#87a979" stroke-width="1.4" d="M136 118Q126 123 124 133M184 118Q194 123 196 133"/>
      <path fill="#9a9e54" d="M122 128Q143 155 160 154Q177 155 198 128Q212 135 221 140
        Q238 131 251 115L263 135Q251 161 223 176L224 230Q160 246 96 230L97 176Q69 161 57 135
        L69 115Q82 131 99 140Q108 135 122 128Z"/>
      <path fill="#747e45" stroke="none" d="M68 135Q84 154 106 165L111 230L98 228V175Q76 161 61 140Z
        M252 135Q236 154 214 165L209 230L222 228V175Q244 161 259 140Z"/>
      <path fill="none" stroke="#c9c47a" stroke-width="1.5" d="M123 133Q160 180 197 133M103 145q18 24 20 67
        M217 145q-18 24-20 67M120 229Q160 239 200 229"/>
      <path fill="#69713f" stroke="#687044" stroke-width="1.2" d="M147 155Q160 163 173 155L174 225
        Q160 234 146 225Z"/>
      <path d="M160 170v42m-10-29h20" fill="none" stroke="#ebd686" stroke-width="3.8"/>
    `;
    return illustratedScene(height, "A priest with both hands raised. Narrow green bands show beside the white neckline of a broad olive garment.", drawing, [
      { id: "stole", target: [132, 126], bend: [103, 85], pin: [61, 35] },
      { id: "alb", target: [172, 129], bend: [210, 89], pin: [259, 35] },
      { id: "chasuble", target: [111, 157], bend: [73, 186], pin: [35, 215] }
    ]);
  }

  function altarScene() {
    const height = 278;
    const drawing = `
      <rect width="320" height="${height}" fill="#e1eef3" stroke="none"/>
      <path fill="#d6ba88" stroke="#94794e" d="M0 198H320V278H0Z"/>
      <path fill="#babd7d" stroke="#858653" d="M0 143H320V204H0Z"/>
      <path d="M0 198H320" stroke="#e0d39c" stroke-width="3"/>
      <path fill="#fffaf0" stroke="#b4a697" d="M77 143L214 143L226 191Q193 195 147 191Q105 195 64 191Z"/>
      <path d="M76 159H218M70 176H221M120 144l-4 48m58-48 4 48" fill="none" stroke="#d7c8bb" stroke-width="1.2"/>
      ${cross(136, 185, 3.5, "#9c5869")}

      <g transform="translate(13 107) scale(.64)">${pitcher(3, 11, "#8dc3d3")}${pitcher(50, 14, "#ad5262")}</g>
      <g transform="translate(70 76) scale(.9)">${chalice}</g>
      <path fill="#e2dacf" d="M78 94L117 103L150 92V96L117 107L78 98Z"/>
      <path fill="#fffdf1" d="M78 94L109 81L150 92L117 103Z"/>
      <path d="M105 89l15 4m-10 4 8-8" fill="none" stroke="#b59088" stroke-width="1.4"/>
      <g transform="translate(143 65) scale(1.02)">${ciborium}</g>
      <g transform="translate(111 125) scale(.91)">
        ${patenBase}
        <g fill="${cream}" stroke="#c6a470" stroke-width="1.1">
          <ellipse cx="34" cy="52" rx="9" ry="5.6"/><ellipse cx="48" cy="55" rx="9" ry="5.6"/>
          <ellipse cx="58" cy="49" rx="9" ry="5.6"/><ellipse cx="47" cy="45" rx="9" ry="5.6"/>
        </g>
      </g>
      <g transform="translate(237 132) scale(.77)">${purificator}</g>
    `;
    return illustratedScene(height, "Two handled pitchers and two gold containers sit on an altar. A stiff square caps the cup, a plate sits just in front of the lidded bowl, and a folded cloth rests on the far right.", drawing, [
      { id: "chalice", target: [102, 116], bend: [68, 80], pin: [35, 35] },
      { id: "ciborium", target: [207, 118], bend: [225, 65], pin: [227, 35] },
      { id: "pall", target: [118, 91], bend: [115, 61], pin: [115, 35] },
      { id: "purificator", target: [275, 168], bend: [285, 212], pin: [285, 241] },
      { id: "cruets", target: [33, 147], bend: [28, 212], pin: [34, 241] },
      { id: "paten", target: [151, 176], bend: [124, 213], pin: [111, 241] },
      { id: "corporal", target: [195, 187], bend: [199, 217], pin: [199, 241] }
    ]);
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
