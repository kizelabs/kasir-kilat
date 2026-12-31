import { optionText } from "./calc.ts";
import type { Sale } from "./types.ts";

export const CASHIER_HISTORY_DAYS = 14;
const DAY_MS = 86_400_000;

export interface PrintStatus {
  nota?: boolean;
  dapur?: boolean;
  at?: number;
}

export type PrintFilter = "all" | "unprinted" | "kitchen";

export function isWithinCashierRange(fromMs: number, toMs: number, nowMs = Date.now()): boolean {
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs >= toMs) return false;
  const oldestAllowed = nowMs - (CASHIER_HISTORY_DAYS + 1) * DAY_MS;
  const maxSpan = (CASHIER_HISTORY_DAYS + 2) * DAY_MS;
  return fromMs >= oldestAllowed && toMs - fromMs <= maxSpan;
}

export function isUnprinted(sale: Sale, printed: Record<string, PrintStatus>): boolean {
  if (sale.voidedAt) return false;
  const status = printed[sale.id];
  return !status?.nota && !status?.dapur;
}

export function isKitchenUnprinted(sale: Sale, printed: Record<string, PrintStatus>): boolean {
  if (sale.voidedAt) return false;
  return !printed[sale.id]?.dapur;
}

export function matchesHistoryQuery(sale: Sale, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const qNoHash = q.startsWith("#") ? q.slice(1).trim() : q;
  if (qNoHash && String(sale.queue) === qNoHash) return true;
  if (qNoHash && `panggilan ${sale.queue}`.includes(qNoHash)) return true;
  if (sale.number.toLowerCase().includes(q)) return true;
  if (sale.customer.toLowerCase().includes(q)) return true;

  const orderLabel = sale.orderType === "dine_in" ? "dine in" : "take away";
  if (orderLabel.includes(q)) return true;

  const methodLabel = sale.method === "cash" ? "tunai" : "qris";
  if (methodLabel.includes(q)) return true;

  for (const line of sale.lines) {
    const text = `${line.name} ${line.detail} ${optionText(line)}`.toLowerCase();
    if (text.includes(q)) return true;
  }
  return false;
}

export function filterHistorySales(
  sales: Sale[],
  options: {
    query: string;
    printFilter: PrintFilter;
    printed: Record<string, PrintStatus>;
  },
): Sale[] {
  return sales.filter((sale) => {
    if (options.printFilter === "unprinted" && !isUnprinted(sale, options.printed)) return false;
    if (options.printFilter === "kitchen" && !isKitchenUnprinted(sale, options.printed)) return false;
    return matchesHistoryQuery(sale, options.query);
  });
}

export function totalPortions(sale: Sale): number {
  return sale.lines.reduce((sum, line) => sum + line.qty, 0);
}
