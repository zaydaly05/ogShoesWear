import { useId } from "react";
import type { Palette, Silhouette } from "@/lib/products";

/* Flat, sticker-style sneaker in the style of the OG logo. */

const SHAPES: Record<Silhouette, { cy: number; ms: number; tt: number }> = {
  low: { cy: 98, ms: 184, tt: 76 },
  high: { cy: 34, ms: 184, tt: 16 },
  runner: { cy: 92, ms: 170, tt: 70 }
};

function samplePolyline(pts: [number, number][], n: number) {
  const segs = pts.slice(0, -1).map(([x1, y1], i) => {
    const [x2, y2] = pts[i + 1];
    return { x1, y1, x2, y2, len: Math.hypot(x2 - x1, y2 - y1) };
  });
  const total = segs.reduce((s, g) => s + g.len, 0);
  const out: { x: number; y: number; tx: number; ty: number }[] = [];
  for (let k = 0; k < n; k++) {
    let d = total * (0.12 + 0.76 * (k / (n - 1)));
    for (const g of segs) {
      if (d <= g.len) {
        const t = d / g.len;
        out.push({ x: g.x1 + (g.x2 - g.x1) * t, y: g.y1 + (g.y2 - g.y1) * t, tx: (g.x2 - g.x1) / g.len, ty: (g.y2 - g.y1) / g.len });
        break;
      }
      d -= g.len;
    }
  }
  return out;
}

interface Props {
  colors: Palette;
  silhouette: Silhouette;
  sticker?: boolean;
  label?: string;
  className?: string;
}

export default function Sneaker(props: Props) {
  const clipId = "sk" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return <SneakerSvg {...props} clipId={clipId} />;
}

/** The drawing itself, with no hooks, so the image generator (Google Shopping, link previews) can use it too. */
export function SneakerSvg({ colors, silhouette, sticker = true, label, className = "sneaker", clipId, width, height }: Props & { clipId: string; width?: number; height?: number }) {
  const [upper, toe, heel, stripe, laces, mid, sole, ink] = colors;
  const s = SHAPES[silhouette];
  const g = 232;
  const ms = s.ms;

  const upperPath = `M44 ${ms} L40 ${s.cy + 18} Q40 ${s.cy} 58 ${s.cy} L118 ${s.cy + 4} L172 120 L262 140 Q342 150 374 172 Q390 182 384 ${ms} Z`;
  const tonguePath = `M116 ${s.cy + 12} L146 ${s.tt + 4} Q156 ${s.tt - 6} 168 ${s.tt + 2} L200 126 Z`;
  const midPath = `M34 ${ms} L386 ${ms} Q396 ${ms + 2} 394 ${ms + 14} L392 ${g - 16} L32 ${g - 16} Q24 ${ms + 8} 34 ${ms} Z`;
  const solePath = `M28 ${g - 16} L396 ${g - 16} Q404 ${g - 16} 402 ${g - 6} Q400 ${g} 388 ${g} L40 ${g} Q26 ${g} 28 ${g - 16} Z`;

  const laceCount = silhouette === "high" ? 7 : 5;
  const lacePts = samplePolyline([[120, s.cy + 8], [172, 120], [262, 140]], laceCount);
  const ticks: number[] = [];
  for (let x = 70; x < 370; x += 34) ticks.push(x);
  const stickerColor = "#FFF200";
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };

  return (
    <svg className={className} viewBox="-12 -10 444 262" width={width} height={height} {...a11y}>
      <defs>
        <clipPath id={clipId}><path d={upperPath} /></clipPath>
      </defs>
      {sticker && (
        <g fill={stickerColor} stroke={stickerColor} strokeWidth={26} strokeLinejoin="round">
          <path d={tonguePath} /><path d={upperPath} /><path d={midPath} /><path d={solePath} />
        </g>
      )}
      <g stroke={ink} strokeWidth={6} strokeLinejoin="round">
        <path d={tonguePath} fill={laces === "#FFFFFF" ? upper : laces} />
        <path d={upperPath} fill={upper} />
      </g>
      <g clipPath={`url(#${clipId})`} stroke={ink} strokeWidth={6} strokeLinejoin="round">
        <path d={`M30 ${ms + 4} L30 ${s.cy - 10} L92 ${s.cy - 10} L108 ${ms + 4} Z`} fill={heel} />
        <path d={`M300 ${ms + 4} L294 120 L420 130 L420 ${ms + 4} Z`} fill={toe} />
        <path d={`M30 ${ms - 14} L420 ${ms - 14}`} strokeWidth={4} fill="none" />
        <path d={`M128 ${ms - 12} L186 ${ms - 46} L198 ${ms - 32} L252 ${ms - 58} L262 ${ms - 44} L208 ${ms - 14} L196 ${ms - 28} L150 ${ms - 2} Z`} fill={stripe} />
      </g>
      <path d={upperPath} fill="none" stroke={ink} strokeWidth={6} strokeLinejoin="round" />
      {lacePts.map((p, i) => {
        const nx = p.ty, ny = -p.tx;
        const x1 = p.x - nx * 4 - p.tx * 2, y1 = p.y - ny * 4 - p.ty * 2;
        const x2 = p.x + nx * 22 + p.tx * 6, y2 = p.y + ny * 22 + p.ty * 6;
        return (
          <g key={i} strokeLinecap="round">
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={ink} strokeWidth={14} />
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={laces} strokeWidth={6} />
          </g>
        );
      })}
      <path d={midPath} fill={mid} stroke={ink} strokeWidth={6} strokeLinejoin="round" />
      {silhouette === "runner" ? (
        <path d={`M40 ${ms + 22} Q120 ${ms + 4} 200 ${ms + 20} T 388 ${ms + 12}`} fill="none" stroke={ink} strokeWidth={4} strokeLinecap="round" />
      ) : (
        ticks.map(x => <line key={x} x1={x} y1={ms + 6} x2={x - 2} y2={ms + 16} stroke={ink} strokeWidth={4} strokeLinecap="round" />)
      )}
      <path d={solePath} fill={sole} stroke={ink} strokeWidth={6} strokeLinejoin="round" />
    </svg>
  );
}
