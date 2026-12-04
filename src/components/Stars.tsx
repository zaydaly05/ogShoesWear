import { useId } from "react";

const STAR = "M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.6 7.7l5.8-.8z";

/** Five stars filled to the average (e.g. 4.3). Decorative: callers give the words. */
export default function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const id = "st" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const pct = Math.max(0, Math.min(5, value)) / 5;
  return (
    <svg className="stars" width={size * 5} height={size} viewBox="0 0 100 20" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={id}><rect x="0" y="0" width={100 * pct} height="20" /></clipPath>
      </defs>
      {[0, 1, 2, 3, 4].map(i => <path key={`e${i}`} d={STAR} transform={`translate(${i * 20} 0)`} className="star-empty" />)}
      <g clipPath={`url(#${id})`}>
        {[0, 1, 2, 3, 4].map(i => <path key={`f${i}`} d={STAR} transform={`translate(${i * 20} 0)`} className="star-full" />)}
      </g>
    </svg>
  );
}
