import { fail, startSession, verifyPin } from "../../../lib/server/auth";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const pin = body?.pin;
  if (typeof pin !== "string" || !/^\d{6}$/.test(pin)) return fail(400, "PIN harus 6 angka");
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  const role = await verifyPin(pin, ip);
  if (role === "locked") return fail(429, "Terlalu banyak percobaan. Coba lagi dalam 5 menit.");
  if (!role) return fail(401, "PIN salah");
  await startSession(role);
  return Response.json({ role });
}
