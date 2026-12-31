"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { nextNumber, saveSale } from "../lib/client/store";
import { cashSuggestions, discountOf, rupiah, subtotalOf } from "../lib/calc";
import type { Line, Sale } from "../lib/types";
import { AppDialog, between, Choices, grandTotal, MoneyInput, muted } from "./common";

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

  return (
    <AppDialog
      title="Pembayaran"
      onClose={onClose}
      footer={
        <>
          {discount > 0 && (
            <div className={`${between} ${muted}`}>
              <span>Subtotal {rupiah(subtotal)}</span>
              <span>Diskon -{rupiah(discount)}</span>
            </div>
          )}
          <div className={grandTotal}>
            <span>Total</span>
            <span className="tabular-nums">{rupiah(total)}</span>
          </div>
          {method === "cash" && (
            <div className={between} aria-live="polite">
              <span>{enough ? "Kembalian" : "Kurang"}</span>
              <strong className="tabular-nums">{rupiah(Math.abs(paid - total))}</strong>
            </div>
          )}
          <FieldError>{error}</FieldError>
          <Button disabled={!enough} onClick={confirm}>
            {method === "qris" ? "QRIS sudah diterima, simpan" : "Simpan pembayaran tunai"}
          </Button>
        </>
      }
    >
      <Choices label="Metode pembayaran" value={method} options={[["cash", "Tunai"], ["qris", "QRIS"]]} onChange={setMethod} />
      {method === "cash" && (
        <>
          <Choices label="Pilihan uang dibayar" value={String(cash)} options={suggestions} onChange={(v) => setCash(Number(v))} />
          <MoneyInput label="Uang dibayar (isi manual)" value={cash} onChange={setCash} />
        </>
      )}
      <Choices
        label="Jenis pesanan"
        value={orderType}
        options={[["dine_in", "Makan di tempat"], ["take_away", "Bawa pulang"]]}
        onChange={setOrderType}
      />
      <Field>
        <FieldLabel htmlFor="customer">Nama pelanggan (opsional)</FieldLabel>
        <Input id="customer" value={customer} maxLength={60} autoComplete="off" onChange={(e) => setCustomer(e.target.value)} />
      </Field>
      <Choices
        label="Jenis diskon"
        value={discountType}
        options={[["rp", "Diskon Rp"], ["percent", "Diskon %"]]}
        onChange={(v) => {
          setDiscountType(v);
          setDiscountValue(0);
        }}
      />
      <MoneyInput
        label={discountType === "rp" ? "Potongan (Rp, opsional)" : "Potongan (%, opsional)"}
        value={discountValue}
        onChange={(n) => setDiscountValue(discountType === "percent" ? Math.min(n, 100) : n)}
      />
    </AppDialog>
  );
}
