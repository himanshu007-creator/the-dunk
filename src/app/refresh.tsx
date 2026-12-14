"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * ponytail: polls the ledger instead of subscribing to Realtime. A run takes
 * minutes and the page only has to show where it got to; the live contraption
 * replaces this later. Stops once the run has settled.
 */
export function Refresh({ everyMs = 2500, stop = false }: { everyMs?: number; stop?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (stop) return;
    const t = setInterval(() => router.refresh(), everyMs);
    return () => clearInterval(t);
  }, [router, everyMs, stop]);
  return null;
}
