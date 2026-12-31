"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { lineTotal, rupiah } from "../lib/calc";
import { lineOf, type Product } from "../lib/menu";
import type { Line, MenuItem } from "../lib/types";
import { AppDialog, between, Choices, muted, row, Star, Stepper } from "./common";

export default function OptionsDialog({ product, menu, onAdd, onClose }: {
  product: Product;
  menu: MenuItem[];
  onAdd: (line: Line) => void;
  onClose: () => void;
}) {
  const variants = [...new Set(product.rows.map((r) => r.variant))];
  const [variant, setVariant] = useState(variants.length === 1 ? variants[0] : undefined);
  const [portion, setPortion] = useState<string>();
  const [sauces, setSauces] = useState<string[]>([]);
  const [toppings, setToppings] = useState<string[]>([]);
  const [extra, setExtra] = useState<Record<string, number>>({});
  const [qty, setQty] = useState(1);

  const portions = product.rows.filter((r) => r.variant === variant);
  const item = portions.length === 1 ? portions[0] : portions.find((r) => r.id === portion);
  const withOptions = portions.some((r) => r.hasOptions);
  const of = (kind: MenuItem["kind"]) => menu.filter((m) => m.kind === kind && m.active);
  const addons = of("addon")
    .filter((m) => extra[m.id])
    .map((m) => ({ name: m.name, price: m.price, qty: extra[m.id] }));
  const line = item && (item.hasOptions ? lineOf(item, qty, sauces, toppings, addons) : lineOf(item, qty));

  function chooseVariant(next: string) {
    setVariant(next);
    setPortion(undefined);
    setSauces([]);
    setToppings([]);
    setExtra({});
  }

  const group = (title: string, kind: MenuItem["kind"], picked: string[], set: (v: string[]) => void) =>
    of(kind).length > 0 && (
      <FieldSet>
        <FieldLegend className="font-bold">{title}</FieldLegend>
        <ToggleGroup multiple className="flex-wrap" value={picked} onValueChange={(next) => set([...next])}>
          {of(kind).map((m) => (
            <ToggleGroupItem key={m.id} value={m.name}>{m.name}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </FieldSet>
    );

  return (
    <AppDialog
      title={product.name}
      onClose={onClose}
      footer={
        <>
          <div className={between}>
            <span>Jumlah porsi</span>
            <Stepper label="porsi" value={qty} min={1} max={999} onChange={setQty} />
          </div>
          <Button disabled={!line} onClick={() => line && onAdd(line)}>
            {line ? `Tambah ke pesanan, ${rupiah(lineTotal(line))}` : variant === undefined ? "Pilih varian dulu" : "Pilih isi dulu"}
          </Button>
        </>
      }
    >
      {variants.length > 1 && (
        <FieldSet>
          <FieldLegend className="font-bold">Varian</FieldLegend>
          <Choices label="Varian" value={variant} options={variants.map((v) => [v, v || "Biasa"] as const)} onChange={chooseVariant} />
        </FieldSet>
      )}
      {portions.length > 1 && (
        <FieldSet>
          <FieldLegend className="font-bold">Isi</FieldLegend>
          <Choices
            label="Isi per porsi"
            value={item?.id}
            options={portions.map((r) => [
              r.id,
              <span key={r.id} className="tabular-nums">
                {r.detail} · {rupiah(r.price)}
                {r.star && <Star />}
              </span>,
            ] as const)}
            onChange={setPortion}
          />
        </FieldSet>
      )}
      {portions.length === 1 && (
        <p className={between}>
          <span>{portions[0].detail}</span>
          <strong className="tabular-nums">{rupiah(portions[0].price)}</strong>
        </p>
      )}
      {withOptions && (
        <>
          {group("Saus (gratis, boleh campur)", "sauce", sauces, setSauces)}
          {group("Topping (gratis)", "topping", toppings, setToppings)}
          {of("addon").length > 0 && (
            <div>
              <h3 className="font-bold">Tambahan per porsi</h3>
              {of("addon").map((m) => (
                <div key={m.id} className={row}>
                  <span className="min-w-0 flex-1">{m.name} <span className={muted}>{rupiah(m.price)}</span></span>
                  <Stepper label={m.name} value={extra[m.id] ?? 0} onChange={(n) => setExtra({ ...extra, [m.id]: n })} />
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </AppDialog>
  );
}
