"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { bluetoothSupported, choosePrinter, printerName } from "../lib/client/printer";
import * as store from "../lib/client/store";
import type { Line, MenuItem, Role } from "../lib/types";
import Cashier from "./Cashier";
import { ConfirmDialog, empty } from "./common";
import Login from "./Login";
import MenuAdmin from "./MenuAdmin";
import Reports from "./Reports";

const TABS = [["kasir", "Kasir"], ["laporan", "Laporan"], ["menu", "Menu"]] as const;
type Tab = (typeof TABS)[number][0];

export default function App() {
  const [ready, setReady] = useState(false);
  const [role, setRoleState] = useState<Role | null>(null);
  const [tab, setTab] = useState<Tab>("kasir");
  const [menu, setMenuState] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<Line[]>([]);
  const [menuError, setMenuError] = useState("");
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState("");
  const [printer, setPrinter] = useState("");
  const [leaving, setLeaving] = useState(false);
  const header = useRef<HTMLElement>(null);

  const changeRole = useCallback((next: Role | null) => {
    store.setRole(next);
    setRoleState(next);
    setTab("kasir");
  }, []);

  const expired = useCallback(() => {
    setNote("Sesi berakhir. Masuk lagi; transaksi yang tersimpan tidak hilang.");
    changeRole(null);
  }, [changeRole]);

  const loadMenu = useCallback(async () => {
    setMenuError("");
    try {
      const response = await fetch("/api/menu");
      if (response.status === 401) return expired();
      if (!response.ok) throw new Error();
      const { items } = await response.json();
      store.setMenu(items);
      setMenuState(items);
      if (!items.length) setMenuError("Menu masih kosong. Jalankan npm run db:migrate.");
    } catch {
      setMenuError("Menu gagal dimuat. Periksa koneksi internet.");
    }
  }, [expired]);

  const syncNow = useCallback(async () => {
    const result = await store.sync();
    if (result === "unauthorized") expired();
    setNotice(result === "rejected" ? "Ada transaksi yang ditolak server. Data tetap tersimpan di perangkat ini." : "");
    setPending(store.pendingCount());
  }, [expired]);

  useEffect(() => {
    setRoleState(store.getRole());
    setMenuState(store.getMenu());
    setPending(store.pendingCount());
    setOnline(navigator.onLine);
    setReady(true);

    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").then(async () => {
        await navigator.serviceWorker.ready;
        await document.fonts.ready;
        // Files loaded before the worker took control are cached here, so the first visit works offline.
        const cache = await caches.open("kasir-v1");
        const files = performance.getEntriesByType("resource").map((e) => e.name).filter((u) => u.includes("/_next/static/"));
        await Promise.allSettled(files.map((file) => cache.add(file)));
      });
    }
  }, []);

  useEffect(() => {
    if (!role) return;
    loadMenu();
    syncNow();
    const onOnline = () => {
      setOnline(true);
      syncNow();
      loadMenu();
    };
    const onOffline = () => setOnline(false);
    const onSales = () => setPending(store.pendingCount());
    const timer = setInterval(() => store.pendingCount() && syncNow(), 30000);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("kasir:sales", onSales);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("kasir:sales", onSales);
    };
  }, [role, loadMenu, syncNow]);

  useEffect(() => {
    if (!header.current) return;
    const observer = new ResizeObserver(([entry]) =>
      document.documentElement.style.setProperty("--atas", `${entry.borderBoxSize[0].blockSize}px`),
    );
    observer.observe(header.current);
    return () => observer.disconnect();
  }, [role]);

  async function connectPrinter() {
    try {
      await choosePrinter();
      setPrinter(printerName() || "Printer");
      setNotice("");
    } catch (error) {
      if (error instanceof Error && error.name !== "NotFoundError") setNotice(error.message);
    }
  }

  async function logout() {
    try {
      const response = await fetch("/api/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      setNote("");
      setCart([]);
      changeRole(null);
    } catch {
      setNotice("Keluar butuh koneksi internet.");
    }
  }

  if (!ready) return <p className={empty}>Membuka kasir...</p>;
  if (!role) return <Login note={note} onLogin={(next) => { setNote(""); changeRole(next); }} />;

  const page =
    tab === "laporan" && role === "owner" ? <Reports onExpired={expired} onChanged={syncNow} />
    : tab === "menu" && role === "owner" ? <MenuAdmin menu={menu} onSaved={loadMenu} onExpired={expired} />
    : <Cashier menu={menu} cart={cart} setCart={setCart} menuError={menuError} onRetry={loadMenu} onSaved={syncNow} />;

  return (
    <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
      <header className="sticky top-0 z-2 border-b border-border bg-background px-3 pt-[env(safe-area-inset-top)]" ref={header}>
        <div className="flex min-h-14 flex-wrap items-center gap-2">
          <h1 className="mr-auto text-base font-bold text-primary">JIU DIM SUM</h1>
          <Button variant="outline" size="sm" onClick={connectPrinter} disabled={!bluetoothSupported()}>
            {!bluetoothSupported() ? "Bluetooth tidak didukung" : printer ? `Printer: ${printer}` : "Hubungkan printer"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setLeaving(true)} disabled={!online}>Keluar</Button>
        </div>
        {role === "owner" && (
          <TabsList aria-label="Halaman">
            {TABS.map(([id, label]) => (
              <TabsTrigger key={id} value={id}>{label}</TabsTrigger>
            ))}
          </TabsList>
        )}
      </header>
      {(!online || pending > 0 || notice) && (
        <Alert role="status" className="flex flex-wrap items-center gap-2 rounded-none border-0 bg-primary-soft px-3 py-1.5 text-[13px]">
          <span>
            {!online && "Offline. "}
            {pending > 0 && `${pending} transaksi tersimpan di perangkat, belum terkirim. `}
            {notice}
          </span>
          {online && pending > 0 && <Button variant="outline" size="sm" onClick={syncNow}>Kirim sekarang</Button>}
        </Alert>
      )}
      <main>{role === "owner" ? <TabsContent value={tab}>{page}</TabsContent> : page}</main>
      {leaving && (
        <ConfirmDialog
          title="Keluar dari kasir?"
          description={cart.length ? "Pesanan yang belum dibayar akan dihapus." : "Untuk masuk lagi, PIN dan internet diperlukan."}
          confirmLabel="Ya, keluar"
          onClose={() => setLeaving(false)}
          onConfirm={logout}
        />
      )}
    </Tabs>
  );
}
