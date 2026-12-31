"use client";
import { BanknoteIcon, ChevronDownIcon, QrCodeIcon, ShoppingBagIcon, UtensilsIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cashSuggestions, discountOf, rupiah, subtotalOf } from "../lib/calc";
import { nextNumber, saveSale } from "../lib/client/store";
import type { Line, Sale } from "../lib/types";
import { AppDialog, between, caption, Choices, grandTotal, MoneyInput } from "./common";

export default function PayDialog({ cart, onPaid, onClose }: {
  cart: Line[];
  onPaid: (sale: Sale) => void;
  onClose: () => void;
}) {
  const [orderType, setOrderType] = useState<Sale["orderType"]>("dine_in");
  const [customer, setCustomer] = useState("");
  const [discountType, setDiscountType] = useState<Sale["discountType"]>("rp");
  const [discountValue, setDiscountValue] = useState(0);
  const [method, setMethod] = useState<Sale["method"]>("cash");
  const [cash, setCash] = useState(0);
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [error, setError] = useState("");

  const subtotal = subtotalOf(cart);
  const discount = discountOf(subtotal, discountType, discountValue);
  const total = subtotal - discount;
  const paid = method === "qris" ? total : cash;
  const enough = paid >= total;

  function confirm() {
    const now = new Date();
    try {
      const sale: Sale = {
        id: crypto.randomUUID(),
        ...nextNumber(now),
        createdAt: now.toISOString(),
        orderType,
        customer: customer.trim(),
        lines: cart,
        subtotal,
        discountType,
        discountValue,
        discount,
        total,
        method,
        paid,
        change: paid - total,
        voidedAt: null,
        voidReason: "",
      };
      saveSale(sale);
      onPaid(sale);
    } catch {
      setError("Transaksi gagal disimpan di perangkat. Kosongkan ruang penyimpanan lalu coba lagi.");
    }
  }

  const suggestions = [total, ...cashSuggestions(total)].map(
    (value, i) => [String(value), i === 0 ? "Uang pas" : rupiah(value)] as const,
  );

  const extrasSummary = [
    customer.trim() || null,
    discount > 0 ? `Diskon -${rupiah(discount)}` : null,
  ].filter(Boolean).join(" · ");

  return (
    <AppDialog
      title="Pembayaran"
      onClose={onClose}
      footer={
        <>
          {discount > 0 && (
            <div className={`${between} motion-enter text-xs text-muted-foreground`}>
              <span>Subtotal {rupiah(subtotal)}</span>
              <span className="font-medium text-foreground-secondary tabular-nums">Diskon -{rupiah(discount)}</span>
            </div>
          )}
          <div className={grandTotal}>
            <span>Total</span>
            <span className="tabular-nums">{rupiah(total)}</span>
          </div>
          {method === "cash" && (
            <div
              aria-live="polite"
              className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm font-medium transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] ${
                enough
                  ? "border-success-border bg-success-soft text-success"
                  : "border-destructive-border bg-destructive-soft text-destructive"
              }`}
            >
              <span>{enough ? "Kembalian" : "Kurang"}</span>
              <strong className="font-bold tabular-nums">{rupiah(Math.abs(paid - total))}</strong>
            </div>
          )}
          <FieldError>{error}</FieldError>
          <Button className="w-full" disabled={!enough} onClick={confirm}>
            {method === "qris" ? "QRIS diterima, simpan" : "Simpan pembayaran tunai"}
          </Button>
        </>
      }
    >
      <FieldSet>
        <FieldLegend>Metode</FieldLegend>
        <Choices
          label="Metode pembayaran"
          fullWidth
          value={method}
          options={[
            [
              "cash",
              <span key="cash" className="inline-flex items-center gap-2">
                <BanknoteIcon className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>Tunai</span>
              </span>,
            ],
            [
              "qris",
              <span key="qris" className="inline-flex items-center gap-2">
                <QrCodeIcon className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>QRIS</span>
              </span>,
            ],
          ]}
          onChange={setMethod}
        />
      </FieldSet>

      {method === "cash" && (
        <div className="motion-enter flex flex-col gap-3">
          <FieldSet>
            <FieldLegend>Uang diterima</FieldLegend>
            <Choices label="Pilihan uang dibayar" value={String(cash)} options={suggestions} onChange={(v) => setCash(Number(v))} />
          </FieldSet>
          <MoneyInput label="Nominal lain" value={cash} onChange={setCash} />
        </div>
      )}

      <FieldSet>
        <FieldLegend>Pesanan</FieldLegend>
        <Choices
          label="Jenis pesanan"
          fullWidth
          value={orderType}
          options={[
            [
              "dine_in",
              <span key="dine_in" className="inline-flex items-center gap-2">
                <UtensilsIcon className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>Makan di tempat</span>
              </span>,
            ],
            [
              "take_away",
              <span key="take_away" className="inline-flex items-center gap-2">
                <ShoppingBagIcon className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>Bawa pulang</span>
              </span>,
            ],
          ]}
          onChange={setOrderType}
        />
      </FieldSet>

      <div className="border-t border-border pt-3">
        <button
          type="button"
          aria-expanded={extrasOpen}
          onClick={() => setExtrasOpen((open) => !open)}
          className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-md px-2 text-left text-sm font-medium text-foreground-secondary transition-colors duration-[var(--duration-instant)] ease-[var(--ease-out)] hover:bg-surface-subtle hover:text-foreground"
        >
          <span className="min-w-0 flex-1">
            <span>Pelanggan &amp; diskon</span>
            {extrasSummary && <span className={`${caption} ml-2 font-semibold text-primary`}>{extrasSummary}</span>}
          </span>
          <ChevronDownIcon
            className={`size-4 shrink-0 text-muted-foreground transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out)] ${
              extrasOpen ? "rotate-180" : ""
            }`}
            strokeWidth={2}
            aria-hidden="true"
          />
        </button>

        <div className="motion-collapsible" data-open={extrasOpen} inert={!extrasOpen}>
          <div className="flex flex-col gap-4 pt-3">
            <Field>
              <FieldLabel htmlFor="customer">Nama pelanggan</FieldLabel>
              <Input
                id="customer"
                value={customer}
                maxLength={60}
                placeholder="Opsional"
                autoComplete="off"
                onChange={(e) => setCustomer(e.target.value)}
              />
            </Field>
            <FieldSet>
              <FieldLegend>Diskon</FieldLegend>
              <Choices
                label="Jenis diskon"
                fullWidth
                value={discountType}
                options={[["rp", "Potongan Rp"], ["percent", "Potongan %"]]}
                onChange={(v) => {
                  setDiscountType(v);
                  setDiscountValue(0);
                }}
              />
            </FieldSet>
            <MoneyInput
              label={discountType === "rp" ? "Nominal potongan" : "Persentase potongan"}
              prefix={discountType === "rp" ? "Rp" : "%"}
              value={discountValue}
              onChange={(n) => setDiscountValue(discountType === "percent" ? Math.min(n, 100) : n)}
            />
          </div>
        </div>
      </div>
    </AppDialog>
  );
}
