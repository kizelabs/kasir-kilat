"use client";
import { Icon } from "./Icon";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { animateTabEnter, installTriggerTracking } from "../lib/client/motion";
import { bluetoothSupported, choosePrinter, printerName, ThermerNotInstalledError, thermerSupported } from "../lib/client/printer";
import { connectRealtime, REALTIME_MENU_EVENT } from "../lib/client/realtime";
import * as store from "../lib/client/store";
import type { Line, MenuItem, Role } from "../lib/types";
import Cashier from "./Cashier";
import { ConfirmDialog, empty } from "./common";
import History from "./History";
import Login from "./Login";
import MenuAdmin from "./MenuAdmin";
import PullToRefresh from "./PullToRefresh";
import Reports from "./Reports";
import ThermerDialog from "./ThermerDialog";

const OWNER_TABS = [["kasir", "Kasir"], ["riwayat", "Riwayat"], ["laporan", "Laporan"], ["menu", "Menu"]] as const;
type Tab = (typeof OWNER_TABS)[number][0];
const TAB_ORDER: readonly Tab[] = ["kasir", "riwayat", "laporan", "menu"];

export default function App() {
  const [ready, setReady] = useState(false);
  const [role, setRoleState] = useState<Role | null>(null);
  const [tab, setTab] = useState<Tab>("kasir");
  const [tabDir, setTabDir] = useState<-1 | 0 | 1>(0);
  const [menu, setMenuState] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<Line[]>([]);
  const [menuError, setMenuError] = useState("");
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState("");
  const [printer, setPrinter] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [showIosInstall, setShowIosInstall] = useState(false);
  const [showThermerInstall, setShowThermerInstall] = useState(false);
  const [iosStandalone, setIosStandalone] = useState(false);
  const header = useRef<HTMLElement>(null);
  const pageContainerRef = useRef<HTMLDivElement | null>(null);
  const tabRef = useRef(tab);
  tabRef.current = tab;

  const switchTab = useCallback((next: Tab) => {
    if (tabRef.current === next) return;
    const dir = TAB_ORDER.indexOf(next) >= TAB_ORDER.indexOf(tabRef.current) ? 1 : -1;
    setTabDir(dir);
    setTab(next);
  }, []);

  const changeRole = useCallback((next: Role | null) => {
    store.setRole(next);
    setRoleState(next);
    setTabDir(0);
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
    installTriggerTracking();
    setRoleState(store.getRole());
    setMenuState(store.getMenu());
    setPending(store.pendingCount());
    setOnline(navigator.onLine);
    const ua = navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const standalone =
      (navigator as Navigator & { standalone?: boolean }).standalone === true ||
      window.matchMedia("(display-mode: standalone)").matches;
    const dismissed = localStorage.getItem("kasir.iosInstallDismissed") === "1";
    setIosStandalone(isIos && standalone);
    setShowIosInstall(isIos && !standalone && !dismissed);
    setReady(true);

    const preventGesture = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", preventGesture, { passive: false });

    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").then(async () => {
        await navigator.serviceWorker.ready;
        await document.fonts.ready;
        // Files loaded before the worker took control are cached here, so the first visit works offline.
        const cache = await caches.open("kasir-v5");
        const files = performance.getEntriesByType("resource").map((e) => e.name).filter((u) => u.includes("/_next/static/"));
        await Promise.allSettled(["/icons.svg?v=2", ...files].map((file) => cache.add(file)));
      });
    }
    return () => document.removeEventListener("gesturestart", preventGesture);
  }, []);

  useEffect(() => {
    if (!role) return;
    loadMenu();
    syncNow();
    const disconnectRealtime = connectRealtime();
    const onOnline = () => {
      setOnline(true);
      syncNow();
      loadMenu();
    };
    const onOffline = () => setOnline(false);
    const onSales = () => setPending(store.pendingCount());
    const onMenuRealtime = () => loadMenu();
    const onVisibility = () => {
      if (!document.hidden && navigator.onLine) {
        if (store.pendingCount()) syncNow();
      }
    };
    const timer = setInterval(() => store.pendingCount() && syncNow(), 30000);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("kasir:sales", onSales);
    window.addEventListener(REALTIME_MENU_EVENT, onMenuRealtime);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      disconnectRealtime();
      clearInterval(timer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("kasir:sales", onSales);
      window.removeEventListener(REALTIME_MENU_EVENT, onMenuRealtime);
      document.removeEventListener("visibilitychange", onVisibility);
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

  useLayoutEffect(() => {
    if (!role || tabDir === 0 || !pageContainerRef.current) return;
    const anims = animateTabEnter(pageContainerRef.current, tabDir);
    return () => {
      for (const anim of anims) anim.cancel();
    };
  }, [role, tab, tabDir]);

  async function connectPrinter() {
    try {
      await choosePrinter();
      if (!thermerSupported()) setPrinter(printerName() || "Printer");
      setNotice("");
    } catch (error) {
      if (error instanceof ThermerNotInstalledError) {
        setShowThermerInstall(true);
      } else if (error instanceof Error && error.name !== "NotFoundError") {
        setNotice(error.message);
      }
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

  function dismissIosInstall() {
    localStorage.setItem("kasir.iosInstallDismissed", "1");
    setShowIosInstall(false);
  }

  if (!ready) return <p className={empty}>Membuka kasir...</p>;
  if (!role) {
    return (
      <>
        <PullToRefresh enabled={iosStandalone} hasCart={false} hasHeader={false} />
        <Login note={note} onLogin={(next) => { setNote(""); changeRole(next); }} />
      </>
    );
  }

  const btReady = bluetoothSupported();
  const iosThermer = thermerSupported();
  const printerReady = btReady || iosThermer;
  const page =
    tab === "riwayat" ? <History onExpired={expired} />
    : tab === "laporan" && role === "owner" ? <Reports onExpired={expired} onChanged={syncNow} />
    : tab === "menu" && role === "owner" ? <MenuAdmin menu={menu} onSaved={loadMenu} onExpired={expired} />
    : <Cashier menu={menu} cart={cart} setCart={setCart} menuError={menuError} onRetry={loadMenu} onSaved={syncNow} />;

  return (
    <Tabs value={tab} onValueChange={(value) => switchTab(value as Tab)}>
      <PullToRefresh enabled={iosStandalone} hasCart={cart.length > 0} hasHeader />
      <header
        className="sticky top-0 z-20 border-b border-surface-header-border bg-surface-header text-surface-header-foreground pt-[env(safe-area-inset-top)] shadow-xs"
        ref={header}
      >
        <div className="flex min-h-12 items-center gap-2 px-4 py-2">
          <h1 className="mr-auto inline-flex items-center gap-2 text-base font-bold tracking-[-0.01em] whitespace-nowrap text-surface-header-foreground">
            <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
            <span>Kasir Jiu Dimsum</span>
          </h1>
          {role === "cashier" && (
            <>
              <nav
                aria-label="Halaman"
                className="relative inline-grid grid-cols-2 rounded-md bg-white/10 p-0.5"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-[6px] bg-surface-header-foreground shadow-xs transition-transform duration-500 ease-[var(--ease-spring)]"
                  style={{ transform: tab === "riwayat" ? "translate3d(100%, 0, 0)" : "translate3d(0, 0, 0)" }}
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className={
                    tab === "kasir"
                      ? "relative z-10 border-transparent bg-transparent text-surface-header focus-visible:outline-surface-header enabled:hover:bg-transparent enabled:hover:text-surface-header"
                      : "relative z-10 border-transparent bg-transparent text-surface-header-muted focus-visible:outline-surface-header-foreground enabled:hover:bg-transparent enabled:hover:text-surface-header-foreground"
                  }
                  onClick={() => switchTab("kasir")}
                  aria-label="Kasir"
                  aria-current={tab === "kasir" ? "page" : undefined}
                  title="Kasir"
                >
                  <Icon name="store" className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className={
                    tab === "riwayat"
                      ? "relative z-10 border-transparent bg-transparent text-surface-header focus-visible:outline-surface-header enabled:hover:bg-transparent enabled:hover:text-surface-header"
                      : "relative z-10 border-transparent bg-transparent text-surface-header-muted focus-visible:outline-surface-header-foreground enabled:hover:bg-transparent enabled:hover:text-surface-header-foreground"
                  }
                  onClick={() => switchTab("riwayat")}
                  aria-label="Riwayat transaksi"
                  aria-current={tab === "riwayat" ? "page" : undefined}
                  title="Riwayat transaksi"
                >
                  <Icon name="history" className="size-4" />
                </Button>
              </nav>
              <span className="h-5 w-px bg-white/20" aria-hidden="true" />
            </>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            className="border-transparent bg-white/15 text-surface-header-foreground focus-visible:outline-surface-header-foreground enabled:hover:bg-white/25 enabled:hover:text-surface-header-foreground"
            onClick={connectPrinter}
            disabled={!printerReady}
            aria-label={
              !printerReady
                ? "Bluetooth tidak didukung"
                : iosThermer
                  ? "Buka printer Thermer"
                  : printer
                    ? `Printer terhubung: ${printer}`
                    : "Hubungkan printer"
            }
            title={
              !printerReady
                ? "Bluetooth tidak didukung di browser ini"
                : iosThermer
                  ? "Buka Thermer (Bluetooth Print)"
                  : printer
                    ? `Printer: ${printer}`
                    : "Hubungkan printer"
            }
          >
            <Icon name="printer" className="size-4" />
            {printer && (
              <span
                className="absolute top-1 right-1 size-2 rounded-full bg-success-border ring-2 ring-surface-header"
                aria-hidden="true"
              />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-surface-header-muted focus-visible:outline-surface-header-foreground enabled:hover:bg-white/15 enabled:hover:text-surface-header-foreground"
            onClick={() => setLeaving(true)}
            disabled={!online}
            aria-label="Keluar"
            title="Keluar"
          >
            <Icon name="log-out" className="size-4" />
          </Button>
        </div>
        {role === "owner" && (
          <div className="px-4">
            <TabsList
              aria-label="Halaman"
              className="gap-1 tablet:gap-2"
              indicatorClassName="bg-primary"
            >
              {OWNER_TABS.map(([id, label]) => (
                <TabsTrigger
                  key={id}
                  value={id}
                  className="px-3 text-surface-header-muted hover:text-surface-header-foreground focus-visible:outline-surface-header-foreground data-active:text-surface-header-foreground tablet:px-4"
                >
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        )}
      </header>
      {showIosInstall && (
        <div
          role="status"
          className="motion-enter flex items-center gap-2 border-b border-border bg-surface-subtle px-4 py-2 text-xs text-foreground-secondary"
        >
          <Icon name="share" className="size-4 shrink-0 text-foreground-secondary" />
          <span className="flex-1">
            Pasang di iPhone/iPad: ketuk <strong className="font-semibold text-foreground">Bagikan</strong> lalu pilih{" "}
            <strong className="font-semibold text-foreground">Tambah ke Layar Utama</strong>.
          </span>
          <Button variant="ghost" size="icon-sm" aria-label="Tutup panduan pasang" onClick={dismissIosInstall}>
            <Icon name="x" className="size-4" />
          </Button>
        </div>
      )}
      {(!online || pending > 0 || notice) && (
        <Alert
          role="status"
          variant={notice ? "destructive" : "warning"}
          className="rounded-none border-x-0 border-t-0 px-4 py-2 text-xs font-medium"
        >
          {!online ? (
            <Icon name="wifi-off" className="size-4 shrink-0" />
          ) : (
            <Icon name="refresh-cw" className="size-4 shrink-0" />
          )}
          <span className="flex-1">
            {!online && "Offline. "}
            {pending > 0 && `${pending} transaksi tersimpan di perangkat, menunggu sinyal (jangan input ulang). `}
            {notice}
          </span>
          {online && pending > 0 && (
            <Button variant="outline" size="sm" onClick={syncNow}>Kirim</Button>
          )}
        </Alert>
      )}
      <main className="overflow-x-clip">
        {role === "owner" ? (
          <TabsContent key={tab} value={tab}>
            <div ref={pageContainerRef}>{page}</div>
          </TabsContent>
        ) : (
          <div key={tab} ref={pageContainerRef}>{page}</div>
        )}
      </main>
      {leaving && (
        <ConfirmDialog
          title="Keluar dari kasir?"
          description={cart.length ? "Pesanan yang belum dibayar akan dihapus." : "Untuk masuk lagi, PIN dan internet diperlukan."}
          confirmLabel="Ya, keluar"
          onClose={() => setLeaving(false)}
          onConfirm={logout}
        />
      )}
      {showThermerInstall && (
        <ThermerDialog onClose={() => setShowThermerInstall(false)} />
      )}
    </Tabs>
  );
}
