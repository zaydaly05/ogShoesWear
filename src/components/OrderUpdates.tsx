"use client";

import { useEffect, useState } from "react";
import { useI18n } from "./I18nProvider";
import { currentSubscription, pushSupport, subscribeThisDevice } from "@/lib/push-client";

type State = "checking" | "off" | "on" | "busy" | "ios" | "blocked" | "unsupported" | "failed";

/** Lets a signed-in customer get confirmed / shipped / delivered notifications on this phone (free Web Push). */
export default function OrderUpdates() {
  const { t, locale } = useI18n();
  const u = t.updates;
  const [state, setState] = useState<State>("checking");

  // Already allowed on this phone: save it for this account (and language) quietly.
  useEffect(() => {
    (async () => {
      const support = pushSupport();
      if (support !== "ok") { setState(support === "ios" ? "ios" : support === "blocked" ? "blocked" : "unsupported"); return; }
      if (Notification.permission === "granted" && await currentSubscription()) {
        await subscribeThisDevice("push_subscribe", locale);
        setState("on");
      } else setState("off");
    })().catch(() => setState("off"));
  }, [locale]);

  async function turnOn() {
    setState("busy");
    try {
      const r = await subscribeThisDevice("push_subscribe", locale);
      setState(r === "ok" ? "on" : r === "denied" ? "blocked" : "off");
    } catch { setState("failed"); }
  }

  if (state === "checking" || state === "unsupported") return null;
  if (state === "on") return <p className="updates-box on" role="status">{u.on}</p>;
  return (
    <div className="updates-box">
      {state === "ios" || state === "blocked" ? <p>{state === "ios" ? u.ios : u.blocked}</p> : (
        <>
          <button type="button" className="btn btn-ghost" onClick={turnOn} disabled={state === "busy"} aria-busy={state === "busy"}>{u.button}</button>
          <p className="fine-print">{state === "failed" ? u.failed : u.why}</p>
        </>
      )}
    </div>
  );
}
