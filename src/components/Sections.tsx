import Image from "next/image";
import Link from "next/link";
import { STORE } from "@/lib/config";
import { getI18n } from "@/lib/i18n-server";

const PROMISE_ICONS = [
  <svg key="d" viewBox="0 0 48 48" aria-hidden="true"><path d="M4 14h24v20H4zM28 20h9l7 7v7H28z" /><circle cx="13" cy="36" r="4" /><circle cx="36" cy="36" r="4" /></svg>,
  <svg key="r" viewBox="0 0 48 48" aria-hidden="true"><path d="M10 18a15 15 0 1 1-2 12" /><path d="M4 12v8h8" /></svg>,
  <svg key="p" viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="12" width="38" height="24" rx="4" /><path d="M5 20h38M11 29h8" /></svg>,
  <svg key="c" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 8 10v12c0 10 7 18 16 22 9-4 16-12 16-22V10z" /><path d="m17 24 5 5 9-10" /></svg>
];

export async function Promises() {
  const { t, money } = await getI18n();
  return (
    <section className="promise" aria-labelledby="promise-title">
      <div className="promise-inner">
        <h2 id="promise-title" className="sticker-type sticker-light" data-text={t.promise.title}>{t.promise.title}</h2>
        <ul className="promise-list">
          {t.promise.items(money(STORE.freeShippingOver)).map(([h, p], i) => (
            <li key={h}>{PROMISE_ICONS[i]}<h3>{h}</h3><p>{p}</p></li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const SIZE_ROWS = [
  [36, 3.5, 4.5, 5.5, 22.5], [37, 4, 5, 6.5, 23.5], [38, 5, 6, 7, 24], [39, 6, 7, 8, 24.5],
  [40, 6.5, 7.5, 8.5, 25], [41, 7, 8, 9.5, 26], [42, 8, 9, 10, 26.5], [43, 9, 10, 11, 27.5],
  [44, 9.5, 10.5, 11.5, 28], [45, 10.5, 11.5, 12.5, 29], [46, 11, 12, 13, 29.5]
];

export async function SizeGuide({ asPage = false }: { asPage?: boolean }) {
  const { t } = await getI18n();
  const s = t.sizes;
  const H = asPage ? "h1" : "h2";
  return (
    <section className="sizes" id="sizes" aria-labelledby="sizes-title">
      <div className="sizes-copy">
        <H id="sizes-title">{s.title}</H>
        <p>{s.fit}</p>
        <h3>{s.measure}</h3>
        <ol className="measure-steps">{s.steps.map(step => <li key={step}>{step}</li>)}</ol>
      </div>
      <div className="table-wrap" tabIndex={0} aria-label={s.tableLabel}>
        <table className="size-table">
          <caption className="visually-hidden">{s.caption}</caption>
          <thead><tr>{s.cols.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{SIZE_ROWS.map(r => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td><td>{r[4]} {s.cm}</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

export async function About({ asPage = false }: { asPage?: boolean }) {
  const { t } = await getI18n();
  const H = asPage ? "h1" : "h2";
  return (
    <section className="about" aria-labelledby="about-title">
      <Image className="about-logo" src="/assets/logo-400.png" alt={t.about.logoAlt} width={320} height={297} />
      <div className="about-copy">
        <H id="about-title">{t.about.title}</H>
        {t.about.paras.map(p => <p key={p}>{p}</p>)}
        <p className="signature">{t.about.signature}</p>
      </div>
    </section>
  );
}

/** Puts a mailto link around the store email wherever it appears in a sentence. */
function withEmail(text: string) {
  const [before, ...rest] = text.split(STORE.email);
  if (!rest.length) return text;
  return <>{before}<a href={`mailto:${STORE.email}`} dir="ltr">{STORE.email}</a>{rest.join(STORE.email)}</>;
}

export async function Faq({ asPage = false }: { asPage?: boolean }) {
  const { t } = await getI18n();
  const H = asPage ? "h1" : "h2";
  return (
    <section className="faq" id="help" aria-labelledby="faq-title">
      <H id="faq-title">{asPage ? t.faq.pageTitle : t.faq.title}</H>
      <div className="faq-list">
        {t.faq.items(STORE.email).map(({ q, a, link }) => (
          <details key={q}>
            <summary>{q}</summary>
            <div className="faq-answer"><p>{withEmail(a)}{link && <> <Link href={link.href}>{link.label}</Link></>}</p></div>
          </details>
        ))}
      </div>
    </section>
  );
}
