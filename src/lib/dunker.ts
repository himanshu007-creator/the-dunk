import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";

/**
 * A stable identity per browser, so Day 6's "one biscuit per customer" is a
 * real constraint and not decoration. Only Server Actions may write cookies,
 * so a render that has no cookie yet gets an ephemeral id instead of throwing.
 */
export async function dunkerId(): Promise<string> {
  const jar = await cookies();
  const existing = jar.get("dunker")?.value;
  if (existing) return existing;

  const id = `dunker_${randomUUID().slice(0, 8)}`;
  try {
    jar.set("dunker", id, { maxAge: 60 * 60 * 24 * 365, sameSite: "lax", path: "/" });
  } catch {
    // ponytail: render context, not an action. The id still works for this request.
  }
  return id;
}
