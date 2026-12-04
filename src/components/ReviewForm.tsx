"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import { useI18n } from "./I18nProvider";
import { supabaseBrowser } from "@/lib/supabase/browser";

interface Mine { eligible: boolean; signedIn: boolean; review: { rating: number; fit: string | null; comment: string | null; status: "pending" | "approved" | "hidden" } | null }

const FITS = ["runs_small", "true_to_size", "runs_large"] as const;

/** Write or edit a review. Only customers with a delivered order of this shoe get the form. */
export default function ReviewForm({ productUuid, slug }: { productUuid: string; slug: string }) {
  const { user, ready } = useAuth();
  const { t, locale } = useI18n();
  const r = t.reviews;
  const [mine, setMine] = useState<Mine | null>(null);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [fit, setFit] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!ready || !user) return;
    supabaseBrowser().rpc("my_review", { p_product: productUuid }).then(({ data }) => {
      const m = data as Mine | null;
      if (!m) return;
      setMine(m);
      if (m.review) { setRating(m.review.rating); setFit(m.review.fit); setComment(m.review.comment ?? ""); }
      if (typeof window !== "undefined" && window.location.hash === "#write-review" && m.eligible) setOpen(true);
    }, () => {});
  }, [ready, user, productUuid]);

  if (!ready) return null;
  if (!user) {
    return <p className="fine-print review-cta"><Link href={`/login?next=${encodeURIComponent(`/shoes/${slug}#write-review`)}`}>{r.signIn}</Link></p>;
  }
  if (!mine) return null;
  if (!mine.eligible) return <p className="fine-print review-cta">{r.notYet}</p>;

  const status = sent ? "pending" : mine.review?.status;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (rating < 1) { setMsg(r.pickRating); return; }
    setBusy(true); setMsg("");
    const { error } = await supabaseBrowser().rpc("submit_review", { p_product: productUuid, p_rating: rating, p_fit: fit, p_comment: comment, p_locale: locale });
    setBusy(false);
    if (error) { setMsg(r.failed); return; }
    setSent(true); setOpen(false);
  }

  return (
    <div className="review-write" id="write-review">
      {status && <p className="notice" role="status">{sent ? r.sent : r[status]}</p>}
      {!open ? (
        <button type="button" className="btn btn-ghost" onClick={() => { setOpen(true); setMsg(""); }}>{mine.review || sent ? r.edit : r.write}</button>
      ) : (
        <form className="review-form" onSubmit={send}>
          <fieldset className="star-input">
            <legend>{r.rating}</legend>
            <div className="star-input-row">
              {[1, 2, 3, 4, 5].map(n => (
                <label key={n} className={n <= rating ? "on" : ""}>
                  <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} />
                  <svg viewBox="0 0 20 20" width="34" height="34" aria-hidden="true"><path d="M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.6 7.7l5.8-.8z" /></svg>
                  <span className="visually-hidden">{r.rate(n)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="fit-input">
            <legend>{r.fitTitle}</legend>
            <div className="chip-row">
              {FITS.map(f => (
                <label key={f} className="chip">
                  <input type="radio" name="fit" value={f} checked={fit === f} onChange={() => setFit(f)} />
                  <span>{r.fit[f]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field">
            <span>{r.comment}</span>
            <textarea rows={4} maxLength={1000} value={comment} onChange={e => setComment(e.target.value)} aria-describedby="review-hint" />
            <span id="review-hint" className="fine-print">{r.commentHint}</span>
          </label>
          <p className="pd-error" aria-live="polite">{msg}</p>
          <button className="btn btn-primary" disabled={busy} aria-busy={busy}>{busy ? r.sending : r.send}</button>
        </form>
      )}
    </div>
  );
}
