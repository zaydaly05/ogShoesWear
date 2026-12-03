import Link from "next/link";
import { STORE } from "@/lib/config";
import { getI18n } from "@/lib/i18n-server";
import { POLICY_UPDATED, getPolicy, type PolicyKey } from "@/lib/policies";

/** Turns {email}, {free} and [[/path|label]] in policy text into links and amounts. */
function rich(text: string, free: string) {
  const parts = text.replace("{free}", free).split(/(\{email\}|\[\[[^\]]+\]\])/);
  return parts.map((part, i) => {
    if (part === "{email}") return <a key={i} href={`mailto:${STORE.email}`} dir="ltr">{STORE.email}</a>;
    const m = part.match(/^\[\[([^|]+)\|([^\]]+)\]\]$/);
    if (m) return <Link key={i} href={m[1]}>{m[2]}</Link>;
    return part;
  });
}

const OTHERS: PolicyKey[] = ["returns", "privacy", "terms"];

export default async function PolicyPage({ which }: { which: PolicyKey }) {
  const { t, locale, money, date } = await getI18n();
  const p = getPolicy(which, locale);
  const free = money(STORE.freeShippingOver);
  return (
    <article className="policy">
      <header className="policy-head">
        <h1>{p.title}</h1>
        <p className="policy-lede">{p.lede}</p>
        <p className="fine-print">{locale === "ar" ? "آخر تحديث: " : "Last updated "}{date(`${POLICY_UPDATED}T12:00:00+02:00`)}</p>
      </header>
      {p.sections.map(s => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          {s.p.map(para => <p key={para}>{rich(para, free)}</p>)}
        </section>
      ))}
      <nav className="policy-nav" aria-label={t.footer.legalNav}>
        {OTHERS.filter(k => k !== which).map(k => (
          <Link key={k} className="btn btn-ghost btn-small" href={`/${k}`}>{getPolicy(k, locale).title}</Link>
        ))}
      </nav>
    </article>
  );
}
