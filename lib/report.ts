import { lineTotal, optionText } from "./calc.ts";
import type { Sale } from "./types.ts";

export function summarize(sales: Sale[]) {
  const valid = sales.filter((s) => !s.voidedAt);
  const sum = (list: Sale[]) => list.reduce((total, s) => total + s.total, 0);
  const items = new Map<string, { name: string; qty: number; total: number }>();
  for (const sale of valid) {
    for (const line of sale.lines) {
      const name = `${line.name} ${line.detail}`.trim();
      const key = `${line.itemId}|${name}`;
      const item = items.get(key) ?? { name, qty: 0, total: 0 };
      item.qty += line.qty;
      item.total += lineTotal(line);
      items.set(key, item);
    }
  }
  return {
    revenue: sum(valid),
    count: valid.length,
    cash: sum(valid.filter((s) => s.method === "cash")),
    qris: sum(valid.filter((s) => s.method === "qris")),
    discount: valid.reduce((total, s) => total + s.discount, 0),
    voided: sales.length - valid.length,
    best: [...items.values()].sort((a, b) => b.qty - a.qty || b.total - a.total),
  };
}

export const HEADERS = [
  "No Nota", "No Panggilan", "Tanggal", "Jam", "Jenis", "Pelanggan", "Item", "Subtotal", "Diskon", "Total",
  "Metode", "Dibayar", "Kembalian", "Status", "Alasan batal",
];

export function reportRows(sales: Sale[]): (string | number)[][] {
  return sales.map((s) => {
    const date = new Date(s.createdAt);
    return [
      s.number,
      s.queue,
      date.toLocaleDateString("id-ID"),
      date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
      s.orderType === "dine_in" ? "Makan di tempat" : "Bawa pulang",
      s.customer,
      s.lines
        .map((l) => `${l.qty}x ${l.name} ${l.detail} ${optionText(l) ? `(${optionText(l)})` : ""}`.replace(/\s+/g, " ").trim())
        .join("; "),
      s.subtotal,
      s.discount,
      s.total,
      s.method === "cash" ? "Tunai" : "QRIS",
      s.paid,
      s.change,
      s.voidedAt ? "Batal" : "Selesai",
      s.voidReason,
    ];
  });
}

export function sheetData(sales: Sale[]) {
  const header = HEADERS.map((value) => ({ value, fontWeight: "bold" as const }));
  const body = reportRows(sales).map((row) =>
    row.map((value) => (typeof value === "number" ? { type: Number, value } : { type: String, value })),
  );
  return [header, ...body];
}
