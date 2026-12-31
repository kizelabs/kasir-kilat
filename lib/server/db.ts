import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";

const shared = globalThis as typeof globalThis & { kasirPool?: Pool };

export function pool() {
  if (!shared.kasirPool) {
    shared.kasirPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 5000,
    });
    attachDatabasePool(shared.kasirPool);
  }
  return shared.kasirPool;
}
