"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import Sneaker from "../Sneaker";
import { saveProduct } from "@/app/admin/products/actions";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { CATEGORIES, PALETTE_KEYS, type Palette, type Silhouette } from "@/lib/products";

type PaletteKey = typeof PALETTE_KEYS[number];
const PART_LABEL: Record<PaletteKey, string> = {
  upper: "Upper", toe: "Toe", heel: "Heel", stripe: "Stripe", laces: "Laces", midsole: "Midsole", sole: "Sole", outline: "Outline"
};
const ADULT = [36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46];
const KIDS = [28, 29, 30, 31, 32, 33, 34, 35];
const ALL_SIZES = Array.from({ length: 21 }, (_, i) => 28 + i);
const BRAND: Record<PaletteKey, string> = {
  upper: "#FFFFFF", toe: "#27B7DE", heel: "#FFF200", stripe: "#2B0F9A", laces: "#FFFFFF", midsole: "#FFFFFF", sole: "#27B7DE", outline: "#2B0F9A"
};

export interface EditorColorway {
  id?: string;
  key: string;
  name: string;
  /** Arabic colour name ("" = show the English one) */
  nameAr: string;
  palette: Record<PaletteKey, string>;
  images: { url: string; alt: string }[];
  /** EU size -> pairs on the shelf ("" = keep as is / 0 for new) */
  stock: Record<string, number | "">;
  /** EU size -> pairs in open orders (read-only) */
  reserved: Record<string, number>;
}

export interface EditorProduct {
  id?: string;
  name: string;
  slug: string;
  slugLocked: boolean;
  category: string;
  gender: string;
  silhouette: Silhouette;
  price: number | "";
  compareAt: number | "";
  badge: string;
  description: string;
  features: string;
  /** Arabic text for the shop's Arabic version ("" = show the English) */
  nameAr: string;
  descriptionAr: string;
  featuresAr: string;
  sizes: number[];
  status: "active" | "archived" | "draft";
  lowStock: number;
  colorways: EditorColorway[];
}

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const sizeKey = (n: number) => String(n);
let keySeq = 0;
const newKey = () => `new-${Date.now()}-${keySeq++}`;

