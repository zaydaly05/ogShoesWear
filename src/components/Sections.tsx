import Image from "next/image";
import { STORE } from "@/lib/config";
import { formatMoney } from "@/lib/format";

export function Promises() {
  return (
    <section className="promise" aria-labelledby="promise-title">
      <div className="promise-inner">
        <h2 id="promise-title" className="sticker-type sticker-light" data-text="Order easy. Wear easy.">Order easy. Wear easy.</h2>
        <ul className="promise-list">
          <li>
            <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M4 14h24v20H4zM28 20h9l7 7v7H28z" /><circle cx="13" cy="36" r="4" /><circle cx="36" cy="36" r="4" /></svg>
            <h3>Fast delivery</h3>
            <p>Orders ship within 24 hours and arrive in 2 to 4 working days. Delivery is free over {formatMoney(STORE.freeShippingOver)}.</p>
          </li>
          <li>
            <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 18a15 15 0 1 1-2 12" /><path d="M4 12v8h8" /></svg>
            <h3>Free 14-day returns</h3>
            <p>If the fit is off, send them back unworn within 14 days for an exchange or a full refund.</p>
          </li>
          <li>
            <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="12" width="38" height="24" rx="4" /><path d="M5 20h38M11 29h8" /></svg>
            <h3>Pay your way</h3>
            <p>Pay by card or mobile wallet through Kashier, or pay in cash when your shoes arrive.</p>
          </li>
          <li>
            <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 8 10v12c0 10 7 18 16 22 9-4 16-12 16-22V10z" /><path d="m17 24 5 5 9-10" /></svg>
            <h3>Checked by hand</h3>
            <p>Every pair is inspected before it&apos;s packed, so it reaches you clean, boxed and ready to wear.</p>
          </li>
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

export function SizeGuide({ asPage = false }: { asPage?: boolean }) {
  const H = asPage ? "h1" : "h2";
  return (
    <section className="sizes" id="sizes" aria-labelledby="sizes-title">
      <div className="sizes-copy">
        <H id="sizes-title">Size guide</H>
        <p>Our shoes fit true to size. If you&apos;re between two sizes, take the larger one.</p>
        <h3>Measure your foot at home</h3>
        <ol className="measure-steps">
          <li>Stand on a sheet of paper with your heel against a wall.</li>
          <li>Mark the tip of your longest toe on the paper.</li>
          <li>Measure from the wall to the mark in centimetres.</li>
          <li>Find that length in the table to get your size.</li>
        </ol>
      </div>
      <div className="table-wrap" tabIndex={0} aria-label="Size conversion table">
        <table className="size-table">
          <caption className="visually-hidden">Shoe size conversion</caption>
          <thead><tr><th scope="col">EU</th><th scope="col">UK</th><th scope="col">US men</th><th scope="col">US women</th><th scope="col">Foot length</th></tr></thead>
          <tbody>{SIZE_ROWS.map(r => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td><td>{r[4]} cm</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

export function About({ asPage = false }: { asPage?: boolean }) {
  const H = asPage ? "h1" : "h2";
  return (
    <section className="about" aria-labelledby="about-title">
      <Image className="about-logo" src="/assets/logo-400.png" alt="OG Shoeswear logo" width={320} height={297} />
      <div className="about-copy">
        <H id="about-title">From Osama Ghanem</H>
        <p>OG started with a simple idea: good shoes shouldn&apos;t be hard to find or hard to buy. I pick every model in this shop myself, and I only stock pairs I&apos;d wear.</p>
        <p>If you have a question about a size, a colour or your order, message us. A real person will answer.</p>
        <p className="signature">Osama Ghanem, founder</p>
      </div>
    </section>
  );
}

export function Faq({ asPage = false }: { asPage?: boolean }) {
  const H = asPage ? "h1" : "h2";
  const items: [string, React.ReactNode][] = [
    ["How long does delivery take?", "We deliver to all 27 governorates in Egypt. Orders ship within 24 hours on working days and most arrive in 2 to 4 working days. We'll call or message you before the courier comes."],
    ["How do I pay?", "Choose cash on delivery and pay the courier when your shoes arrive, or pay by card at checkout. All prices are in Egyptian pounds (EGP)."],
    ["Can I return or exchange a pair?", "Yes. Send shoes back unworn, in their original box, within 14 days of delivery. We'll exchange the size or refund you in full."],
    ["Are the shoes true to size?", <>Yes. Check the <a href="/size-guide">size guide</a>, and if you&apos;re between sizes, take the larger one.</>],
    ["What happens after I order?", "We call or message you to confirm, pack your pair and hand it to the courier. If you ordered while signed in, you can follow each step under My account."],
    ["Do I need an account?", <>No. You can order as a guest. <a href="/login">Signing in with Google</a> saves your address and lets you track your orders and saved shoes on any device.</>],
    ["How do I contact you?", <>Email <a href={`mailto:${STORE.email}`}>{STORE.email}</a> or message us on Instagram. We reply within one working day.</>]
  ];
  return (
    <section className="faq" id="help" aria-labelledby="faq-title">
      <H id="faq-title">{asPage ? "Help and questions" : "Questions"}</H>
      <div className="faq-list">
        {items.map(([q, a]) => (
          <details key={q}><summary>{q}</summary><p>{a}</p></details>
        ))}
      </div>
    </section>
  );
}
