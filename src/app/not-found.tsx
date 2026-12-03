import Link from "next/link";

export default function NotFound() {
  return (
    <section className="message-page">
      <h1 className="sticker-type" data-text="Lost a shoe?">Lost a shoe?</h1>
      <p>We couldn&apos;t find that page. It may have moved, or the link may be wrong.</p>
      <Link className="btn btn-primary" href="/#shop">Browse all shoes</Link>
    </section>
  );
}
