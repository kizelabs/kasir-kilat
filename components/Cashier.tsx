"use client";
import { ChevronRightIcon, ShoppingBagIcon, Trash2Icon } from "lucide-react";
import { useState, type Dispatch, type SetStateAction } from "react";
import { Button } from "@/components/ui/button";
import { lineTotal, optionText, rupiah, shortPrice, subtotalOf, unitPrice } from "../lib/calc";
import { lineOf, productsOf, type Product } from "../lib/menu";
import type { Line, MenuItem, Sale } from "../lib/types";
import { AppDialog, caption, CategoryHeading, ConfirmDialog, empty, grandTotal, muted, price, rowText, Star, Stepper } from "./common";
import OptionsDialog from "./OptionsDialog";
import PayDialog from "./PayDialog";
import ReceiptDialog from "./ReceiptDialog";

export function addLine(cart: Line[], line: Line) {
  const same = cart.find((l) => l.key === line.key);
  if (!same) return [...cart, line];
  return cart.map((l) => (l === same ? { ...l, qty: Math.min(l.qty + line.qty, 999) } : l));
}

const catId = (category: string) => `cat-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

export default function Cashier({ menu, cart, setCart, menuError, onRetry, onSaved }: {
  menu: MenuItem[];
  cart: Line[];
  setCart: Dispatch<SetStateAction<Line[]>>;
  menuError: string;
  onRetry: () => void;
  onSaved: () => void;
}) {
  const [choosing, setChoosing] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [done, setDone] = useState<Sale | null>(null);
  const products = productsOf(menu);
  const categories = [...new Set(products.map((p) => p.category))];
  const count = cart.reduce((sum, l) => sum + l.qty, 0);
  const total = subtotalOf(cart);

  const qtyByItemId = new Map<string, number>();
  for (const line of cart) {
    qtyByItemId.set(line.itemId, (qtyByItemId.get(line.itemId) ?? 0) + line.qty);
  }

  function pick(product: Product) {
    const [first, ...others] = product.rows;
    if (others.length || first.hasOptions) return setChoosing(product);
    setCart((c) => addLine(c, lineOf(first)));
  }

  function pay() {
    setCartOpen(false);
    setPaying(true);
  }

  const cartView = <Cart cart={cart} setCart={setCart} onPay={pay} />;

  return (
    <div className="tablet:grid tablet:grid-cols-[minmax(0,1fr)_384px]">
      <div className="min-w-0 px-4 pb-24 tablet:px-6 tablet:pb-12">
        {!products.length && (
          <div className={`${empty} flex flex-col items-center gap-4`}>
            <p>{menuError || "Memuat menu..."}</p>
            {menuError && <Button variant="secondary" onClick={onRetry}>Muat ulang menu</Button>}
          </div>
        )}

        {categories.length > 1 && (
          <nav aria-label="Kategori menu" className="flex gap-2 overflow-x-auto pt-4 pb-2">
            {categories.map((category) => (
              <a
                key={category}
                href={`#${catId(category)}`}
                className="inline-flex min-h-8 shrink-0 items-center rounded-md border border-border bg-surface-subtle px-3 py-1 text-sm font-medium text-foreground-secondary transition-[background-color,border-color,color] duration-[var(--duration-instant)] ease-[var(--ease-out)] hover:border-foreground/40 hover:bg-surface-hover hover:text-foreground"
              >
                {category}
              </a>
            ))}
          </nav>
        )}

        {categories.map((category) => (
          <section key={category}>
            <CategoryHeading id={catId(category)}>{category}</CategoryHeading>
            {products
              .filter((p) => p.category === category)
              .map((product) => {
                const inCart = product.rows.reduce((sum, r) => sum + (qtyByItemId.get(r.id) ?? 0), 0);
                return <ProductRow key={product.key} product={product} inCart={inCart} onPick={() => pick(product)} />;
              })}
          </section>
        ))}
      </div>

      <aside
        className="hidden tablet:sticky tablet:top-[var(--atas,48px)] tablet:flex tablet:h-[calc(100dvh-var(--atas,48px))] tablet:flex-col tablet:gap-4 tablet:border-l-2 tablet:border-foreground tablet:bg-surface-subtle/40 tablet:p-4"
        aria-label="Pesanan"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-lg leading-snug font-semibold tracking-[-0.01em]">Pesanan</h2>
            {count > 0 && (
              <span
                key={count}
                className="motion-pop inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-2 text-xs font-bold text-primary-foreground tabular-nums"
              >
                {count}
              </span>
            )}
          </div>
        </div>
        {cartView}
      </aside>

      {count > 0 && (
        <div className="motion-sheet-up fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] shadow-sm tablet:hidden">
          <Button className="w-full justify-between" onClick={() => setCartOpen(true)}>
            <span className="inline-flex items-center gap-2">
              <ShoppingBagIcon className="size-4" strokeWidth={2} aria-hidden="true" />
              <span>Lihat pesanan</span>
              <span
                key={count}
                className="motion-pop inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary-foreground/20 px-2 text-xs font-bold tabular-nums"
              >
                {count}
              </span>
            </span>
            <span className="font-bold tabular-nums">{rupiah(total)}</span>
          </Button>
        </div>
      )}

      {cartOpen && (
        <AppDialog title={`Pesanan (${count})`} onClose={() => setCartOpen(false)}>
          {cartView}
        </AppDialog>
      )}
      {choosing && (
        <OptionsDialog
          product={choosing}
          menu={menu}
          onClose={() => setChoosing(null)}
          onAdd={(line) => {
            setCart((c) => addLine(c, line));
            setChoosing(null);
          }}
        />
      )}
      {paying && (
        <PayDialog
          cart={cart}
          onClose={() => setPaying(false)}
          onPaid={(sale) => {
            setPaying(false);
            setCart([]);
            setDone(sale);
            onSaved();
          }}
        />
      )}
      {done && <ReceiptDialog sale={done} title="Transaksi tersimpan" onClose={() => setDone(null)} />}
    </div>
  );
}

