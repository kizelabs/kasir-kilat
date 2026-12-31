"use client";
import { AlertCircleIcon, CheckIcon, PrinterIcon } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { rupiah } from "../lib/calc";
import { print } from "../lib/client/printer";
import { getPrinted, markPrinted } from "../lib/client/store";
import type { PrintStatus } from "../lib/history";
import { kitchenLines, receiptLines } from "../lib/receipt";
import type { Sale } from "../lib/types";
import { AppDialog, Choices, ConfirmDialog } from "./common";

export default function ReceiptDialog({ sale, title, reprint = false, onVoid, onClose }: {
  sale: Sale;
  title: string;
  reprint?: boolean;
  onVoid?: (reason: string) => void;
  onClose: () => void;
}) {
  const [preview, setPreview] = useState<"nota" | "dapur">("nota");
  const [status, setStatus] = useState<PrintStatus>(() => getPrinted()[sale.id] ?? {});
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{ text: string; tone: "ok" | "err" | "info" } | null>(null);
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState("");
  const notaLines = receiptLines(sale, reprint);
  const dapurLines = kitchenLines(sale, reprint);
  const previewLines = preview === "nota" ? notaLines : dapurLines;

  async function send(label: "Nota" | "Tiket dapur") {
    setBusy(label);
    setMessage(null);
    try {
      await print(label === "Nota" ? notaLines : dapurLines);
      const kind = label === "Nota" ? "nota" : "dapur";
      markPrinted(sale.id, kind);
      setStatus((prev) => ({ ...prev, [kind]: true }));
      setMessage({ text: `${label} terkirim ke printer.`, tone: "ok" });
    } catch (error) {
      const cancelled = error instanceof Error && error.name === "NotFoundError";
      setMessage({
        text: cancelled ? "Pemilihan printer dibatalkan." : `Gagal mencetak: ${error instanceof Error ? error.message : error}`,
        tone: cancelled ? "info" : "err",
      });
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
          {message && (
            <p
              role="status"
              className={`motion-enter text-xs font-medium ${
                message.tone === "ok"
                  ? "text-success"
                  : message.tone === "err"
                    ? "text-destructive"
                    : "text-muted-foreground"
              }`}
            >
              {message.text}
            </p>
          )}
          {(reprint || status.nota || status.dapur) && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className={status.nota ? "inline-flex items-center gap-1 font-medium text-success" : ""}>
                {status.nota && <CheckIcon className="size-3.5" strokeWidth={2} aria-hidden="true" />}
                <span>Nota: {status.nota ? "tercetak" : "belum dicetak"}</span>
              </span>
              <span className={status.dapur ? "inline-flex items-center gap-1 font-medium text-success" : ""}>
                {status.dapur && <CheckIcon className="size-3.5" strokeWidth={2} aria-hidden="true" />}
                <span>Dapur: {status.dapur ? "tercetak" : "belum dicetak"}</span>
              </span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Button disabled={!!busy} onClick={() => send("Nota")}>
              <PrinterIcon className="size-4" strokeWidth={2} aria-hidden="true" />
              <span>{busy === "Nota" ? "Mencetak..." : "Cetak nota"}</span>
            </Button>
            <Button variant="secondary" disabled={!!busy} onClick={() => send("Tiket dapur")}>
              <PrinterIcon className="size-4" strokeWidth={2} aria-hidden="true" />
              <span>{busy === "Tiket dapur" ? "Mencetak..." : "Cetak dapur"}</span>
            </Button>
          </div>
        </>
      }
    >
      <div className="motion-pop rounded-lg border border-primary-border bg-primary-soft px-4 py-4 text-center">
        <span className="text-xs font-medium text-foreground-secondary">Nomor panggilan</span>
        <strong className="mt-1 block text-5xl leading-none font-bold tracking-tight text-primary tabular-nums">
          {sale.queue}
        </strong>
      </div>

      <div className="flex justify-center">
        <Choices
          label="Pratinjau cetak"
          size="sm"
          value={preview}
          options={[["nota", "Nota"], ["dapur", "Tiket dapur"]]}
          onChange={setPreview}
        />
      </div>

      <div className="mx-auto w-fit max-w-full overflow-x-auto rounded-lg border border-border bg-surface-subtle px-4 py-4 font-mono text-xs leading-[1.45] whitespace-pre shadow-xs">
        {previewLines.map((line, i) => (
          <div
            key={i}
            className={[
              line.center && "text-center",
              line.bold && "font-bold",
              (line.big || line.tall) && "text-sm",
              line.huge && "text-2xl leading-tight",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {line.text}
          </div>
        ))}
      </div>

      {sale.voidedAt && (
        <Alert variant="destructive">
          <AlertCircleIcon className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span className="text-sm font-medium">Dibatalkan: {sale.voidReason}</span>
        </Alert>
      )}

      {onVoid && !sale.voidedAt && (
        <div className="border-t border-border pt-3 text-center">
          <Button variant="destructive-ghost" size="sm" onClick={() => setVoiding(true)}>
            Batalkan transaksi ini
          </Button>
        </div>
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
