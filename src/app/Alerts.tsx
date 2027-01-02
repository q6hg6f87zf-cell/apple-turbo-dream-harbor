import { useCallback, useEffect, useState } from "react";
import { alerts, isPractice } from "./api";

/** Whether this phone or computer rings for the site, and the way to change that. It's the same switch wherever it's shown. */
export function useAlerts(onOn?: () => void): { /** Null till we know. */ on: boolean | null; /** What went wrong, or what they have to do first. */ note: string; flip(want: boolean): Promise<void> } {
  const [on, setOn] = useState<boolean | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!navigator.serviceWorker) return setOn(false);
    void navigator.serviceWorker.getRegistration("/holler.js").then(async (r) => setOn(Boolean(await r?.pushManager?.getSubscription()))).catch(() => setOn(false));
  }, []);
  const flip = useCallback(async (want: boolean) => {
    setNote("");
    const apple = /iPhone|iPad/.test(navigator.userAgent);
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      return setNote(apple ? "On iPhone and iPad, add this site to your Home Screen first (Share, then Add to Home Screen). Open it from there and flip this again." : "This browser can't take alerts, partner. Try Chrome, Edge, Firefox or Safari.");
    if (isPractice()) return setNote("Alerts need the real site. This is the practice copy.");
    try {
      const reg = await navigator.serviceWorker.register("/holler.js");
      await navigator.serviceWorker.ready;
      const had = await reg.pushManager.getSubscription();
      if (!want) {
        if (had) {
          await alerts({ off: had.endpoint });
          await had.unsubscribe();
        }
        return setOn(false);
      }
      if ((await Notification.requestPermission()) !== "granted") return setNote("Your browser has alerts blocked for this site. Allow them in its settings, then try again.");
      const k = await alerts();
      if (!k.ok) throw new Error(k.error);
      const raw = atob(String(k.key).replace(/-/g, "+").replace(/_/g, "/"));
      const sub = had ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) }));
      const r = await alerts({ on: sub.toJSON() });
      if (!r.ok) throw new Error(r.error);
      setOn(true);
      onOn?.();
    } catch {
      setNote("That didn't take. Try again in a moment.");
    }
  }, [onOn]);
  return { on, note, flip };
}
