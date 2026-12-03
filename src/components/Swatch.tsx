import type { Colorway } from "@/lib/products";

export function swatchStyle(cw: Colorway) {
  const a = cw.colors[0];
  const b = cw.colors[2] === cw.colors[0] ? cw.colors[3] : cw.colors[2];
  return { "--a": a, "--b": b } as React.CSSProperties;
}

export default function Swatch({ cw, selected, small, onSelect }: {
  cw: Colorway; selected: boolean; small?: boolean; onSelect: () => void;
}) {
  return (
    <button
      type="button"
      className={`swatch${small ? " swatch-sm" : ""}`}
      style={swatchStyle(cw)}
      aria-pressed={selected}
      aria-label={cw.name}
      title={cw.name}
      onClick={onSelect}
    />
  );
}