export default function ProductEditor({ initial }: { initial: EditorProduct }) {
  const [p, setP] = useState<EditorProduct>(initial);
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [uploading, setUploading] = useState(0);
  const [pending, start] = useTransition();
  const router = useRouter();

  const set = <K extends keyof EditorProduct>(k: K, v: EditorProduct[K]) => { setP(x => ({ ...x, [k]: v })); setSaved(""); };
  const setCw = (i: number, patch: Partial<EditorColorway>) => {
    setP(x => ({ ...x, colorways: x.colorways.map((c, j) => (j === i ? { ...c, ...patch } : c)) }));
    setSaved("");
  };
  const moveCw = (i: number, d: -1 | 1) => setP(x => {
    const list = [...x.colorways];
    const j = i + d;
    if (j < 0 || j >= list.length) return x;
    [list[i], list[j]] = [list[j], list[i]];
    return { ...x, colorways: list };
  });
  const toggleSize = (n: number) => set("sizes", p.sizes.includes(n) ? p.sizes.filter(s => s !== n) : [...p.sizes, n].sort((a, b) => a - b));

  const totals = useMemo(() => {
    let shelf = 0, held = 0;
    for (const c of p.colorways) for (const s of p.sizes) {
      const v = c.stock[sizeKey(s)];
      shelf += typeof v === "number" ? v : 0;
      held += c.reserved[sizeKey(s)] ?? 0;
    }
    return { shelf, held, available: shelf - held };
  }, [p.colorways, p.sizes]);

  async function upload(i: number, files: FileList | null) {
    if (!files?.length) return;
    const sb = supabaseBrowser();
    setError("");
    for (const file of Array.from(files)) {
      if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) { setError(`${file.name} isn't a JPEG, PNG, WebP or AVIF photo.`); continue; }
      if (file.size > 5 * 1024 * 1024) { setError(`${file.name} is over 5 MB. Use a smaller photo.`); continue; }
      setUploading(n => n + 1);
      const ext = file.type.split("/")[1].replace("jpeg", "jpg");
      const path = `${p.slug || "new"}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await sb.storage.from("product-images").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      setUploading(n => n - 1);
      if (upErr) { setError(`Uploading ${file.name} failed. Try again.`); continue; }
      const url = sb.storage.from("product-images").getPublicUrl(path).data.publicUrl;
      setP(x => ({ ...x, colorways: x.colorways.map((c, j) => (j === i ? { ...c, images: [...c.images, { url, alt: `${x.name} in ${c.name}` }] } : c)) }));
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaved("");
    if (p.price === "" || Number(p.price) <= 0) return setError("Enter a price above 0.");
    if (!p.sizes.length) return setError("Pick at least one size.");
    if (!p.colorways.length) return setError("Add at least one colour.");
    const payload = {
      id: p.id ?? null,
      name: p.name.trim(), slug: p.slug.trim(), category: p.category, gender: p.gender, silhouette: p.silhouette,
      price: Number(p.price), compareAt: p.compareAt === "" ? null : Number(p.compareAt),
      badge: p.badge || null, description: p.description,
      features: p.features.split("\n").map(f => f.trim()).filter(Boolean),
      nameAr: p.nameAr.trim(), descriptionAr: p.descriptionAr.trim(),
      featuresAr: p.featuresAr.split("\n").map(f => f.trim()).filter(Boolean),
      sizes: p.sizes, status: p.status, lowStock: p.lowStock,
      colorways: p.colorways.map(c => ({
        id: c.id ?? null, name: c.name.trim(), nameAr: c.nameAr.trim(), palette: c.palette, images: c.images,
        stock: Object.fromEntries(p.sizes.map(s => [sizeKey(s), c.stock[sizeKey(s)] === "" || c.stock[sizeKey(s)] === undefined ? (c.id ? null : 0) : c.stock[sizeKey(s)]]))
      }))
    };
    start(async () => {
      const res = await saveProduct(payload);
      if (res.error) { setError(res.error); return; }
      setSaved("Saved. The shop shows the changes now.");
      if (!p.id && res.id) router.replace(`/admin/products/${res.id}?saved=1`);
      else router.refresh();
    });
  }

  return (
    <form className="product-editor" onSubmit={submit} noValidate>
      <section className="panel">
        <h2>Basics</h2>
        <div className="field-row">
          <div className="field">
            <label htmlFor="pe-name">Name</label>
            <input id="pe-name" required value={p.name} maxLength={80}
              onChange={e => { const name = e.target.value; setP(x => ({ ...x, name, slug: !slugTouched && !x.slugLocked ? slugify(name) : x.slug })); setSaved(""); }} />
          </div>
          <div className="field">
            <label htmlFor="pe-slug">Web address</label>
            <div className="input-prefix"><span>/shoes/</span>
              <input id="pe-slug" value={p.slug} disabled={p.slugLocked} maxLength={60} aria-describedby="pe-slug-help"
                onChange={e => { setSlugTouched(true); set("slug", slugify(e.target.value) + (e.target.value.endsWith("-") ? "-" : "")); }} />
            </div>
            <p className="fine-print" id="pe-slug-help">{p.slugLocked ? "Locked because this shoe has been on sale, so links to it keep working." : "Set it before the shoe goes on sale. It locks after that."}</p>
          </div>
        </div>
        <div className="field-row three">
          <div className="field">
            <label htmlFor="pe-cat">Style</label>
            <select id="pe-cat" value={p.category} onChange={e => set("category", e.target.value)}>
              {CATEGORIES.filter(c => c.id !== "all" && c.id !== "sale").map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pe-gender">Who it&apos;s for</label>
            <select id="pe-gender" value={p.gender} onChange={e => set("gender", e.target.value)}>
              <option value="unisex">Everyone</option><option value="men">Men</option><option value="women">Women</option><option value="kids">Kids</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="pe-sil">Drawing shape</label>
            <select id="pe-sil" value={p.silhouette} onChange={e => set("silhouette", e.target.value as Silhouette)}>
              <option value="low">Low-top</option><option value="high">High-top</option><option value="runner">Runner</option>
            </select>
          </div>
        </div>
        <div className="field-row three">
          <div className="field">
            <label htmlFor="pe-price">Price (EGP)</label>
            <input id="pe-price" type="number" inputMode="numeric" min={1} step={1} value={p.price} onChange={e => set("price", e.target.value === "" ? "" : Number(e.target.value))} />
          </div>
          <div className="field">
            <label htmlFor="pe-was">&quot;Was&quot; price <span className="optional">(for a sale)</span></label>
            <input id="pe-was" type="number" inputMode="numeric" min={1} step={1} value={p.compareAt} onChange={e => set("compareAt", e.target.value === "" ? "" : Number(e.target.value))} />
          </div>
          <div className="field">
            <label htmlFor="pe-badge">Badge</label>
            <select id="pe-badge" value={p.badge} onChange={e => set("badge", e.target.value)}>
              <option value="">None</option><option>Bestseller</option><option>New</option><option>Sale</option><option>Kids</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="pe-desc">Description</label>
          <textarea id="pe-desc" rows={3} maxLength={2000} value={p.description} onChange={e => set("description", e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pe-feat">Details <span className="optional">(one per line)</span></label>
          <textarea id="pe-feat" rows={4} value={p.features} onChange={e => set("features", e.target.value)} />
        </div>
        <details className="ar-fields" open={!!(p.nameAr || p.descriptionAr || p.featuresAr)}>
          <summary>Arabic text <span className="optional">(shown when customers switch the shop to Arabic; leave empty to show the English)</span></summary>
          <div className="field">
            <label htmlFor="pe-name-ar">Name in Arabic <span className="optional">(optional)</span></label>
            <input id="pe-name-ar" dir="rtl" lang="ar" maxLength={80} value={p.nameAr} onChange={e => set("nameAr", e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="pe-desc-ar">Description in Arabic</label>
            <textarea id="pe-desc-ar" dir="rtl" lang="ar" rows={3} maxLength={2000} value={p.descriptionAr} onChange={e => set("descriptionAr", e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="pe-feat-ar">Details in Arabic <span className="optional">(one per line)</span></label>
            <textarea id="pe-feat-ar" dir="rtl" lang="ar" rows={4} value={p.featuresAr} onChange={e => set("featuresAr", e.target.value)} />
          </div>
        </details>
        <fieldset className="field">
          <legend>Status</legend>
          <div className="radio-chips">
            {([["active", "On sale"], ["archived", "Hidden"], ...(p.slugLocked ? [] : [["draft", "Draft"]])] as [EditorProduct["status"], string][]).map(([v, l]) => (
              <label key={v} className="radio-chip"><input type="radio" name="status" checked={p.status === v} onChange={() => set("status", v)} /> {l}</label>
            ))}
          </div>
          <p className="fine-print">Hidden shoes leave the shop and checkout, but their page stays up saying they&apos;re no longer available.</p>
        </fieldset>
      </section>

      <section className="panel">
        <h2>Sizes</h2>
        <div className="action-row">
          <button type="button" className="btn btn-ghost btn-small" onClick={() => set("sizes", ADULT)}>Adults 36 to 46</button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => set("sizes", KIDS)}>Kids 28 to 35</button>
        </div>
        <div className="size-grid" role="group" aria-label="Sizes sold">
          {ALL_SIZES.map(s => <button key={s} type="button" className="size-btn" aria-pressed={p.sizes.includes(s)} onClick={() => toggleSize(s)}>{s}</button>)}
        </div>
      </section>

      {p.colorways.map((c, i) => (
        <section className="panel colorway-editor" key={c.key} aria-label={`Colour ${i + 1}`}>
          <div className="cw-head">
            <div className="field">
              <label htmlFor={`cw-name-${c.key}`}>Colour name</label>
              <input id={`cw-name-${c.key}`} value={c.name} maxLength={40} onChange={e => setCw(i, { name: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={`cw-name-ar-${c.key}`}>In Arabic <span className="optional">(optional)</span></label>
              <input id={`cw-name-ar-${c.key}`} dir="rtl" lang="ar" value={c.nameAr} maxLength={40} onChange={e => setCw(i, { nameAr: e.target.value })} />
            </div>
            <div className="action-row">
              <button type="button" className="btn btn-ghost btn-small" onClick={() => moveCw(i, -1)} disabled={i === 0} aria-label={`Move ${c.name || "colour"} up`}>Up</button>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => moveCw(i, 1)} disabled={i === p.colorways.length - 1} aria-label={`Move ${c.name || "colour"} down`}>Down</button>
              <button type="button" className="btn btn-ghost btn-small danger" disabled={p.colorways.length === 1}
                onClick={() => { if (window.confirm(`Remove ${c.name || "this colour"}? If it was ever ordered it's hidden instead of deleted.`)) setP(x => ({ ...x, colorways: x.colorways.filter((_, j) => j !== i) })); }}>Remove</button>
            </div>
          </div>
          <div className="cw-body">
            <div className="cw-preview">
              {c.images[0] ? <img src={c.images[0].url} alt="" /> : <Sneaker colors={PALETTE_KEYS.map(k => c.palette[k]) as Palette} silhouette={p.silhouette} />}
            </div>
            <fieldset className="palette-grid">
              <legend>Drawing colours <span className="optional">(used when there&apos;s no photo)</span></legend>
              {PALETTE_KEYS.map(k => (
                <label key={k}><input type="color" value={c.palette[k]} onChange={e => setCw(i, { palette: { ...c.palette, [k]: e.target.value.toUpperCase() } })} /> {PART_LABEL[k]}</label>
              ))}
            </fieldset>
          </div>
          <div className="photos">
            <h3>Photos</h3>
            <ul className="photo-list">
              {c.images.map((img, j) => (
                <li key={img.url}>
                  <img src={img.url} alt={img.alt} />
                  <div className="action-row">
                    {j > 0 && <button type="button" className="btn btn-ghost btn-small" onClick={() => setCw(i, { images: [img, ...c.images.filter((_, k) => k !== j)] })}>Make main</button>}
                    <button type="button" className="btn btn-ghost btn-small danger" onClick={() => setCw(i, { images: c.images.filter((_, k) => k !== j) })}>Remove</button>
                  </div>
                </li>
              ))}
            </ul>
            <label className="btn btn-ghost btn-small file-btn">
              Add photos
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="visually-hidden" onChange={e => { void upload(i, e.target.files); e.target.value = ""; }} />
            </label>
            <span className="fine-print"> The first photo shows in the shop. Up to 5 MB each.</span>
          </div>
          <div className="stock-grid-wrap">
            <h3>Stock</h3>
            <p className="fine-print">Type the pairs on your shelf. &quot;In orders&quot; are pairs customers ordered that haven&apos;t shipped yet; &quot;available&quot; is what customers can still buy.</p>
            <div className="table-wrap">
              <table className="admin-table stock-table">
                <thead><tr><th scope="row">EU</th>{p.sizes.map(s => <th key={s} scope="col">{s}</th>)}</tr></thead>
                <tbody>
                  <tr>
                    <th scope="row">On shelf</th>
                    {p.sizes.map(s => (
                      <td key={s}>
                        <input type="number" min={c.reserved[sizeKey(s)] ?? 0} max={9999} inputMode="numeric" aria-label={`${c.name} EU ${s}, pairs on shelf`}
                          value={c.stock[sizeKey(s)] ?? ""} placeholder="0"
                          onChange={e => setCw(i, { stock: { ...c.stock, [sizeKey(s)]: e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value))) } })} />
                      </td>
                    ))}
                  </tr>
                  <tr><th scope="row">In orders</th>{p.sizes.map(s => <td key={s}>{c.reserved[sizeKey(s)] ?? 0}</td>)}</tr>
                  <tr>
                    <th scope="row">Available</th>
                    {p.sizes.map(s => {
                      const shelf = c.stock[sizeKey(s)];
                      const a = (typeof shelf === "number" ? shelf : 0) - (c.reserved[sizeKey(s)] ?? 0);
                      return <td key={s} className={a < 0 ? "text-bad" : a <= p.lowStock ? "text-warn low-cell" : ""}>{a}</td>;
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ))}

      <div className="action-row">
        <button type="button" className="btn btn-ghost" onClick={() => setP(x => ({ ...x, colorways: [...x.colorways, { key: newKey(), name: "", nameAr: "", palette: { ...(x.colorways.at(-1)?.palette ?? BRAND) }, images: [], stock: {}, reserved: {} }] }))}>Add a colour</button>
        <label className="inline-field">Low-stock alert at
          <input type="number" min={0} max={50} value={p.lowStock} onChange={e => set("lowStock", Math.max(0, Math.min(50, Number(e.target.value) || 0)))} /> pairs
        </label>
      </div>

      <div className="save-bar">
        <span>{totals.shelf} pairs on shelf, {totals.held} in orders, {totals.available} available</span>
        <button className="btn btn-primary" type="submit" disabled={pending || uploading > 0}>{pending ? "Saving…" : uploading ? "Uploading photos…" : p.id ? "Save changes" : "Create shoe"}</button>
        <p aria-live="assertive" className="form-error">{error}</p>
        <p aria-live="polite" className="form-ok">{saved}</p>
      </div>
    </form>
  );
}
