"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { cookieBehindName, loadName, saveName } from "@/app/witness/name";

/**
 * Copies a pre-existing name out of localStorage and into the cookie, once.
 *
 * Everyone who judged before this page existed has their name in
 * localStorage and nothing in a cookie, and this page is rendered on the
 * server, where only the cookie is visible. Without this they would be told
 * they have never ruled on anything -- which for the eleven people who have
 * actually used the bench is both wrong and the exact thing they came to
 * look at.
 *
 * Runs at most once per load and only when there is genuinely a gap, so the
 * normal visit does no work and triggers no refresh.
 */
export function HealName() {
  const router = useRouter();

  useEffect(() => {
    if (!cookieBehindName()) return;
    // saveName writes both, so this is the copy: same value, both places.
    saveName(loadName());
    router.refresh();
  }, [router]);

  return null;
}
