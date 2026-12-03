/* Draws a flat, sticker-style sneaker in the style of the OG logo.
   colors: [upper, toe, heel, stripe, laces, midsole, sole, outline] */
(function () {
  let uid = 0;

  const SHAPES = {
    low:    { cy: 98, ms: 184, tt: 76 },
    high:   { cy: 34, ms: 184, tt: 16 },
    runner: { cy: 92, ms: 170, tt: 70 }
  };

  function throatPoints(s) {
    return [[120, s.cy + 8], [172, 120], [262, 140]];
  }

  function samplePolyline(pts, n) {
    const segs = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      const len = Math.hypot(x2 - x1, y2 - y1);
      segs.push({ x1, y1, x2, y2, len });
      total += len;
    }
    const out = [];
    for (let k = 0; k < n; k++) {
      let d = total * (0.12 + 0.76 * (k / (n - 1)));
      for (const sg of segs) {
        if (d <= sg.len) {
          const t = d / sg.len;
          out.push({
            x: sg.x1 + (sg.x2 - sg.x1) * t,
            y: sg.y1 + (sg.y2 - sg.y1) * t,
            tx: (sg.x2 - sg.x1) / sg.len,
            ty: (sg.y2 - sg.y1) / sg.len
          });
          break;
        }
        d -= sg.len;
      }
    }
    return out;
  }

  window.drawSneaker = function (colors, silhouette = "low", opts = {}) {
    const [upper, toe, heel, stripe, laces, mid, sole, ink] = colors;
    const s = SHAPES[silhouette] || SHAPES.low;
    const id = "sk" + (++uid);
    const g = 232; // ground line
    const ms = s.ms;
    const sticker = opts.sticker !== false;

    const upperPath =
      `M44 ${ms} L40 ${s.cy + 18} Q40 ${s.cy} 58 ${s.cy} L118 ${s.cy + 4} ` +
      `L172 120 L262 140 Q342 150 374 172 Q390 182 384 ${ms} Z`;
    const tonguePath =
      `M116 ${s.cy + 12} L146 ${s.tt + 4} Q156 ${s.tt - 6} 168 ${s.tt + 2} L200 126 Z`;
    const midPath =
      `M34 ${ms} L386 ${ms} Q396 ${ms + 2} 394 ${ms + 14} L392 ${g - 16} L32 ${g - 16} Q24 ${ms + 8} 34 ${ms} Z`;
    const solePath =
      `M28 ${g - 16} L396 ${g - 16} Q404 ${g - 16} 402 ${g - 6} Q400 ${g} 388 ${g} L40 ${g} Q26 ${g} 28 ${g - 16} Z`;

    // Lace bars along the throat
    const laceCount = silhouette === "high" ? 7 : 5;
    const lacePts = samplePolyline(throatPoints(s), laceCount);
    const laceSvg = lacePts.map(p => {
      const nx = p.ty, ny = -p.tx; // normal pointing up/right
      const x1 = p.x - nx * 4 - p.tx * 2, y1 = p.y - ny * 4 - p.ty * 2;
      const x2 = p.x + nx * 22 + p.tx * 6, y2 = p.y + ny * 22 + p.ty * 6;
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${ink}" stroke-width="14" stroke-linecap="round"/>` +
             `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${laces}" stroke-width="6" stroke-linecap="round"/>`;
    }).join("");

    // Tread ticks on midsole, like the logo
    let ticks = "";
    for (let x = 70; x < 370; x += 34) {
      ticks += `<line x1="${x}" y1="${ms + 6}" x2="${x - 2}" y2="${ms + 16}" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`;
    }
    const runnerWave = silhouette === "runner"
      ? `<path d="M40 ${ms + 22} Q120 ${ms + 4} 200 ${ms + 20} T 388 ${ms + 12}" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`
      : ticks;

    const stickerLayer = sticker
      ? `<g fill="${opts.stickerColor || "#FFF200"}" stroke="${opts.stickerColor || "#FFF200"}" stroke-width="26" stroke-linejoin="round">
           <path d="${tonguePath}"/><path d="${upperPath}"/><path d="${midPath}"/><path d="${solePath}"/>
         </g>`
      : "";

    const image = opts.label ? `role="img" aria-label="${opts.label}"` : `aria-hidden="true"`;

    return `<svg class="sneaker" viewBox="-12 -10 444 262" ${image} xmlns="http://www.w3.org/2000/svg">
      <defs><clipPath id="${id}"><path d="${upperPath}"/></clipPath></defs>
      ${stickerLayer}
      <g stroke="${ink}" stroke-width="6" stroke-linejoin="round">
        <path d="${tonguePath}" fill="${laces === "#FFFFFF" ? upper : laces}"/>
        <path d="${upperPath}" fill="${upper}"/>
      </g>
      <g clip-path="url(#${id})" stroke="${ink}" stroke-width="6" stroke-linejoin="round">
        <path d="M30 ${ms + 4} L30 ${s.cy - 10} L92 ${s.cy - 10} L108 ${ms + 4} Z" fill="${heel}"/>
        <path d="M300 ${ms + 4} L294 120 L420 130 L420 ${ms + 4} Z" fill="${toe}"/>
        <path d="M30 ${ms - 14} L420 ${ms - 14}" stroke-width="4" fill="none"/>
        <path d="M128 ${ms - 12} L186 ${ms - 46} L198 ${ms - 32} L252 ${ms - 58} L262 ${ms - 44} L208 ${ms - 14} L196 ${ms - 28} L150 ${ms - 2} Z" fill="${stripe}"/>
      </g>
      <path d="${upperPath}" fill="none" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>
      ${laceSvg}
      <path d="${midPath}" fill="${mid}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>
      ${runnerWave}
      <path d="${solePath}" fill="${sole}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>
    </svg>`;
  };
})();
