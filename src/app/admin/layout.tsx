import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | OG admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="admin" dir="ltr" lang="en">
      <nav className="admin-nav" aria-label="Admin">
        <ul>
          <li><Link href="/admin">Overview</Link></li>
          <li><Link href="/admin/orders">Orders</Link></li>
          <li><Link href="/admin/products">Products</Link></li>
          <li><Link href="/admin/products/new">Add a shoe</Link></li>
          <li><Link href="/admin/promos">Promo codes</Link></li>
          <li><Link href="/admin/delivery">Delivery fees</Link></li>
        </ul>
      </nav>
      <div className="admin-body">{children}</div>
    </div>
  );
}
