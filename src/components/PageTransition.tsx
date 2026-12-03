"use client";

import { ViewTransition } from "react";
import { usePathname } from "next/navigation";

/*
 * Each page fades and rises in as the old one fades out. Language switches
 * crossfade the whole page instead. Other updates (filters, bag changes) don't animate here.
 */
export default function PageTransition({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <ViewTransition key={path} enter="page-in" exit="page-out" update={{ lang: "lang-swap", default: "none" }} default="none">
      <div className="vt-page">{children}</div>
    </ViewTransition>
  );
}
