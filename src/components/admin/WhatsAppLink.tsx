"use client";

import { logWhatsapp } from "@/app/admin/orders/[number]/actions";

/** Opens WhatsApp with the message written, and notes it on the order's history. */
export default function WhatsAppLink({ href, order, kind, children, className = "btn btn-ghost btn-small" }: {
  href: string; order?: string; kind: "confirm" | "shipped" | "credit" | "other"; children: React.ReactNode; className?: string;
}) {
  return (
    <a className={className} href={href} target="_blank" rel="noopener noreferrer"
      onClick={() => { if (order) logWhatsapp(order, kind).catch(() => {}); }}>
      {children}
    </a>
  );
}