function ProductRow({ product, inCart, onPick }: { product: Product; inCart: number; onPick: () => void }) {
  const { rows } = product;
  const variants = [...new Set(rows.map((r) => r.variant).filter(Boolean))];
  const lowest = Math.min(...rows.map((r) => r.price));
  const onePrice = rows.every((r) => r.price === lowest);
  const subtitle = variants.length ? variants.join(", ") : rows.map((r) => r.detail).filter(Boolean).join(", ");
  const hasDialog = rows.length > 1 || rows[0]?.hasOptions;

  return (
    <Button variant="row" size="row" onClick={onPick}>
      <span className={rowText}>
        <span className="inline-flex flex-wrap items-center gap-1">
          <strong className="font-semibold text-foreground">{product.name}</strong>
          {rows.some((r) => r.star) && <Star />}
          {inCart > 0 && (
            <span
              key={inCart}
              className="motion-pop ml-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-2 text-xs font-bold text-primary-foreground tabular-nums"
              aria-label={`${inCart} di pesanan`}
            >
              {inCart}
            </span>
          )}
        </span>
        {subtitle && <span className={`${muted} block`}>{subtitle}</span>}
      </span>
      <span className="inline-flex shrink-0 items-center gap-1">
        <span className={price}>{onePrice ? shortPrice(lowest) : `mulai ${shortPrice(lowest)}`}</span>
        {hasDialog && <ChevronRightIcon className="size-4 text-muted-foreground" strokeWidth={2} aria-hidden="true" />}
      </span>
    </Button>
  );
}

function Cart({ cart, setCart, onPay }: { cart: Line[]; setCart: Dispatch<SetStateAction<Line[]>>; onPay: () => void }) {
  const [removing, setRemoving] = useState<Line | null>(null);
  const [emptying, setEmptying] = useState(false);
  const setQty = (key: string, qty: number) => setCart((c) => c.map((l) => (l.key === key ? { ...l, qty } : l)));

  if (!cart.length) {
    return (
      <div className={`${empty} flex flex-1 flex-col items-center justify-center gap-3`}>
        <ShoppingBagIcon className="size-8 text-border-strong" strokeWidth={1.5} aria-hidden="true" />
        <p>Belum ada pesanan.<br />Ketuk menu untuk menambahkan.</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <span className={caption}>{cart.length} baris menu</span>
        <Button variant="destructive-ghost" size="sm" onClick={() => setEmptying(true)}>
          <Trash2Icon className="size-4" strokeWidth={2} aria-hidden="true" />
          <span>Kosongkan</span>
        </Button>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto">
        {cart.map((line) => {
          const opts = optionText(line);
          const showUnit = line.qty > 1 || line.addons.length > 0;
          return (
            <li key={line.key} className="motion-enter flex flex-col gap-2 border-b border-border py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 wrap-anywhere">
                  <strong className="text-sm font-semibold text-foreground">{line.name}</strong>
                  {line.detail && <span className={`${caption} ml-1`}>{line.detail}</span>}
                </div>
                <span className={price}>{rupiah(lineTotal(line))}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  {opts && <span className={`${caption} block wrap-anywhere`}>{opts}</span>}
                  {showUnit && <span className={`${caption} block tabular-nums`}>@ {rupiah(unitPrice(line))}</span>}
                </div>
                <Stepper
                  className="shrink-0"
                  label={`${line.name} ${line.detail}`}
                  value={line.qty}
                  max={999}
                  onChange={(n) => setQty(line.key, n)}
                  onRemove={() => setRemoving(line)}
                />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-3 border-t border-border pt-3">
        <div className={grandTotal}>
          <span>Total</span>
          <span className="tabular-nums">{rupiah(subtotalOf(cart))}</span>
        </div>
        <Button className="w-full" onClick={onPay}>Bayar</Button>
      </div>

      {removing && (
        <ConfirmDialog
          title="Hapus dari pesanan?"
          description={[`${removing.name} ${removing.detail}`.trim(), optionText(removing)].filter(Boolean).join(", ")}
          confirmLabel="Ya, hapus"
          onClose={() => setRemoving(null)}
          onConfirm={() => setCart((c) => c.filter((l) => l.key !== removing.key))}
        />
      )}
      {emptying && (
        <ConfirmDialog
          title="Kosongkan pesanan?"
          description="Semua menu di pesanan ini akan dihapus."
          confirmLabel="Ya, kosongkan"
          onClose={() => setEmptying(false)}
          onConfirm={() => setCart([])}
        />
      )}
    </div>
  );
}
