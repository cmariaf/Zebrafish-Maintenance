"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing, Loader2, Share } from "lucide-react";
import { subscribePushAction, testPushAction, unsubscribePushAction } from "@/app/actions/account";
import { buttonClass } from "@/components/ui";

type Status = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function PushToggle({ publicKey }: { publicKey: string | null }) {
  const [status, setStatus] = useState<Status>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setStatus(isIOS() && !isStandalone() ? "ios-install" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setStatus("denied");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setStatus(sub ? "on" : "off");
    })().catch(() => setStatus("unsupported"));
  }, []);

  if (!publicKey)
    return <p className="text-sm text-slate-500">Push notifications are not set up on this server yet. An admin needs to add VAPID keys (see the README).</p>;

  async function enable() {
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(publicKey!) }));
      const res = await subscribePushAction(sub.toJSON());
      if (!res.ok) throw new Error(res.error);
      setStatus("on");
      setMessage({ ok: true, text: "Notifications are on for this device." });
    } catch (e) {
      const detail = (e as Error).message;
      setMessage({
        ok: false,
        text: `Notifications could not be turned on for this device.${detail ? ` (Your browser said: ${detail})` : ""} Check that notifications are allowed for this site, then try again.`,
      });
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await unsubscribePushAction(sub.endpoint);
        await sub.unsubscribe();
      }
      setStatus("off");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    const res = await testPushAction();
    setMessage({ ok: !!res.ok, text: res.ok ? res.message ?? "Sent." : res.error ?? "Failed." });
    setBusy(false);
  }

  if (status === "loading") return <Loader2 className="h-5 w-5 animate-spin text-slate-400" />;
  if (status === "unsupported")
    return <p className="text-sm text-slate-500">This browser doesn&apos;t support push notifications. Try Chrome, Edge, Firefox or Safari.</p>;
  if (status === "ios-install")
    return (
      <div className="rounded-xl bg-brand-50 p-4 text-sm text-brand-900">
        <p className="font-medium">On iPhone or iPad, add the app to your Home Screen first:</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>
            Tap the Share button <Share className="inline h-4 w-4" /> in Safari.
          </li>
          <li>Choose “Add to Home Screen”.</li>
          <li>Open the app from your Home Screen and come back to this page.</li>
        </ol>
      </div>
    );
  if (status === "denied")
    return (
      <p className="text-sm text-slate-600">
        Notifications are blocked for this site. Allow them in your browser&apos;s site settings, then reload this page.
      </p>
    );

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {status === "on" ? (
          <>
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700">
              <BellRing className="h-4 w-4" /> On for this device
            </span>
            <button type="button" onClick={test} disabled={busy} className={buttonClass("secondary", "sm")}>
              Send test
            </button>
            <button type="button" onClick={disable} disabled={busy} className={buttonClass("ghost", "sm")}>
              <BellOff className="h-4 w-4" /> Turn off
            </button>
          </>
        ) : (
          <button type="button" onClick={enable} disabled={busy} className={buttonClass("primary")}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />} Turn on notifications
          </button>
        )}
      </div>
      {message && <p className={`mt-2 text-sm ${message.ok ? "text-emerald-700" : "text-rose-600"}`}>{message.text}</p>}
    </div>
  );
}
