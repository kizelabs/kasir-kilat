"use client";
import { Icon } from "./Icon";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { rupiah } from "../lib/calc";
import { itemName } from "../lib/menu";
import type { Kind, MenuItem } from "../lib/types";
import { AppDialog, cardList, CategoryHeading, ConfirmDialog, empty, MoneyInput, muted, price, rowText, Star, stack, SwipeToDelete } from "./common";

const KINDS: [Kind, string][] = [["item", "Menu"], ["sauce", "Saus"], ["topping", "Topping"], ["addon", "Tambahan berbayar"]];

export default function MenuAdmin({ menu, onSaved, onExpired }: {
  menu: MenuItem[];
  onSaved: () => Promise<void>;
  onExpired: () => void;
}) {
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [original, setOriginal] = useState<MenuItem | null>(null);
  const [closing, setClosing] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [deletingItem, setDeletingItem] = useState(false);
  const [swipedItem, setSwipedItem] = useState<MenuItem | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<{ name: string; count: number } | null>(null);
  const [error, setError] = useState("");
  const [pageError, setPageError] = useState("");
  const [busy, setBusy] = useState(false);
  const categories = [...new Set(menu.filter((m) => m.kind === "item").map((m) => m.category))];
  const hiddenCount = menu.filter((m) => !m.active).length;
  const set = (patch: Partial<MenuItem>) => setEditing((item) => item && { ...item, ...patch });
  const isExisting = Boolean(editing && menu.some((m) => m.id === editing.id));

  function open(item: MenuItem) {
    setError("");
    setPageError("");
    setClosing(false);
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

  function canClose() {
    if (JSON.stringify(editing) !== JSON.stringify(original)) {
      setDiscarding(true);
      return false;
    }
    return true;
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
      setClosing(true);
    } catch {
      setError("Tidak ada koneksi. Perubahan menu butuh internet.");
    } finally {
      setBusy(false);
    }
  }

  async function removeItemById(id: string, fromDialog: boolean) {
    setBusy(true);
    if (fromDialog) setError("");
    else setPageError("");
    try {
      const response = await fetch("/api/menu", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (response.status === 401) return onExpired();
      if (!response.ok) {
        const msg = (await response.json().catch(() => ({}))).error ?? "Menu gagal dihapus.";
        if (fromDialog) setError(msg);
        else setPageError(msg);
        return;
      }
      await onSaved();
      if (fromDialog) setClosing(true);
    } catch {
      const msg = "Tidak ada koneksi. Menghapus menu butuh internet.";
      if (fromDialog) setError(msg);
      else setPageError(msg);
    } finally {
      setBusy(false);
    }
  }

  async function removeCategory(categoryName: string) {
    setBusy(true);
    setPageError("");
    try {
      const response = await fetch("/api/menu", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: categoryName }),
      });
      if (response.status === 401) return onExpired();
      if (!response.ok) return setPageError((await response.json().catch(() => ({}))).error ?? "Kategori gagal dihapus.");
      await onSaved();
    } catch {
      setPageError("Tidak ada koneksi. Menghapus kategori butuh internet.");
    } finally {
      setBusy(false);
    }
  }

  const groups = [
    ...categories.map((c) => ({
      title: c,
      deletableCategory: true,
      items: menu.filter((m) => m.kind === "item" && m.category === c),
    })),
    ...KINDS.slice(1).map(([kind, title]) => ({
      title,
      deletableCategory: false,
      items: menu.filter((m) => m.kind === kind),
    })),
  ];

  const checkbox = (id: "hasOptions" | "star" | "active", label: string) => (
    <Field orientation="horizontal" className="min-h-12 py-2">
      <Checkbox id={id} checked={editing?.[id] ?? false} onCheckedChange={(checked) => set({ [id]: checked })} />
      <FieldLabel htmlFor={id} className="cursor-pointer font-normal text-foreground">{label}</FieldLabel>
    </Field>
  );

  return (
    <div>
      <div data-tab-subheader className="border-b border-border bg-surface-subheader">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 tablet:px-6">
          <p className={muted}>
            {menu.length} item{hiddenCount > 0 ? ` · ${hiddenCount} disembunyikan` : ""}
          </p>
          <Button size="sm" onClick={add} disabled={busy}>
            <Icon name="plus" className="size-4" />
            <span>Tambah menu</span>
          </Button>
        </div>
      </div>

      <div data-tab-body className="mx-auto max-w-4xl px-4 pb-12 tablet:px-6">

      {pageError && (
        <Alert variant="destructive" className="mt-4">
          <Icon name="alert-circle" className="size-4 shrink-0" />
          <span>{pageError}</span>
        </Alert>
      )}

      {!menu.length && <p className={empty}>Belum ada menu. Tekan Tambah menu untuk membuat yang pertama.</p>}

      {groups.filter((g) => g.items.length).map((group) => (
        <section key={group.title}>
          {group.deletableCategory ? (
            <div className="flex items-end justify-between gap-3 border-b-2 border-border-strong pt-6 pb-2">
              <h2 className="font-marker text-2xl leading-tight tracking-[0.01em] text-foreground">
                {group.title}
              </h2>
              <Button
                variant="destructive-ghost"
                size="icon-sm"
                disabled={busy}
                aria-label={`Hapus kategori ${group.title}`}
                title={`Hapus kategori ${group.title}`}
                onClick={() => setDeletingCategory({ name: group.title, count: group.items.length })}
              >
                <Icon name="trash-2" className="size-4" />
              </Button>
            </div>
          ) : (
            <CategoryHeading>{group.title}</CategoryHeading>
          )}

          <div className={cardList}>
            {group.items.map((item) => (
              <SwipeToDelete
                key={item.id}
                label={`${itemName(item)} ${item.detail}`.trim()}
                disabled={busy}
                className="border-b border-border last:border-b-0"
                onDelete={() => setSwipedItem(item)}
              >
                <Button variant="row" size="row" className="border-b-0" onClick={() => open(item)}>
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
                    <Icon name="chevron-right" className="size-4 text-muted-foreground" />
                  </span>
                </Button>
              </SwipeToDelete>
            ))}
          </div>
        </section>
      ))}

      {editing && (
        <AppDialog
          title={isExisting ? "Ubah menu" : "Tambah menu"}
          open={!closing}
          onBeforeClose={canClose}
          onClose={() => {
            setEditing(null);
            setClosing(false);
          }}
        >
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
            {isExisting && (
              <div className="border-t border-border pt-3 text-center">
                <Button
                  type="button"
                  variant="destructive-ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => setDeletingItem(true)}
                >
                  <Icon name="trash-2" className="size-4" />
                  <span>Hapus menu ini</span>
                </Button>
              </div>
            )}
          </form>
          {discarding && (
            <ConfirmDialog
              title="Buang perubahan?"
              description="Isian yang belum disimpan akan hilang."
              confirmLabel="Ya, buang"
              onClose={() => setDiscarding(false)}
              onConfirm={() => setClosing(true)}
            />
          )}
          {deletingItem && (
            <ConfirmDialog
              title="Hapus menu ini?"
              description={`${`${itemName(editing)} ${editing.detail}`.trim()} akan dihapus permanen. Riwayat transaksi lama tetap tersimpan.`}
              confirmLabel="Ya, hapus"
              onClose={() => setDeletingItem(false)}
              onConfirm={() => removeItemById(editing.id, true)}
            />
          )}
        </AppDialog>
      )}

      {swipedItem && (
        <ConfirmDialog
          title="Hapus menu ini?"
          description={`${`${itemName(swipedItem)} ${swipedItem.detail}`.trim()} akan dihapus permanen. Riwayat transaksi lama tetap tersimpan.`}
          confirmLabel="Ya, hapus"
          onClose={() => setSwipedItem(null)}
          onConfirm={() => removeItemById(swipedItem.id, false)}
        />
      )}

      {deletingCategory && (
        <ConfirmDialog
          title={`Hapus kategori ${deletingCategory.name}?`}
          description={`Semua ${deletingCategory.count} menu di kategori ini akan dihapus permanen. Riwayat transaksi lama tetap tersimpan.`}
          confirmLabel="Ya, hapus kategori"
          onClose={() => setDeletingCategory(null)}
          onConfirm={() => removeCategory(deletingCategory.name)}
        />
      )}
      </div>
    </div>
  );
}
