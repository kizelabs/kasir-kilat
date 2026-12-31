import { CASHIER_HISTORY_DAYS, isWithinCashierRange } from "../../../lib/history";
import { fail, sessionRole } from "../../../lib/server/auth";
import { pool } from "../../../lib/server/db";
import { publishRealtimeEvent } from "../../../lib/server/realtime";
import { validSale } from "../../../lib/server/validate";

export async function POST(request: Request) {
  const role = await sessionRole();
  if (!role) return fail(401, "Belum masuk");
  const sales = (await request.json().catch(() => null))?.sales;
  if (!Array.isArray(sales) || sales.length > 100) return fail(400, "Data transaksi tidak valid");

  const saved: string[] = [];
  const waiting: string[] = [];
  const rejected: string[] = [];
  for (const sale of sales) {
    if (!validSale(sale)) {
      if (typeof sale?.id === "string") rejected.push(sale.id);
      continue;
    }
    const { voidedAt, voidReason, ...data } = sale;
    const mayVoid = role === "owner";
    const { rows } = await pool().query(
      `insert into sales (id, number, created_at, total, method, data, voided_at, void_reason)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       on conflict (id) do update set
         voided_at = coalesce(sales.voided_at, excluded.voided_at),
         void_reason = case when sales.voided_at is null then excluded.void_reason else sales.void_reason end
       returning voided_at`,
      [sale.id, sale.number, sale.createdAt, sale.total, sale.method, data, mayVoid ? voidedAt : null, mayVoid ? voidReason : ""],
    );
    // A void made offline by the owner stays queued until an owner session can apply it.
    if (voidedAt && !rows[0].voided_at) waiting.push(sale.id);
    else saved.push(sale.id);
  }
  if (saved.length > 0) {
    await publishRealtimeEvent("sales:updated", { count: saved.length });
  }
  return Response.json({ saved, waiting, rejected });
}

export async function GET(request: Request) {
  const role = await sessionRole();
  if (!role) return fail(401, "Belum masuk");
  const params = new URL(request.url).searchParams;
  const from = Date.parse(params.get("from") ?? "");
  const to = Date.parse(params.get("to") ?? "");
  if (Number.isNaN(from) || Number.isNaN(to) || from >= to) return fail(400, "Rentang tanggal tidak valid");
  if (role !== "owner" && !isWithinCashierRange(from, to)) {
    return fail(403, `Kasir hanya bisa melihat riwayat ${CASHIER_HISTORY_DAYS} hari terakhir`);
  }
  const { rows } = await pool().query(
    `select data, voided_at, void_reason from sales
     where created_at >= $1 and created_at < $2 order by created_at desc`,
    [new Date(from), new Date(to)],
  );
  return Response.json({
    sales: rows.map((r) => ({
      ...r.data,
      voidedAt: r.voided_at ? r.voided_at.toISOString() : null,
      voidReason: r.void_reason,
    })),
  });
}
