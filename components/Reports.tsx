"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import writeExcelFile from "write-excel-file/browser";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getSales, saveSale } from "../lib/client/store";
import { rupiah } from "../lib/calc";
import { HEADERS, sheetData, summarize } from "../lib/report";
import type { Sale } from "../lib/types";
import { between, CategoryHeading, Choices, empty, muted, price, row, rowText, wrap } from "./common";
import ReceiptDialog from "./ReceiptDialog";

const day = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const daysAgo = (n: number) => {
  const date = new Date();
  date.setDate(date.getDate() - n);
  return day(date);
};
const PAGE = 50;

export default function Reports({ onExpired, onChanged }: { onExpired: () => void; onChanged: () => Promise<void> }) {
  const [from, setFrom] = useState(() => daysAgo(0));
  const [to, setTo] = useState(() => daysAgo(0));
  const [sales, setSales] = useState<Sale[] | null>(null);
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<Sale | null>(null);
  const [shown, setShown] = useState(PAGE);
  const latest = useRef(0);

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
    setSales(list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setNote(message);
  }, [from, to, onExpired]);

  useEffect(() => {
    setSales(null);
    setShown(PAGE);
    load();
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
    <div className="mx-auto max-w-[880px] px-4 pb-30">
      <div className="flex flex-wrap items-end justify-between gap-2 pt-4">
        <Choices
          label="Rentang laporan"
          size="sm"
          value={preset}
          options={presets.map(([id, label]) => [id, label] as const)}
          onChange={(id) => range(presets.find((p) => p[0] === id)![2])}
        />
        <div className={wrap}>
          <Field className="w-auto">
            <FieldLabel htmlFor="from">Dari</FieldLabel>
            <Input id="from" type="date" value={from} max={to} onChange={(e) => e.target.value && range(e.target.value, to)} />
          </Field>
          <Field className="w-auto">
            <FieldLabel htmlFor="to">Sampai</FieldLabel>
            <Input id="to" type="date" value={to} min={from} onChange={(e) => e.target.value && range(from, e.target.value)} />
          </Field>
        </div>
      </div>

      {note && <Alert variant="destructive" className="mt-3">{note}</Alert>}
      {!sales ? (
        <p className={empty}>Memuat laporan...</p>
      ) : !sales.length ? (
        <p className={empty}>Belum ada transaksi pada rentang ini.</p>
      ) : (
        <>
          <section className="grid gap-1 border-b-3 border-foreground py-4">
            <span>Omzet</span>
            <span className="text-4xl leading-[1.15] font-bold text-primary tabular-nums">{rupiah(report.revenue)}</span>
            <span>{report.count} transaksi selesai{report.voided > 0 && `, ${report.voided} dibatalkan`}</span>
            <div className={between}><span>Tunai</span><strong className="tabular-nums">{rupiah(report.cash)}</strong></div>
            <div className={between}><span>QRIS</span><strong className="tabular-nums">{rupiah(report.qris)}</strong></div>
            <div className={between}><span>Total diskon</span><strong className="tabular-nums">{rupiah(report.discount)}</strong></div>
          </section>
          <div className="pt-3">
            <Button variant="outline" onClick={exportExcel}>Unduh Excel</Button>
          </div>

          {perDay.size > 1 && (
            <section>
              <CategoryHeading>Per Hari</CategoryHeading>
              {[...perDay].map(([key, list]) => (
                <div key={key} className={row}>
                  <span className="min-w-0 flex-1">
                    {new Date(`${key}T00:00:00`).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" })}
                    <span className={muted}> {summarize(list).count} transaksi</span>
                  </span>
                  <span className={price}>{rupiah(summarize(list).revenue)}</span>
                </div>
              ))}
            </section>
          )}

          {report.best.length > 0 && (
            <section>
              <CategoryHeading>Menu Terlaris</CategoryHeading>
              {report.best.slice(0, 10).map((item, i) => (
                <div key={i} className={row}>
                  <span className={rowText}><strong>{item.qty}x</strong> {item.name}</span>
                  <span className={price}>{rupiah(item.total)}</span>
                </div>
              ))}
            </section>
          )}

          <section>
            <CategoryHeading>Riwayat</CategoryHeading>
            {sales.slice(0, shown).map((s) => (
              <Button key={s.id} variant="row" size="row" onClick={() => setSelected(s)}>
                <span className={rowText}>
                  <strong className="tabular-nums">Panggilan {s.queue}</strong>
                  <span className={`${muted} tabular-nums`}> {s.number}</span>
                  {s.voidedAt && <span className="font-semibold text-destructive"> Batal</span>}
                  <br />
                  <span className={muted}>
                    {new Date(s.createdAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })},{" "}
                    {s.method === "cash" ? "Tunai" : "QRIS"}{s.customer && `, ${s.customer}`}
                  </span>
                </span>
                <span className={s.voidedAt ? `${price} text-muted-foreground line-through` : price}>{rupiah(s.total)}</span>
              </Button>
            ))}
            {sales.length > shown && (
              <Button variant="outline" className="mt-3 w-full" onClick={() => setShown(shown + PAGE)}>
                Tampilkan {Math.min(PAGE, sales.length - shown)} transaksi lagi
              </Button>
            )}
          </section>
        </>
      )}

      {selected && (
        <ReceiptDialog
          sale={selected}
          title="Detail transaksi"
          reprint
          onVoid={(reason) => voidSale(selected, reason)}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
