import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

type Db = ReturnType<typeof make>;

function make() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. The Apparatus requires a ledger.");
  return drizzle(neon(url), { schema });
}

let instance: Db | undefined;

/**
 * ponytail: lazy proxy rather than a module-level connection, so importing a
 * function does not require a database. Builds and function registration then
 * work without DATABASE_URL; only an actual query needs it. neon-http is
 * stateless, so there is no pool to keep warm.
 */
export const db = new Proxy({} as Db, {
  get(_t, prop, receiver) {
    instance ??= make();
    return Reflect.get(instance, prop, receiver);
  },
});

export { schema };
export * from "./schema";
