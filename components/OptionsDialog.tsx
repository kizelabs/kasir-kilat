"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { lineTotal, rupiah } from "../lib/calc";
import { lineOf, type Product } from "../lib/menu";
import type { Line, MenuItem } from "../lib/types";
import { AppDialog, between, caption, Choices, price, Star, Stepper } from "./common";

const portionLabel = (detail: string) => detail.replace(/^isi\s+/i, "");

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
  const [closing, setClosing] = useState(false);
  const pendingLine = useRef<Line | null>(null);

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

  function submit() {
    if (!line || closing) return;
    pendingLine.current = line;
    setClosing(true);
  }

  const group = (title: string, hint: string, kind: MenuItem["kind"], picked: string[], set: (v: string[]) => void) =>
    of(kind).length > 0 && (
      <FieldSet>
        <div className={between}>
          <FieldLegend className="mb-0">{title}</FieldLegend>
          <span className={caption}>{hint}</span>
        </div>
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
      open={!closing}
      onClose={() => {
        if (pendingLine.current) {
          const added = pendingLine.current;
          pendingLine.current = null;
          onAdd(added);
        } else {
          onClose();
        }
      }}
      footer={
        <>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-foreground-secondary">Jumlah porsi</span>
            <Stepper label="porsi" value={qty} min={1} max={999} onChange={setQty} />
          </div>
          <Button className="w-full" disabled={!line || closing} onClick={submit}>
            {line ? (
              <span className="inline-flex w-full items-center justify-between gap-2">
                <span>Tambah ke pesanan</span>
                <span key={lineTotal(line)} className="motion-tick tabular-nums">{rupiah(lineTotal(line))}</span>
              </span>
            ) : variant === undefined ? (
              "Pilih varian dulu"
            ) : (
              "Pilih isi dulu"
            )}
          </Button>
        </>
      }
    >
      {variants.length > 1 && (
        <FieldSet>
          <div className={between}>
            <FieldLegend className="mb-0">Varian</FieldLegend>
            {variant === undefined && <span className="text-xs font-medium text-primary">Wajib</span>}
          </div>
          <Choices label="Varian" value={variant} options={variants.map((v) => [v, v || "Biasa"] as const)} onChange={chooseVariant} />
        </FieldSet>
      )}
      {portions.length > 1 && (
        <FieldSet className="motion-enter">
          <div className={between}>
            <FieldLegend className="mb-0">Isi</FieldLegend>
            {!item && <span className="text-xs font-medium text-primary">Wajib</span>}
          </div>
          <Choices
            label="Isi per porsi"
            value={item?.id}
            options={portions.map((r) => [
              r.id,
              <span key={r.id} className="inline-flex items-center tabular-nums">
                {portionLabel(r.detail)} · {rupiah(r.price)}
                {r.star && <Star />}
              </span>,
            ] as const)}
            onChange={setPortion}
          />
        </FieldSet>
      )}
      {portions.length === 1 && (
        <div className={`${between} motion-enter rounded-lg border border-border bg-surface-subtle px-4 py-3`}>
          <span className="text-sm font-medium text-foreground-secondary">{portionLabel(portions[0].detail) || "Standar"}</span>
          <strong className={price}>{rupiah(portions[0].price)}</strong>
        </div>
      )}
      {withOptions && (
        <div className="motion-enter flex flex-col gap-4">
          {group("Saus", "Gratis, boleh campur", "sauce", sauces, setSauces)}
          {group("Topping", "Gratis", "topping", toppings, setToppings)}
          {of("addon").length > 0 && (
            <div className="flex flex-col gap-2">
              <div className={between}>
                <h3 className="text-sm font-semibold text-foreground">Tambahan</h3>
                <span className={caption}>Per porsi</span>
              </div>
              <div className="rounded-lg border border-border bg-surface-subtle px-3">
                {of("addon").map((m) => (
                  <div key={m.id} className="flex min-h-12 items-center justify-between gap-3 border-b border-border py-2 last:border-b-0">
                    <div className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-foreground">{m.name}</span>
                      <span className={`${caption} tabular-nums`}>+{rupiah(m.price)}</span>
                    </div>
                    <Stepper label={m.name} value={extra[m.id] ?? 0} onChange={(n) => setExtra({ ...extra, [m.id]: n })} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </AppDialog>
  );
}
