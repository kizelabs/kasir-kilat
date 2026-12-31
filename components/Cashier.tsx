"use client";
import { useState, type Dispatch, type SetStateAction } from "react";
import { Button } from "@/components/ui/button";
import { lineTotal, optionText, rupiah, shortPrice, subtotalOf, unitPrice } from "../lib/calc";
import { lineOf, productsOf, type Product } from "../lib/menu";
import type { Line, MenuItem, Sale } from "../lib/types";
import { AppDialog, CategoryHeading, ConfirmDialog, empty, grandTotal, muted, price, row, rowText, Star, stack, Stepper } from "./common";
import OptionsDialog from "./OptionsDialog";
import PayDialog from "./PayDialog";
import ReceiptDialog from "./ReceiptDialog";

export function addLine(cart: Line[], line: Line) {
  const same = cart.find((l) => l.key === line.key);
  if (!same) return [...cart, line];
  return cart.map((l) => (l === same ? { ...l, qty: Math.min(l.qty + line.qty, 999) } : l));
}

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
    <div className="tablet:grid tablet:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 px-4 pb-30 tablet:pb-8">
        {!products.length && (
          <div className={empty}>
            <p>{menuError || "Memuat menu..."}</p>
            {menuError && <Button variant="outline" onClick={onRetry}>Muat ulang menu</Button>}
          </div>
        )}
        {categories.map((category) => (
          <section key={category}>
            <CategoryHeading>{category}</CategoryHeading>
            {products.filter((p) => p.category === category).map((product) => (
              <ProductRow key={product.key} product={product} onPick={() => pick(product)} />
            ))}
          </section>
        ))}
      </div>

      <aside
        className="hidden tablet:sticky tablet:top-[var(--atas,57px)] tablet:flex tablet:h-[calc(100dvh-var(--atas,57px))] tablet:flex-col tablet:gap-3 tablet:border-l-2 tablet:border-foreground tablet:p-4"
        aria-label="Pesanan"
      >
        <h2 className="text-lg leading-tight font-bold">Pesanan</h2>
        {cartView}
      </aside>
      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t-2 border-foreground bg-background px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] tablet:hidden">
          <Button className="w-full justify-between" onClick={() => setCartOpen(true)}>
            <span>Lihat pesanan ({count})</span>
            <span className="tabular-nums">{rupiah(total)}</span>
          </Button>
        </div>
      )}

      {cartOpen && (
        <AppDialog title="Pesanan" onClose={() => setCartOpen(false)}>{cartView}</AppDialog>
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

function ProductRow({ product, onPick }: { product: Product; onPick: () => void }) {
  const { rows } = product;
  const variants = [...new Set(rows.map((r) => r.variant).filter(Boolean))];
  const lowest = Math.min(...rows.map((r) => r.price));
  const onePrice = rows.every((r) => r.price === lowest);
  return (
    <Button variant="row" size="row" onClick={onPick}>
      <span className={rowText}>
        <strong>{product.name}</strong>
        {rows.some((r) => r.star) && <Star />}
        <br />
        <span className={muted}>{variants.length ? variants.join(", ") : rows.map((r) => r.detail).join(", ")}</span>
      </span>
      <span className={price}>{onePrice ? shortPrice(lowest) : `mulai ${shortPrice(lowest)}`}</span>
    </Button>
  );
}

function Cart({ cart, setCart, onPay }: { cart: Line[]; setCart: Dispatch<SetStateAction<Line[]>>; onPay: () => void }) {
  const [removing, setRemoving] = useState<Line | null>(null);
  const [emptying, setEmptying] = useState(false);
  const setQty = (key: string, qty: number) => setCart((c) => c.map((l) => (l.key === key ? { ...l, qty } : l)));

  if (!cart.length) return <p className={empty}>Belum ada pesanan. Ketuk menu untuk menambahkan.</p>;
  return (
    <div className={`${stack} min-h-0 flex-1`}>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {cart.map((line) => (
          <li key={line.key} className={`${row} flex-wrap`}>
            <span className="min-w-0 grow basis-[55%] wrap-anywhere">
              <strong>{line.name}</strong> <span className={muted}>{line.detail}</span>
              <br />
              <span className={muted}>{optionText(line)}</span>
              <span className={`${muted} block tabular-nums`}>@ {rupiah(unitPrice(line))}</span>
            </span>
            <span className={price}>{rupiah(lineTotal(line))}</span>
            <Stepper
              className="ml-auto"
              label={`${line.name} ${line.detail}`}
              value={line.qty}
              max={999}
              onChange={(n) => setQty(line.key, n)}
              onRemove={() => setRemoving(line)}
            />
          </li>
        ))}
      </ul>
      <div className={grandTotal}>
        <span>Total</span>
        <span className="tabular-nums">{rupiah(subtotalOf(cart))}</span>
      </div>
      <Button onClick={onPay}>Bayar</Button>
      <Button variant="outline" onClick={() => setEmptying(true)}>Kosongkan pesanan</Button>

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
