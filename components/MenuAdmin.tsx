"use client";
import { ChevronRightIcon, PlusIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { rupiah } from "../lib/calc";
import { itemName } from "../lib/menu";
import type { Kind, MenuItem } from "../lib/types";
import { AppDialog, CategoryHeading, ConfirmDialog, empty, MoneyInput, muted, price, rowText, Star, stack } from "./common";

const KINDS: [Kind, string][] = [["item", "Menu"], ["sauce", "Saus"], ["topping", "Topping"], ["addon", "Tambahan berbayar"]];

export default function MenuAdmin({ menu, onSaved, onExpired }: {
  menu: MenuItem[];
  onSaved: () => Promise<void>;
  onExpired: () => void;
}) {
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [original, setOriginal] = useState<MenuItem | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const categories = [...new Set(menu.filter((m) => m.kind === "item").map((m) => m.category))];
  const hiddenCount = menu.filter((m) => !m.active).length;
  const set = (patch: Partial<MenuItem>) => setEditing((item) => item && { ...item, ...patch });

  function open(item: MenuItem) {
    setError("");
    setOriginal(item);
    setEditing(item);
  }

  function add() {
    open({
      id: `menu-${crypto.randomUUID()}`,
      kind: "item",
      category: categories[0] ?? "",
      name: "",
      variant: "",
      detail: "",
      price: 0,
      hasOptions: false,
      star: false,
      active: true,
      sort: Math.max(0, ...menu.map((m) => m.sort)) + 10,
    });
  }

  function close() {
    if (JSON.stringify(editing) !== JSON.stringify(original)) return setDiscarding(true);
    setEditing(null);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const item = {
      ...editing,
      name: editing.name.trim(),
      category: editing.category.trim(),
      variant: editing.kind === "item" ? editing.variant.trim() : "",
      detail: editing.detail.trim(),
    };
    if (!item.name || (item.kind === "item" && !item.category)) return setError("Isi nama dan kategori.");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/menu", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item }),
      });
      if (response.status === 401) return onExpired();
      if (!response.ok) return setError((await response.json().catch(() => ({}))).error ?? "Menu gagal disimpan.");
      await onSaved();
      setEditing(null);
    } catch {
      setError("Tidak ada koneksi. Perubahan menu butuh internet.");
    } finally {
      setBusy(false);
    }
  }

  const groups = [
    ...categories.map((c) => ({ title: c, items: menu.filter((m) => m.kind === "item" && m.category === c) })),
    ...KINDS.slice(1).map(([kind, title]) => ({ title, items: menu.filter((m) => m.kind === kind) })),
  ];

  const checkbox = (id: "hasOptions" | "star" | "active", label: string) => (
    <Field orientation="horizontal" className="min-h-12 py-2">
      <Checkbox id={id} checked={editing?.[id] ?? false} onCheckedChange={(checked) => set({ [id]: checked })} />
      <FieldLabel htmlFor={id} className="cursor-pointer font-normal text-foreground">{label}</FieldLabel>
    </Field>
  );

  return (
    <div className="mx-auto max-w-4xl px-4 pb-12 tablet:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
        <p className={muted}>
          {menu.length} item{hiddenCount > 0 ? ` · ${hiddenCount} disembunyikan` : ""}
        </p>
        <Button onClick={add}>
          <PlusIcon className="size-4" strokeWidth={2} aria-hidden="true" />
          <span>Tambah menu</span>
        </Button>
      </div>

      {!menu.length && <p className={empty}>Belum ada menu. Tekan Tambah menu untuk membuat yang pertama.</p>}

      {groups.filter((g) => g.items.length).map((group) => (
        <section key={group.title}>
          <CategoryHeading>{group.title}</CategoryHeading>
          {group.items.map((item) => (
            <Button key={item.id} variant="row" size="row" onClick={() => open(item)}>
              <span className={`${rowText} ${item.active ? "" : "text-muted-foreground"}`}>
                <span className={item.active ? "font-medium text-foreground" : "line-through"}>
                  {itemName(item)}
                </span>
                {item.detail && <span className={`${muted} ml-1`}>{item.detail}</span>}
                {item.star && <Star />}
              </span>
              <span className="inline-flex shrink-0 items-center gap-2">
                {!item.active && (
                  <span className="inline-flex h-6 items-center rounded-sm bg-surface-muted px-2 text-xs font-medium text-muted-foreground">
                    Disembunyikan
                  </span>
                )}
                {(item.kind === "item" || item.kind === "addon") && (
                  <span className={item.active ? price : `${price} text-muted-foreground`}>{rupiah(item.price)}</span>
                )}
                <ChevronRightIcon className="size-4 text-muted-foreground" strokeWidth={2} aria-hidden="true" />
              </span>
            </Button>
          ))}
        </section>
      ))}

      {editing && (
        <AppDialog title={menu.some((m) => m.id === editing.id) ? "Ubah menu" : "Tambah menu"} onClose={close}>
          <form className={stack} onSubmit={save}>
            <Field>
              <FieldLabel htmlFor="kind">Jenis</FieldLabel>
              <NativeSelect id="kind" value={editing.kind} onChange={(e) => set({ kind: e.target.value as Kind })}>
                {KINDS.map(([kind, label]) => <NativeSelectOption key={kind} value={kind}>{label}</NativeSelectOption>)}
              </NativeSelect>
            </Field>
            {editing.kind === "item" && (
              <Field>
                <FieldLabel htmlFor="category">Kategori</FieldLabel>
                <Input
                  id="category"
                  list="categories"
                  value={editing.category}
                  maxLength={40}
                  onChange={(e) => set({ category: e.target.value })}
                />
                <datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="name">Nama</FieldLabel>
              <Input id="name" value={editing.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} />
            </Field>
            {editing.kind === "item" && (
              <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="variant">Varian</FieldLabel>
                  <Input
                    id="variant"
                    value={editing.variant}
                    placeholder="Contoh: Kuah Keju"
                    maxLength={30}
                    onChange={(e) => set({ variant: e.target.value })}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="detail">Keterangan</FieldLabel>
                  <Input
                    id="detail"
                    value={editing.detail}
                    placeholder="Contoh: isi 5 pcs"
                    maxLength={30}
                    onChange={(e) => set({ detail: e.target.value })}
                  />
                </Field>
              </div>
            )}
            {(editing.kind === "item" || editing.kind === "addon") && (
              <MoneyInput label="Harga" value={editing.price} onChange={(value) => set({ price: value })} />
            )}
            <div className="divide-y divide-border rounded-lg border border-border bg-surface-subtle px-3">
              {editing.kind === "item" && (
                <>
                  {checkbox("hasOptions", "Bisa pilih saus, topping, dan tambahan")}
                  {checkbox("star", "Tandai favorit")}
                </>
              )}
              {checkbox("active", "Tampilkan di kasir")}
            </div>
            <FieldError>{error}</FieldError>
            <Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan menu"}</Button>
          </form>
          {discarding && (
            <ConfirmDialog
              title="Buang perubahan?"
              description="Isian yang belum disimpan akan hilang."
              confirmLabel="Ya, buang"
              onClose={() => setDiscarding(false)}
              onConfirm={() => setEditing(null)}
            />
          )}
        </AppDialog>
      )}
    </div>
  );
}
