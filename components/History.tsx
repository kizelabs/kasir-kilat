"use client";
import { Icon } from "./Icon";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { optionText, rupiah } from "../lib/calc";
import { animateRowDropToBottom } from "../lib/client/motion";
import { REALTIME_SALES_EVENT } from "../lib/client/realtime";
import { getPrinted, getSales } from "../lib/client/store";
import {
  filterHistorySales,
  isKitchenUnprinted,
  isUnprinted,
  totalPortions,
  type PrintFilter,
  type PrintStatus,
} from "../lib/history";
import type { Sale } from "../lib/types";
import { caption, cardList, CategoryHeading, Choices, empty, price } from "./common";
import ReceiptDialog from "./ReceiptDialog";

const day = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const daysAgo = (n: number) => {
  const date = new Date();
  date.setDate(date.getDate() - n);
  return day(date);
};

type RangePreset = "today" | "yesterday" | "week";
const PAGE = 50;

function rangeDates(preset: RangePreset): [string, string] {
  if (preset === "yesterday") {
    const y = daysAgo(1);
    return [y, y];
  }
  if (preset === "week") return [daysAgo(6), daysAgo(0)];
  const today = daysAgo(0);
  return [today, today];
}

function dayHeading(key: string) {
  if (key === daysAgo(0)) return "Hari Ini";
  if (key === daysAgo(1)) return "Kemarin";
  return new Date(`${key}T00:00:00`).toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function localSalesForRange(preset: RangePreset): Sale[] | null {
  const [from, to] = rangeDates(preset);
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  end.setDate(end.getDate() + 1);
  const local = getSales()
    .filter((s) => Date.parse(s.createdAt) >= +start && Date.parse(s.createdAt) < +end)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return local.length ? local : null;
}

export default function History({ onExpired }: { onExpired: () => void }) {
  const [range, setRange] = useState<RangePreset>("today");
  const [query, setQuery] = useState("");
  const [printFilter, setPrintFilter] = useState<PrintFilter>("all");
  const [sales, setSales] = useState<Sale[] | null>(() => localSalesForRange("today"));
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<Sale | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [printed, setPrinted] = useState<Record<string, PrintStatus>>(() => getPrinted());
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set(getSales().filter((s) => s.pending).map((s) => s.id)));
  const latest = useRef(0);
  const initialMount = useRef(true);
  const cancelDrop = useRef<(() => void) | null>(null);

  useEffect(() => () => cancelDrop.current?.(), []);

  function openSaleFromRow(sale: Sale, rowEl: HTMLElement) {
    cancelDrop.current?.();
    cancelDrop.current = animateRowDropToBottom(rowEl, () => {
      cancelDrop.current = null;
      setSelected(sale);
    });
  }

  const load = useCallback(async (silent = false) => {
    const request = ++latest.current;
    if (!silent) setLoading(true);
    const [from, to] = rangeDates(range);
    const start = new Date(`${from}T00:00:00`);
    const end = new Date(`${to}T00:00:00`);
    end.setDate(end.getDate() + 1);
    const inRange = (s: Sale) => Date.parse(s.createdAt) >= +start && Date.parse(s.createdAt) < +end;
    const local = getSales();
    let list: Sale[];
    let message = "";
    try {
      const response = await fetch(`/api/transactions?from=${start.toISOString()}&to=${end.toISOString()}`);
      if (response.status === 401) return onExpired();
      if (!response.ok) throw new Error();
      const server: Sale[] = (await response.json()).sales;
      const byId = new Map(server.map((s) => [s.id, s]));
      for (const s of local) if (s.pending && inRange(s)) byId.set(s.id, s);
      list = [...byId.values()];
    } catch {
      list = local.filter(inRange);
      message = "Server tidak terjangkau. Riwayat ini hanya memuat transaksi di perangkat ini (14 hari terakhir).";
    }
    if (request !== latest.current) return;
    const sorted = list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    setPendingIds(new Set(local.filter((s) => s.pending).map((s) => s.id)));
    setPrinted(getPrinted());
    setSales(sorted);
    setSelected((prev) => (prev ? (sorted.find((s) => s.id === prev.id) ?? prev) : null));
    setNote(message);
    if (!silent) setLoading(false);
  }, [range, onExpired]);

  useEffect(() => {
    setShown(PAGE);
    if (initialMount.current) {
      initialMount.current = false;
      load(true);
      return;
    }
    setSales(null);
    load(false);
  }, [load]);

  useEffect(() => {
    let debounce: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = () => {
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => load(true), 250);
    };
    const onVisibility = () => {
      if (!document.hidden) scheduleRefresh();
    };
    const refreshPrinted = () => setPrinted(getPrinted());
    const refreshPending = () => setPendingIds(new Set(getSales().filter((s) => s.pending).map((s) => s.id)));
    window.addEventListener("kasir:printed", refreshPrinted);
    window.addEventListener("kasir:sales", refreshPending);
    window.addEventListener(REALTIME_SALES_EVENT, scheduleRefresh);
    window.addEventListener("online", scheduleRefresh);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (debounce) clearTimeout(debounce);
      window.removeEventListener("kasir:printed", refreshPrinted);
      window.removeEventListener("kasir:sales", refreshPending);
      window.removeEventListener(REALTIME_SALES_EVENT, scheduleRefresh);
      window.removeEventListener("online", scheduleRefresh);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load]);

  const allSales = sales ?? [];
  const unprintedCount = allSales.filter((s) => isUnprinted(s, printed)).length;
  const kitchenUnprintedCount = allSales.filter((s) => isKitchenUnprinted(s, printed)).length;
  const filtered = filterHistorySales(allSales, { query, printFilter, printed });

  const activeSales = filtered.filter((s) => !s.voidedAt);
  const activePortions = activeSales.reduce((sum, s) => sum + totalPortions(s), 0);
  const voidedCount = filtered.length - activeSales.length;

  const grouped = new Map<string, Sale[]>();
  for (const s of filtered.slice(0, shown)) {
    const key = day(new Date(s.createdAt));
    grouped.set(key, [...(grouped.get(key) ?? []), s]);
  }

  return (
    <div>
      <div data-tab-subheader className="border-b border-border bg-surface-subheader">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-3 tablet:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Choices
              label="Rentang riwayat"
              size="sm"
              value={range}
              options={[
                ["today", "Hari ini"],
                ["yesterday", "Kemarin"],
                ["week", "7 hari"],
              ]}
              onChange={(next) => {
                setRange(next);
                setShown(PAGE);
              }}
            />
            <Button variant="outline" size="sm" disabled={loading} onClick={() => load(false)}>
              <Icon name="refresh-cw" className="size-4" />
              <span>{loading ? "Memuat..." : "Muat ulang"}</span>
            </Button>
          </div>

          <div className="relative flex items-center">
            <Icon
              name="search"
              className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
            />
            <Input
              value={query}
              placeholder="Cari no. panggilan, nama, atau menu..."
              aria-label="Cari transaksi"
              autoComplete="off"
              className="pr-11 pl-10"
              onChange={(e) => {
                setQuery(e.target.value);
                setShown(PAGE);
              }}
            />
            {query && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Hapus pencarian"
                className="absolute right-2"
                onClick={() => setQuery("")}
              >
                <Icon name="x" className="size-4" />
              </Button>
            )}
          </div>

          <Choices
            label="Status cetak"
            size="sm"
            value={printFilter}
            options={[
              ["all", allSales.length ? `Semua (${allSales.length})` : "Semua"],
              ["unprinted", unprintedCount > 0 ? `Belum dicetak (${unprintedCount})` : "Belum dicetak"],
              ["kitchen", kitchenUnprintedCount > 0 ? `Dapur belum (${kitchenUnprintedCount})` : "Dapur belum"],
            ]}
            onChange={(next) => {
              setPrintFilter(next);
              setShown(PAGE);
            }}
          />
        </div>
      </div>

      <div data-tab-body className="mx-auto max-w-4xl px-4 pb-12 tablet:px-6">
        {note && (
          <Alert variant="warning" className="mt-4">
            <Icon name="alert-circle" className="size-4 shrink-0" />
            <span>{note}</span>
          </Alert>
        )}

        {!sales ? (
          <p className={empty}>Memuat riwayat transaksi...</p>
        ) : !sales.length ? (
          <p className={empty}>Belum ada transaksi pada rentang ini.</p>
        ) : !filtered.length ? (
          <div className={`${empty} flex flex-col items-center gap-3`}>
            <p>
              {printFilter !== "all" && !query.trim()
                ? "Semua pesanan pada rentang ini sudah dicetak."
                : "Tidak ada transaksi yang cocok."}
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery("");
                setPrintFilter("all");
              }}
            >
              Tampilkan semua
            </Button>
          </div>
        ) : (
          <div key={`${range}-${printFilter}`} className="motion-enter">
            <div
              data-tab-card
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-xs"
            >
              <span className="font-medium text-foreground tabular-nums">
                {activeSales.length} transaksi · {activePortions} porsi
                {voidedCount > 0 && (
                  <span className="font-normal text-muted-foreground">, {voidedCount} dibatalkan</span>
                )}
              </span>
              <span className={caption}>Ketuk transaksi untuk nota &amp; tiket dapur</span>
            </div>

            {[...grouped].map(([dateKey, list]) => (
              <section key={dateKey}>
                <CategoryHeading>{dayHeading(dateKey)}</CategoryHeading>
                <div className={cardList}>
                {list.map((s) => {
                  const status = printed[s.id];
                  const isPending = pendingIds.has(s.id);
                  const time = new Date(s.createdAt).toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  return (
                    <Button
                      key={s.id}
                      variant="row"
                      size="row"
                      className="items-start py-4"
                      onClick={(e) => openSaleFromRow(s, e.currentTarget)}
                    >
                      <span
                        className={`flex size-12 shrink-0 flex-col items-center justify-center rounded-lg border tabular-nums ${
                          s.voidedAt
                            ? "border-border bg-surface-muted text-muted-foreground"
                            : "border-primary-border bg-primary-soft text-primary"
                        }`}
                      >
                        <span className="text-[10px] leading-none font-medium opacity-80">No.</span>
                        <strong className={`mt-0.5 text-lg leading-none font-bold ${s.voidedAt ? "line-through" : ""}`}>
                          {s.queue}
                        </strong>
                      </span>

                      <span className="flex min-w-0 flex-1 flex-col gap-1.5 whitespace-normal">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-sm font-semibold tabular-nums text-foreground">{time}</span>
                          <span className="inline-flex items-center rounded-sm bg-surface-muted px-2 py-0.5 text-xs font-medium text-foreground-secondary">
                            {s.orderType === "dine_in" ? "Dine In" : "Take Away"}
                          </span>
                          {s.customer && (
                            <span className="text-sm font-semibold text-foreground wrap-anywhere">{s.customer}</span>
                          )}
                          {s.voidedAt && (
                            <span className="inline-flex items-center rounded-sm bg-destructive-soft px-2 py-0.5 text-xs font-semibold text-destructive">
                              Batal
                            </span>
                          )}
                          {isPending && (
                            <span className="inline-flex items-center rounded-sm bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">
                              Belum terkirim
                            </span>
                          )}
                        </span>

                        <span className="flex flex-col gap-1">
                          {s.lines.map((line) => {
                            const opts = optionText(line);
                            return (
                              <span
                                key={line.key}
                                className={`block text-sm leading-snug wrap-anywhere ${
                                  s.voidedAt ? "text-muted-foreground line-through" : "text-foreground"
                                }`}
                              >
                                <strong className="font-semibold tabular-nums">{line.qty}x</strong>{" "}
                                <span>{line.name}</span>
                                {line.detail && <span className="text-muted-foreground"> {line.detail}</span>}
                                {opts && <span className="block text-xs text-muted-foreground">{opts}</span>}
                              </span>
                            );
                          })}
                        </span>

                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <span className="tabular-nums">{s.number}</span>
                          <span aria-hidden="true">·</span>
                          <span>{s.method === "cash" ? "Tunai" : "QRIS"}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{totalPortions(s)} porsi</span>
                          {!s.voidedAt && (
                            <>
                              <span aria-hidden="true">·</span>
                              {status?.nota && status?.dapur ? (
                                <span className="inline-flex items-center gap-1 font-medium text-success">
                                  <Icon name="check" className="size-3.5" />
                                  <span>Tercetak</span>
                                </span>
                              ) : status?.nota ? (
                                <span className="font-medium text-foreground-secondary">
                                  Nota tercetak · Dapur belum
                                </span>
                              ) : status?.dapur ? (
                                <span className="font-medium text-foreground-secondary">
                                  Dapur tercetak · Nota belum
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-medium text-warning">
                                  <Icon name="printer" className="size-3.5" />
                                  <span>Belum dicetak</span>
                                </span>
                              )}
                            </>
                          )}
                          {s.voidedAt && s.voidReason && (
                            <span className="w-full text-destructive">Alasan: {s.voidReason}</span>
                          )}
                        </span>
                      </span>

                      <span className="inline-flex shrink-0 items-center gap-1 pt-0.5">
                        <span className={s.voidedAt ? `${price} text-muted-foreground line-through` : price}>
                          {rupiah(s.total)}
                        </span>
                        <Icon name="chevron-right" className="size-4 text-muted-foreground" />
                      </span>
                    </Button>
                  );
                })}
                </div>
              </section>
            ))}

            {filtered.length > shown && (
              <Button variant="secondary" className="mt-4 w-full" onClick={() => setShown(shown + PAGE)}>
                Tampilkan {Math.min(PAGE, filtered.length - shown)} transaksi lagi
              </Button>
            )}
          </div>
        )}

        {selected && (
          <ReceiptDialog
            sale={selected}
            title="Detail & cetak ulang"
            reprint
            originMotion="sheet"
            onClose={() => setSelected(null)}
          />
        )}
      </div>
    </div>
  );
}
