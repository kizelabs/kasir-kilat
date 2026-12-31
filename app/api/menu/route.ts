import { fail, sessionRole } from "../../../lib/server/auth";
import { pool } from "../../../lib/server/db";
import { publishRealtimeEvent } from "../../../lib/server/realtime";
import { validMenuItem } from "../../../lib/server/validate";

export async function GET() {
  if (!(await sessionRole())) return fail(401, "Belum masuk");
  const { rows } = await pool().query(
    `select id, kind, category, name, variant, detail, price, has_options as "hasOptions", star, active, sort
     from menu_items order by sort, name`,
  );
  return Response.json({ items: rows });
}

export async function PUT(request: Request) {
  const role = await sessionRole();
  if (!role) return fail(401, "Belum masuk");
  if (role !== "owner") return fail(403, "Hanya pemilik yang bisa mengubah menu");
  const item = (await request.json().catch(() => null))?.item;
  if (!validMenuItem(item)) return fail(400, "Data menu tidak lengkap atau tidak valid");
  await pool().query(
    `insert into menu_items (id, kind, category, name, variant, detail, price, has_options, star, active, sort)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     on conflict (id) do update set kind = $2, category = $3, name = $4, variant = $5, detail = $6, price = $7,
       has_options = $8, star = $9, active = $10, sort = $11`,
    [item.id, item.kind, item.category, item.name, item.variant, item.detail, item.price, item.hasOptions, item.star, item.active, item.sort],
  );
  await publishRealtimeEvent("menu:updated");
  return Response.json({});
}

export async function DELETE(request: Request) {
  const role = await sessionRole();
  if (!role) return fail(401, "Belum masuk");
  if (role !== "owner") return fail(403, "Hanya pemilik yang bisa menghapus menu");
  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  const category = typeof body?.category === "string" ? body.category.trim() : "";

  if (id && id.length <= 60) {
    const { rowCount } = await pool().query("delete from menu_items where id = $1", [id]);
    if (rowCount) await publishRealtimeEvent("menu:updated");
    return Response.json({ deleted: rowCount ?? 0 });
  }
  if (category && category.length <= 40) {
    const { rowCount } = await pool().query("delete from menu_items where kind = 'item' and category = $1", [category]);
    if (rowCount) await publishRealtimeEvent("menu:updated");
    return Response.json({ deleted: rowCount ?? 0 });
  }
  return fail(400, "Pilih menu atau kategori yang akan dihapus");
}
