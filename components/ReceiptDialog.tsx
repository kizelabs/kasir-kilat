"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { rupiah } from "../lib/calc";
import { print } from "../lib/client/printer";
import { kitchenLines, receiptLines } from "../lib/receipt";
import type { Sale } from "../lib/types";
import { AppDialog, ConfirmDialog, muted } from "./common";

export default function ReceiptDialog({ sale, title, reprint = false, onVoid, onClose }: {
  sale: Sale;
  title: string;
  reprint?: boolean;
  onVoid?: (reason: string) => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState("");
  const lines = receiptLines(sale, reprint);

  async function send(label: "Nota" | "Tiket dapur") {
    setBusy(label);
    setMessage("");
    try {
      await print(label === "Nota" ? lines : kitchenLines(sale, reprint));
      setMessage(`${label} terkirim ke printer.`);
    } catch (error) {
      const cancelled = error instanceof Error && error.name === "NotFoundError";
      setMessage(cancelled ? "Pemilihan printer dibatalkan." : `Gagal mencetak: ${error instanceof Error ? error.message : error}`);
    } finally {
      setBusy("");
    }
  }

  return (
    <AppDialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <p role="status" className={muted}>{message}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button disabled={!!busy} onClick={() => send("Nota")}>{busy === "Nota" ? "Mencetak..." : "Cetak nota"}</Button>
            <Button variant="outline" disabled={!!busy} onClick={() => send("Tiket dapur")}>
              {busy === "Tiket dapur" ? "Mencetak..." : "Cetak dapur"}
            </Button>
          </div>
        </>
      }
    >
      <p className="text-center">
        Nomor panggilan
        <strong className="block text-6xl leading-tight text-primary tabular-nums">{sale.queue}</strong>
      </p>
      <div className="mx-auto w-[32ch] max-w-full overflow-x-auto py-3 font-mono text-[13px] leading-[1.45] whitespace-pre">
        {lines.map((line, i) => (
          <div key={i} className={[line.center && "text-center", line.bold && "font-bold", line.big && "text-[17px]", line.huge && "text-3xl"].filter(Boolean).join(" ")}>
            {line.text}
          </div>
        ))}
      </div>
      {sale.voidedAt && <p className="font-semibold text-destructive">Dibatalkan: {sale.voidReason}</p>}
      {onVoid && !sale.voidedAt && (
        <Button variant="outline" onClick={() => setVoiding(true)}>Batalkan transaksi ini</Button>
      )}
      {voiding && (
        <ConfirmDialog
          title="Batalkan transaksi ini?"
          description={`Nota ${sale.number}, ${rupiah(sale.total)}. Tetap tercatat di riwayat, tetapi tidak dihitung dalam omzet.`}
          confirmLabel="Ya, batalkan"
          disabled={!reason.trim()}
          onClose={() => {
            setVoiding(false);
            setReason("");
          }}
          onConfirm={() => onVoid?.(reason.trim())}
        >
          <Field>
            <FieldLabel htmlFor="reason">Alasan pembatalan</FieldLabel>
            <Input id="reason" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </ConfirmDialog>
      )}
    </AppDialog>
  );
}
