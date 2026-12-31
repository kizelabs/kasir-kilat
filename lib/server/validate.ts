import { discountOf, subtotalOf } from "../calc.ts";
import type { MenuItem, Sale } from "../types.ts";

const isText = (v: unknown, max: number, min = 0): v is string =>
  typeof v === "string" && v.length >= min && v.length <= max;
const isInt = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isTextList = (v: unknown) => Array.isArray(v) && v.length <= 20 && v.every((s) => isText(s, 60, 1));
const isDate = (v: unknown) => isText(v, 40, 1) && !Number.isNaN(Date.parse(v));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validSale(s: any): s is Sale {
  if (!s || typeof s.id !== "string" || !UUID.test(s.id)) return false;
  if (!isText(s.number, 40, 1) || !isDate(s.createdAt) || !isText(s.customer, 60)) return false;
  if (!isInt(s.queue, 1, 100_000)) return false;
  if (!["dine_in", "take_away"].includes(s.orderType) || !["cash", "qris"].includes(s.method)) return false;
  if (!["rp", "percent"].includes(s.discountType) || typeof s.discountValue !== "number") return false;
  if (s.voidedAt !== null && !isDate(s.voidedAt)) return false;
  if (!isText(s.voidReason, 200)) return false;
  if (!Array.isArray(s.lines) || s.lines.length < 1 || s.lines.length > 100) return false;
  const linesOk = s.lines.every(
    (l: any) =>
      l &&
      isText(l.key, 2000) &&
      isText(l.itemId, 60, 1) &&
      isText(l.name, 100, 1) &&
      isText(l.detail, 30) &&
      isInt(l.price, 0, 10_000_000) &&
      isInt(l.qty, 1, 999) &&
      isTextList(l.sauces) &&
      isTextList(l.toppings) &&
      Array.isArray(l.addons) &&
      l.addons.length <= 20 &&
      l.addons.every((a: any) => a && isText(a.name, 60, 1) && isInt(a.price, 0, 10_000_000) && isInt(a.qty, 1, 99)),
  );
  if (!linesOk) return false;
  const subtotal = subtotalOf(s.lines);
  const discount = discountOf(subtotal, s.discountType, s.discountValue);
  return (
    s.subtotal === subtotal &&
    s.discount === discount &&
    s.total === subtotal - discount &&
    isInt(s.paid, s.total, 1_000_000_000) &&
    s.change === s.paid - s.total &&
    (s.method === "cash" || s.change === 0)
  );
}

export function validMenuItem(m: any): m is MenuItem {
  return (
    !!m &&
    isText(m.id, 60, 1) &&
    ["item", "sauce", "topping", "addon"].includes(m.kind) &&
    isText(m.category, 40) &&
    isText(m.name, 60, 1) &&
    isText(m.variant, 30) &&
    isText(m.detail, 30) &&
    isInt(m.price, 0, 10_000_000) &&
    isInt(m.sort, 0, 1_000_000) &&
    typeof m.hasOptions === "boolean" &&
    typeof m.star === "boolean" &&
    typeof m.active === "boolean"
  );
}
