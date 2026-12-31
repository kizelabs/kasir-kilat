import type { Line, Sale } from "./types.ts";

export const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");

export const shortPrice = (n: number) => (n && n % 1000 === 0 ? `${n / 1000}K` : rupiah(n));

export const unitPrice = (line: Line) =>
  line.price + line.addons.reduce((sum, a) => sum + a.price * a.qty, 0);

export const lineTotal = (line: Line) => unitPrice(line) * line.qty;

export const subtotalOf = (lines: Line[]) => lines.reduce((sum, l) => sum + lineTotal(l), 0);

export function discountOf(subtotal: number, type: Sale["discountType"], value: number) {
  if (!(value > 0)) return 0;
  const raw = type === "percent" ? (subtotal * Math.min(value, 100)) / 100 : value;
  return Math.min(Math.round(raw), subtotal);
}

export function cashSuggestions(total: number) {
  const up = (step: number) => Math.ceil(total / step) * step;
  return [...new Set([up(10000), up(20000), up(50000), up(100000), 200000])]
    .filter((v) => v > total)
    .sort((a, b) => a - b)
    .slice(0, 4);
}

export const optionText = (line: Line) =>
  [
    line.sauces.join(" + "),
    line.toppings.join(", "),
    ...line.addons.map((a) => `${a.name} x${a.qty}`),
  ]
    .filter(Boolean)
    .join(" | ");
