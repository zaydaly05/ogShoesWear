"use client";

import { useEffect, useRef } from "react";
import { CloseIcon } from "./Icons";

/** Side panel built on <dialog> so focus trapping and Escape come from the browser. */
export default function Drawer({ open, onClose, title, closeLabel, children, footer }: {
  open: boolean; onClose: () => void; title: string; closeLabel: string; children: React.ReactNode; footer?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} className="drawer" aria-label={title} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}>
      <div className="drawer-inner">
        <div className="drawer-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label={closeLabel}><CloseIcon /></button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer}
      </div>
    </dialog>
  );
}
