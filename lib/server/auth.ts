import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { Role } from "../types";
import { pool } from "./db";

const COOKIE = "kasir_session";
const DAYS = 30;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function verifyPin(pin: string, ip: string): Promise<Role | "locked" | null> {
  const db = pool();
  await db.query("delete from login_attempts where at < now() - interval '1 hour'");
  // Count this attempt before checking it, so parallel guesses cannot slip past the limit.
  await db.query("insert into login_attempts (ip) values ($1)", [ip]);
  const { rows } = await db.query(
    `select count(*) filter (where ip = $1 and at > now() - interval '5 minutes')::int as mine,
            count(*)::int as everyone
     from login_attempts`,
    [ip],
  );
  if (rows[0].mine > 5 || rows[0].everyone > 100) return "locked";

  const pins = await db.query("select role, salt, hash from app_pins");
  for (const row of pins.rows) {
    const given = scryptSync(pin, row.salt, 32);
    if (timingSafeEqual(given, Buffer.from(row.hash, "hex"))) {
      await db.query("delete from login_attempts where ip = $1", [ip]);
      return row.role as Role;
    }
  }
  return null;
}

export async function startSession(role: Role) {
  const token = randomBytes(32).toString("base64url");
  await pool().query("delete from sessions where expires_at < now()");
  await pool().query(
    `insert into sessions (token_hash, role, expires_at) values ($1, $2, now() + interval '${DAYS} days')`,
    [sha256(token), role],
  );
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DAYS * 86400,
  });
}

export async function sessionRole(): Promise<Role | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const { rows } = await pool().query(
    "select role from sessions where token_hash = $1 and expires_at > now()",
    [sha256(token)],
  );
  return rows[0]?.role ?? null;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await pool().query("delete from sessions where token_hash = $1", [sha256(token)]);
  jar.delete(COOKIE);
}

export const fail = (status: number, error: string) => Response.json({ error }, { status });
