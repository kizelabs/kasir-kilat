"use client";
import { Icon } from "./Icon";
import { useCallback, useEffect, useRef, useState } from "react";
import writeExcelFile from "write-excel-file/browser";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { rupiah } from "../lib/calc";
import { animateRowDropToBottom } from "../lib/client/motion";
import { REALTIME_SALES_EVENT } from "../lib/client/realtime";
import { getSales, saveSale } from "../lib/client/store";
import { HEADERS, sheetData, summarize } from "../lib/report";
import type { Sale } from "../lib/types";
import { caption, cardList, CategoryHeading, Choices, DateInput, empty, muted, price, row, rowText } from "./common";
import ReceiptDialog from "./ReceiptDialog";

const day = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const daysAgo = (n: number) => {
  const date = new Date();
  date.setDate(date.getDate() - n);
  return day(date);
};
const PAGE = 50;

function localSalesForDates(from: string, to: string): Sale[] | null {
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  end.setDate(end.getDate() + 1);
  const local = getSales()
    .filter((s) => Date.parse(s.createdAt) >= +start && Date.parse(s.createdAt) < +end)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return local.length ? local : null;
}

export default function Reports({ onExpired, onChanged }: { onExpired: () => void; onChanged: () => Promise<void> }) {
  const [from, setFrom] = useState(() => daysAgo(0));
  const [to, setTo] = useState(() => daysAgo(0));
  const [sales, setSales] = useState<Sale[] | null>(() => localSalesForDates(daysAgo(0), daysAgo(0)));
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<Sale | null>(null);
  const [shown, setShown] = useState(PAGE);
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

  const load = useCallback(async () => {
    const request = ++latest.current;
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
      message = "Server tidak terjangkau. Laporan ini hanya memuat transaksi di perangkat ini (14 hari terakhir).";
    }
    if (request !== latest.current) return;
    const sorted = list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    setSales(sorted);
    setSelected((prev) => (prev ? (sorted.find((s) => s.id === prev.id) ?? prev) : null));
    setNote(message);
  }, [from, to, onExpired]);

  useEffect(() => {
    setShown(PAGE);
    if (initialMount.current) {
      initialMount.current = false;
      load();
      return;
    }
    setSales(null);
    load();
  }, [load]);

  useEffect(() => {
    let debounce: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = () => {
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => load(), 250);
    };
    const onVisibility = () => {
      if (!document.hidden) scheduleRefresh();
    };
    window.addEventListener(REALTIME_SALES_EVENT, scheduleRefresh);
    window.addEventListener("online", scheduleRefresh);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (debounce) clearTimeout(debounce);
      window.removeEventListener(REALTIME_SALES_EVENT, scheduleRefresh);
      window.removeEventListener("online", scheduleRefresh);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load]);

  function range(start: string, end = daysAgo(0)) {
    setFrom(start);
    setTo(end);
  }

  async function voidSale(sale: Sale, reason: string) {
    const voided = { ...sale, voidedAt: new Date().toISOString(), voidReason: reason };
    saveSale(voided);
    setSelected(voided);
    await onChanged();
    load();
  }

  const report = summarize(sales ?? []);
  const perDay = new Map<string, Sale[]>();
  for (const s of sales ?? []) {
    const key = day(new Date(s.createdAt));
    perDay.set(key, [...(perDay.get(key) ?? []), s]);
  }

  async function exportExcel() {
    await writeExcelFile(sheetData([...(sales ?? [])].reverse()), {
      columns: HEADERS.map((h) => ({ width: h === "Item" ? 60 : 16 })),
    }).toFile(`penjualan-${from}-sd-${to}.xlsx`);
  }

  const now = new Date();
  const presets = [
    ["today", "Hari ini", daysAgo(0)],
    ["week", "7 hari", daysAgo(6)],
    ["month", "Bulan ini", day(new Date(now.getFullYear(), now.getMonth(), 1))],
  ] as const;
  const preset = presets.find(([, , start]) => from === start && to === daysAgo(0))?.[0];

  return (
    <div>
      <div data-tab-subheader className="border-b border-border bg-surface-subheader">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-3 tablet:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Choices
              label="Rentang laporan"
              size="sm"
              value={preset}
              options={presets.map(([id, label]) => [id, label] as const)}
              onChange={(id) => range(presets.find((p) => p[0] === id)![2])}
            />
            <Button variant="outline" size="sm" disabled={!sales?.length} onClick={exportExcel}>
              <Icon name="download" className="size-4" />
              <span>Unduh Excel</span>
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 tablet:max-w-md">
            <DateInput id="from" label="Dari" value={from} max={to} onChange={(next) => range(next, to)} />
            <DateInput id="to" label="Sampai" value={to} min={from} onChange={(next) => range(from, next)} />
          </div>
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
        <p className={empty}>Memuat laporan...</p>
      ) : !sales.length ? (
        <p className={empty}>Belum ada transaksi pada rentang ini.</p>
      ) : (
        <div key={`${from}-${to}`} className="motion-enter">
          <section className="mt-6 overflow-hidden rounded-xl border border-border bg-surface-subtle shadow-xs">
            <div className="border-b border-border bg-card p-6">
              <span className="text-sm font-medium text-muted-foreground">Omzet</span>
              <span className="mt-1 block text-4xl leading-[1.1] font-bold tracking-[-0.025em] text-foreground tabular-nums">
                {rupiah(report.revenue)}
              </span>
              <p className="mt-2 text-sm text-foreground-secondary">
                {report.count} transaksi selesai
                {report.voided > 0 && (
                  <span className="text-muted-foreground">, {report.voided} dibatalkan</span>
                )}
              </p>
            </div>
            <div className="grid grid-cols-3 divide-x divide-border">
              <div className="flex flex-col gap-1 p-4">
                <span className={caption}>Tunai</span>
                <strong className="text-sm font-semibold tabular-nums text-foreground">{rupiah(report.cash)}</strong>
              </div>
              <div className="flex flex-col gap-1 p-4">
                <span className={caption}>QRIS</span>
                <strong className="text-sm font-semibold tabular-nums text-foreground">{rupiah(report.qris)}</strong>
              </div>
              <div className="flex flex-col gap-1 p-4">
                <span className={caption}>Diskon</span>
                <strong className="text-sm font-semibold tabular-nums text-foreground">{rupiah(report.discount)}</strong>
              </div>
            </div>
          </section>

          {perDay.size > 1 && (
            <section>
              <CategoryHeading>Per Hari</CategoryHeading>
              <div className={cardList}>
                {[...perDay].map(([key, list]) => {
                  const daySummary = summarize(list);
                  return (
                    <div key={key} className={row}>
                      <span className="min-w-0 flex-1">
                        <span className="font-medium text-foreground">
                          {new Date(`${key}T00:00:00`).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" })}
                        </span>
                        <span className={`${muted} ml-2`}>{daySummary.count} transaksi</span>
                      </span>
                      <span className={price}>{rupiah(daySummary.revenue)}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {report.best.length > 0 && (
            <section>
              <CategoryHeading>Menu Terlaris</CategoryHeading>
              <div className={cardList}>
                {report.best.slice(0, 10).map((item, i) => (
                  <div key={i} className={row}>
                    <span className="w-6 shrink-0 text-xs font-semibold text-muted-foreground tabular-nums">{i + 1}.</span>
                    <span className={rowText}>
                      <span className="font-medium text-foreground">{item.name}</span>
                      <span className={`${caption} ml-2 tabular-nums`}>{item.qty}x</span>
                    </span>
                    <span className={price}>{rupiah(item.total)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <CategoryHeading>Riwayat</CategoryHeading>
            <div className={cardList}>
              {sales.slice(0, shown).map((s) => (
                <Button key={s.id} variant="row" size="row" onClick={(e) => openSaleFromRow(s, e.currentTarget)}>
                  <span className={rowText}>
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <strong className="font-semibold text-foreground tabular-nums">Panggilan {s.queue}</strong>
                      <span className={`${caption} tabular-nums`}>{s.number}</span>
                      {s.voidedAt && (
                        <span className="inline-flex h-6 items-center rounded-sm bg-destructive-soft px-2 text-xs font-semibold text-destructive">
                          Batal
                        </span>
                      )}
                    </span>
                    <span className={`${caption} mt-1 block`}>
                      {new Date(s.createdAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                      {" · "}
                      {s.method === "cash" ? "Tunai" : "QRIS"}
                      {s.customer && ` · ${s.customer}`}
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1">
                    <span className={s.voidedAt ? `${price} text-muted-foreground line-through` : price}>
                      {rupiah(s.total)}
                    </span>
                    <Icon name="chevron-right" className="size-4 text-muted-foreground" />
                  </span>
                </Button>
              ))}
            </div>
            {sales.length > shown && (
              <Button variant="secondary" className="mt-4 w-full" onClick={() => setShown(shown + PAGE)}>
                Tampilkan {Math.min(PAGE, sales.length - shown)} transaksi lagi
              </Button>
            )}
          </section>
        </div>
      )}

      {selected && (
        <ReceiptDialog
          sale={selected}
          title="Detail transaksi"
          reprint
          originMotion="sheet"
          onVoid={(reason) => voidSale(selected, reason)}
          onClose={() => setSelected(null)}
        />
      )}
      </div>
    </div>
  );
}
