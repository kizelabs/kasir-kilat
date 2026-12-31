"use client";
import { Icon } from "./Icon";
import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Button } from "@/components/ui/button";
import { lineTotal, optionText, rupiah, shortPrice, subtotalOf, unitPrice } from "../lib/calc";
import {
  captureFlipSnapshot,
  flyToCart,
  playFlipMorph,
  type FlipSnapshot,
  type RectLike,
} from "../lib/client/motion";
import { getMenuView, setMenuView, type MenuView } from "../lib/client/store";
import { lineOf, productsOf, type Product } from "../lib/menu";
import type { Line, MenuItem, Sale } from "../lib/types";
import { AppDialog, caption, cardList, CategoryHeading, ConfirmDialog, empty, grandTotal, muted, price, rowText, Star, Stepper, SwipeToDelete } from "./common";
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
  const [cartClosing, setCartClosing] = useState(false);
  const [cartHandoff, setCartHandoff] = useState(false);
  const [paying, setPaying] = useState(false);
  const [done, setDone] = useState<Sale | null>(null);
  const [activeCat, setActiveCat] = useState<string>("");
  const [view, setView] = useState<MenuView>(() => getMenuView());
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openPayAfterCartClose = useRef(false);
  const menuListRef = useRef<HTMLDivElement | null>(null);
  const cashierRootRef = useRef<HTMLDivElement | null>(null);
  const cartBarRef = useRef<HTMLDivElement | null>(null);
  const flipSnapshotRef = useRef<FlipSnapshot | null>(null);
  const flipAnimsRef = useRef<Animation[]>([]);

  const products = productsOf(menu);
  const categories = [...new Set(products.map((p) => p.category))];
  const count = cart.reduce((sum, l) => sum + l.qty, 0);
  const total = subtotalOf(cart);
  const currentCat = activeCat && categories.includes(activeCat) ? activeCat : (categories[0] ?? "");

  const qtyByItemId = new Map<string, number>();
  for (const line of cart) {
    qtyByItemId.set(line.itemId, (qtyByItemId.get(line.itemId) ?? 0) + line.qty);
  }

  useEffect(() => {
    if (categories.length <= 1) return;
    const headings = categories
      .map((c) => ({ category: c, el: document.getElementById(catId(c)) }))
      .filter((x): x is { category: string; el: HTMLElement } => Boolean(x.el));
    if (!headings.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length) {
          const hit = headings.find((h) => h.el === visible[0].target);
          if (hit) setActiveCat(hit.category);
        }
      },
      { rootMargin: "-96px 0px -65% 0px", threshold: 0 },
    );
    for (const h of headings) observer.observe(h.el);
    return () => observer.disconnect();
  }, [categories.join("|"), view]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  function notifyAdded(line: Line) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text: `+${line.qty} ${line.name}` });
    toastTimer.current = setTimeout(() => setToast(null), 1500);
  }

  function addToCart(line: Line, sourceRect?: RectLike | null) {
    setCart((c) => addLine(c, line));
    notifyAdded(line);
    if (sourceRect !== undefined) {
      flyToCart(sourceRect, `+${line.qty}`);
    }
  }

  function pick(product: Product, sourceRect: RectLike) {
    const [first, ...others] = product.rows;
    if (others.length || first.hasOptions) return setChoosing(product);
    addToCart(lineOf(first), sourceRect);
  }

  function payFromCartSheet() {
    openPayAfterCartClose.current = true;
    setCartHandoff(true);
    setCartClosing(true);
  }

  function openCartSheet() {
    setCartHandoff(false);
    setCartClosing(false);
    setCartOpen(true);
  }

  function changeView(next: MenuView) {
    if (next === view) return;
    flipSnapshotRef.current = captureFlipSnapshot(menuListRef.current);
    for (const anim of flipAnimsRef.current) anim.cancel();
    flipAnimsRef.current = [];
    setView(next);
    setMenuView(next);
  }

  useLayoutEffect(() => {
    const snapshot = flipSnapshotRef.current;
    if (!snapshot) return;
    flipSnapshotRef.current = null;
    flipAnimsRef.current = playFlipMorph(menuListRef.current, snapshot);
  }, [view]);

  useEffect(() => () => {
    for (const anim of flipAnimsRef.current) anim.cancel();
  }, []);

  useEffect(() => {
    const bar = cartBarRef.current;
    const root = cashierRootRef.current;
    if (!bar || !root || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const h = Math.ceil(bar.getBoundingClientRect().height);
      if (h > 0) root.style.setProperty("--bawah", `${h}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={cashierRootRef} className="tablet:grid tablet:grid-cols-[minmax(0,1fr)_384px]">
      <div className="min-w-0 px-4 pb-[calc(var(--bawah,74px_+_env(safe-area-inset-bottom))_+_32px)] tablet:px-6 tablet:pb-12">
        {!products.length && (
          <div className={`${empty} flex flex-col items-center gap-4`}>
            <p>{menuError || "Memuat menu..."}</p>
            {menuError && <Button variant="secondary" onClick={onRetry}>Muat ulang menu</Button>}
          </div>
        )}

        {products.length > 0 && (
          <div
            data-tab-subheader
            className="sticky top-[var(--atas,48px)] z-10 -mx-4 flex items-center gap-2 border-b border-border bg-surface-subheader px-4 py-2 tablet:-mx-6 tablet:px-6"
          >
            {categories.length > 1 ? (
              <nav aria-label="Kategori menu" className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
                {categories.map((category) => {
                  const active = category === currentCat;
                  return (
                    <a
                      key={category}
                      href={`#${catId(category)}`}
                      onClick={() => setActiveCat(category)}
                      aria-current={active ? "true" : undefined}
                      className={`inline-flex min-h-8 shrink-0 items-center rounded-md border px-3 py-1 text-sm font-medium transition-[background-color,border-color,color,scale,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)] active:scale-[0.96] ${
                        active
                          ? "border-foreground bg-foreground text-card shadow-xs"
                          : "border-border bg-card text-foreground-secondary hover:border-foreground/40 hover:bg-surface-subtle hover:text-foreground"
                      }`}
                    >
                      {category}
                    </a>
                  );
                })}
              </nav>
            ) : (
              <span className="flex-1" />
            )}
            <div
              role="group"
              aria-label="Tampilan menu"
              className="relative inline-grid shrink-0 grid-cols-2 overflow-hidden rounded-md border border-border-strong bg-card p-0.5 shadow-xs"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-[6px] bg-foreground transition-transform duration-400 ease-[var(--ease-spring)]"
                style={{ transform: view === "grid" ? "translate3d(100%, 0, 0)" : "translate3d(0, 0, 0)" }}
              />
              <button
                type="button"
                aria-label="Tampilan daftar"
                aria-pressed={view === "list"}
                title="Tampilan daftar"
                onClick={() => changeView("list")}
                className={`relative z-10 inline-flex h-7 w-9 cursor-pointer items-center justify-center rounded-[6px] transition-colors duration-[var(--duration-instant)] ease-[var(--ease-out)] after:absolute after:-inset-y-2 after:inset-x-0 active:scale-[0.94] ${
                  view === "list"
                    ? "text-card"
                    : "text-foreground-secondary hover:text-foreground"
                }`}
              >
                <Icon name="list" className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Tampilan grid"
                aria-pressed={view === "grid"}
                title="Tampilan grid"
                onClick={() => changeView("grid")}
                className={`relative z-10 inline-flex h-7 w-9 cursor-pointer items-center justify-center rounded-[6px] transition-colors duration-[var(--duration-instant)] ease-[var(--ease-out)] after:absolute after:-inset-y-2 after:inset-x-0 active:scale-[0.94] ${
                  view === "grid"
                    ? "text-card"
                    : "text-foreground-secondary hover:text-foreground"
                }`}
              >
                <Icon name="layout-grid" className="size-4" />
              </button>
            </div>
          </div>
        )}

        <div ref={menuListRef} data-tab-body>
          {categories.map((category) => {
            const items = products.filter((p) => p.category === category);
            return (
              <section key={category}>
                <div data-flip-id={`cat:${category}`} data-flip-scale="false">
                  <CategoryHeading id={catId(category)}>{category}</CategoryHeading>
                </div>
                {view === "grid" ? (
                  <div className="grid grid-cols-2 gap-3 pt-3 lg:grid-cols-3">
                    {items.map((product) => {
                      const inCart = product.rows.reduce((sum, r) => sum + (qtyByItemId.get(r.id) ?? 0), 0);
                      return (
                        <ProductCard
                          key={product.key}
                          product={product}
                          inCart={inCart}
                          onPick={(rect) => pick(product, rect)}
                        />
                      );
                    })}
                  </div>
                ) : (
                  <div className={cardList}>
                    {items.map((product) => {
                      const inCart = product.rows.reduce((sum, r) => sum + (qtyByItemId.get(r.id) ?? 0), 0);
                      return (
                        <ProductRow
                          key={product.key}
                          product={product}
                          inCart={inCart}
                          onPick={(rect) => pick(product, rect)}
                        />
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>

      <aside
        data-tab-aside
        className="hidden tablet:sticky tablet:top-[var(--atas,48px)] tablet:flex tablet:h-[calc(100dvh-var(--atas,48px))] tablet:flex-col tablet:gap-4 tablet:border-l tablet:border-border tablet:bg-card tablet:p-4"
        aria-label="Pesanan"
      >
        <div className="flex items-center justify-between gap-2">
          <div data-cart-target="tablet" className="inline-flex items-center gap-2">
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
        <Cart cart={cart} count={count} setCart={setCart} onPay={() => setPaying(true)} />
      </aside>

      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="motion-toast pointer-events-none fixed left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-foreground px-4 py-2 text-xs font-semibold text-card shadow-sm bottom-[calc(var(--bawah,74px_+_env(safe-area-inset-bottom))_+_12px)] tablet:bottom-6"
        >
          <Icon name="check" className="size-4 text-success-border" strokeWidth={2.5} />
          <span className="max-w-64 truncate">{toast.text}</span>
        </div>
      )}

      <div
        ref={cartBarRef}
        data-visible={count > 0}
        aria-hidden={count === 0}
        className="motion-bar fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] shadow-sm tablet:hidden"
      >
        <div className="flex items-center gap-2">
          <Button
            data-cart-target="mobile"
            variant="outline"
            tabIndex={count > 0 ? 0 : -1}
            aria-label={`Lihat pesanan (${count})`}
            onClick={openCartSheet}
          >
            <Icon name="shopping-bag" className="size-4" />
            <span
              key={count}
              className="motion-pop inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-foreground px-2 text-xs font-bold text-card tabular-nums"
            >
              {count}
            </span>
          </Button>
          <Button
            className="flex-1 justify-between"
            tabIndex={count > 0 ? 0 : -1}
            onClick={() => setPaying(true)}
          >
            <span>Bayar</span>
            <span key={total} className="motion-tick font-bold tabular-nums">{rupiah(total)}</span>
          </Button>
        </div>
      </div>

      {cartOpen && (
        <AppDialog
          title={`Pesanan (${count})`}
          open={!cartClosing}
          handoffOut={cartHandoff}
          onClose={() => {
            setCartOpen(false);
            setCartClosing(false);
            setCartHandoff(false);
            if (openPayAfterCartClose.current) {
              openPayAfterCartClose.current = false;
              setPaying(true);
            }
          }}
        >
          <Cart cart={cart} count={count} setCart={setCart} onPay={payFromCartSheet} />
        </AppDialog>
      )}
      {choosing && (
        <OptionsDialog
          product={choosing}
          menu={menu}
          onClose={() => setChoosing(null)}
          onAdd={(line, sourceRect) => {
            addToCart(line, sourceRect);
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

function ProductRow({ product, inCart, onPick }: { product: Product; inCart: number; onPick: (rect: RectLike) => void }) {
  const { rows } = product;
  const variants = [...new Set(rows.map((r) => r.variant).filter(Boolean))];
  const lowest = Math.min(...rows.map((r) => r.price));
  const onePrice = rows.every((r) => r.price === lowest);
  const subtitle = variants.length ? variants.join(", ") : rows.map((r) => r.detail).filter(Boolean).join(", ");
  const hasDialog = rows.length > 1 || rows[0]?.hasOptions;

  return (
    <Button
      data-flip-id={`prod:${product.key}`}
      variant="row"
      size="row"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        onPick({ left: r.left, top: r.top, width: r.width, height: r.height });
      }}
    >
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
        {hasDialog && <Icon name="chevron-right" className="size-4 text-muted-foreground" />}
      </span>
    </Button>
  );
}

function ProductCard({ product, inCart, onPick }: { product: Product; inCart: number; onPick: (rect: RectLike) => void }) {
  const { rows } = product;
  const variants = [...new Set(rows.map((r) => r.variant).filter(Boolean))];
  const lowest = Math.min(...rows.map((r) => r.price));
  const onePrice = rows.every((r) => r.price === lowest);
  const subtitle = variants.length ? variants.join(", ") : rows.map((r) => r.detail).filter(Boolean).join(", ");
  const hasDialog = rows.length > 1 || rows[0]?.hasOptions;

  return (
    <button
      type="button"
      data-flip-id={`prod:${product.key}`}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        onPick({ left: r.left, top: r.top, width: r.width, height: r.height });
      }}
      className={`flex min-h-28 cursor-pointer flex-col justify-between gap-2 rounded-xl border p-3 text-left select-none transition-[background-color,border-color,box-shadow,scale,transform] duration-[var(--duration-instant)] ease-[var(--ease-out)] active:scale-[0.97] ${
        inCart > 0
          ? "border-primary-border bg-card ring-1 ring-primary-border shadow-xs hover:bg-primary-soft/40"
          : "border-border bg-card shadow-xs hover:border-foreground/40 hover:bg-surface-subtle/40"
      }`}
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <span className="min-w-0 flex-1 text-sm leading-snug font-semibold wrap-anywhere text-foreground">
            {product.name}
            {rows.some((r) => r.star) && <Star />}
          </span>
          {inCart > 0 && (
            <span
              key={inCart}
              className="motion-pop inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-primary px-2 text-xs font-bold text-primary-foreground tabular-nums"
              aria-label={`${inCart} di pesanan`}
            >
              {inCart}
            </span>
          )}
        </div>
        {subtitle && (
          <span className="line-clamp-2 text-xs leading-snug wrap-anywhere text-muted-foreground">
            {subtitle}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-1 border-t border-border/70 pt-2">
        <span className={price}>{onePrice ? shortPrice(lowest) : `mulai ${shortPrice(lowest)}`}</span>
        {hasDialog && <Icon name="chevron-right" className="size-4 shrink-0 text-muted-foreground" />}
      </div>
    </button>
  );
}

function Cart({ cart, count, setCart, onPay }: {
  cart: Line[];
  count: number;
  setCart: Dispatch<SetStateAction<Line[]>>;
  onPay: () => void;
}) {
  const [removing, setRemoving] = useState<Line | null>(null);
  const [emptying, setEmptying] = useState(false);
  const setQty = (key: string, qty: number) => setCart((c) => c.map((l) => (l.key === key ? { ...l, qty } : l)));
  const total = subtotalOf(cart);

  if (!cart.length) {
    return (
      <div className={`${empty} flex flex-1 flex-col items-center justify-center gap-3`}>
        <Icon name="shopping-bag" className="size-8 text-border-strong" strokeWidth={1.5} />
        <p>Belum ada pesanan.<br />Ketuk menu untuk menambahkan.</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <span className={caption}>{count} porsi · {cart.length} baris</span>
        <Button variant="destructive-ghost" size="sm" onClick={() => setEmptying(true)}>
          <Icon name="trash-2" className="size-4" />
          <span>Kosongkan</span>
        </Button>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto">
        {cart.map((line) => {
          const opts = optionText(line);
          const showUnit = line.qty > 1 || line.addons.length > 0;
          return (
            <li key={line.key} className="motion-enter border-b border-border">
              <SwipeToDelete label={`${line.name} ${line.detail}`.trim()} onDelete={() => setRemoving(line)}>
                <div className="flex flex-col gap-2 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 wrap-anywhere">
                      <strong className="text-sm font-semibold text-foreground">{line.name}</strong>
                      {line.detail && <span className={`${caption} ml-1`}>{line.detail}</span>}
                    </div>
                    <span key={line.qty} className={`${price} motion-tick`}>{rupiah(lineTotal(line))}</span>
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
                </div>
              </SwipeToDelete>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-3 border-t border-border pt-3">
        <div className={grandTotal}>
          <span>Total</span>
          <span key={total} className="motion-tick tabular-nums">{rupiah(total)}</span>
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
