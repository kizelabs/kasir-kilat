import type { PrintStatus } from "../history";
import type { LocalSale, MenuItem, Role, Sale } from "../types";

const KEYS = {
  sales: "kasir.sales",
  menu: "kasir.menu",
  role: "kasir.role",
  device: "kasir.device",
  counter: "kasir.counter",
  printed: "kasir.printed",
  menuView: "kasir.menuView",
};
const KEEP_DAYS = 14;

export type MenuView = "list" | "grid";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

export const getRole = () => read<Role | null>(KEYS.role, null);
export const setRole = (role: Role | null) => write(KEYS.role, role);
export const getMenu = () => read<MenuItem[]>(KEYS.menu, []);
export const setMenu = (items: MenuItem[]) => write(KEYS.menu, items);
export const getMenuView = (): MenuView => (read<string>(KEYS.menuView, "list") === "grid" ? "grid" : "list");
export const setMenuView = (view: MenuView) => write(KEYS.menuView, view);
export const getSales = () => read<LocalSale[]>(KEYS.sales, []);
export const pendingCount = () => getSales().filter((s) => s.pending).length;
export const getPrinted = () => read<Record<string, PrintStatus>>(KEYS.printed, {});

export function markPrinted(saleId: string, kind: "nota" | "dapur") {
  const now = Date.now();
  const limit = now - KEEP_DAYS * 86400000;
  const current = getPrinted();
  const next: Record<string, PrintStatus> = {};
  for (const [id, entry] of Object.entries(current)) {
    if (!entry.at || entry.at > limit) next[id] = entry;
  }
  next[saleId] = { ...next[saleId], [kind]: true, at: now };
  write(KEYS.printed, next);
  window.dispatchEvent(new Event("kasir:printed"));
}

function setSales(sales: LocalSale[]) {
  const limit = Date.now() - KEEP_DAYS * 86400000;
  write(KEYS.sales, sales.filter((s) => s.pending || Date.parse(s.createdAt) > limit));
  window.dispatchEvent(new Event("kasir:sales"));
}

export function saveSale(sale: Sale) {
  const rest = getSales().filter((s) => s.id !== sale.id);
  setSales([{ ...sale, pending: true }, ...rest]);
}

// Numbers must stay unique while offline, so each device gets its own two-letter code.
// The call number is the daily count alone, because one device takes all the orders.
export function nextNumber(now: Date) {
  let device = read<string>(KEYS.device, "");
  if (!device) {
    const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    device = Array.from(crypto.getRandomValues(new Uint8Array(2)), (n) => letters[n % letters.length]).join("");
    write(KEYS.device, device);
  }
  const pad = (n: number, size = 2) => String(n).padStart(size, "0");
  const day = `${pad(now.getFullYear() % 100)}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const last = read<{ day: string; n: number }>(KEYS.counter, { day, n: 0 });
  const n = last.day === day ? last.n + 1 : 1;
  write(KEYS.counter, { day, n });
  return { number: `${day}-${device}-${pad(n, 3)}`, queue: n };
}

export type SyncResult = "ok" | "offline" | "unauthorized" | "rejected";
let running: Promise<SyncResult> | null = null;

export function sync(): Promise<SyncResult> {
  running ??= push().finally(() => (running = null));
  return running;
}

async function push(): Promise<SyncResult> {
  const tried = new Set<string>();
  let result: SyncResult = "ok";
  for (;;) {
    const batch = getSales().filter((s) => s.pending && !tried.has(s.id)).slice(0, 100);
    if (!batch.length) return result;
    batch.forEach((s) => tried.add(s.id));
    try {
      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sales: batch.map(({ pending, ...sale }) => sale) }),
      });
      if (response.status === 401) return "unauthorized";
      if (!response.ok) return "offline";
      const { saved, rejected } = (await response.json()) as { saved: string[]; rejected: string[] };
      if (rejected.length) result = "rejected";
      const sent = new Map(batch.map((s) => [s.id, s.voidedAt]));
      // A sale voided while the request was in flight has to be sent again.
      setSales(
        getSales().map((s) =>
          saved.includes(s.id) && s.voidedAt === sent.get(s.id) ? { ...s, pending: false } : s,
        ),
      );
    } catch {
      return "offline";
    }
  }
}
