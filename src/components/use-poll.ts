"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

/**
 * Fetches JSON from `url` now, every `ms` while the page is visible, when the
 * tab becomes visible again, and whenever `refresh()` is called.
 */
export function usePoll<T>(url: string | null, ms: number, initial: T) {
  const router = useRouter();
  const [data, setData] = useState<T>(initial);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (cancelled) return;
        if (res.status === 401) return router.replace("/login");
        if (res.ok) {
          const json = (await res.json()) as T;
          if (!cancelled) setData(json);
        }
      } catch {
        // Offline: keep the last data and try again next time.
      }
    };
    void load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), ms);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [url, ms, tick, router]);

  return { data, refresh };
}
