"use client";
import { Icon } from "./Icon";
import { useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "./common";

const DEADZONE = 10;
const THRESHOLD = 64;
const MAX_PULL = 96;

function hasScrolledAncestor(target: EventTarget | null) {
  let node = target instanceof Element ? target : null;
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.scrollTop > 0) return true;
    node = node.parentElement;
  }
  return false;
}

export default function PullToRefresh({
  enabled,
  hasCart,
  hasHeader,
}: {
  enabled: boolean;
  hasCart: boolean;
  hasHeader: boolean;
}) {
  const [pull, setPull] = useState(0);
  const [reloading, setReloading] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const hasCartRef = useRef(hasCart);
  const reloadingRef = useRef(reloading);
  const confirmingRef = useRef(confirming);
  hasCartRef.current = hasCart;
  reloadingRef.current = reloading;
  confirmingRef.current = confirming;

  const gesture = useRef({
    armed: false,
    pulling: false,
    startX: 0,
    startY: 0,
    distance: 0,
  });

  useEffect(() => {
    if (!enabled) return;

    function reset() {
      gesture.current.armed = false;
      gesture.current.pulling = false;
      gesture.current.distance = 0;
      setPull(0);
    }

    function onTouchStart(e: TouchEvent) {
      if (reloadingRef.current || confirmingRef.current || e.touches.length !== 1) return;
      if (window.scrollY > 0) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      if (hasScrolledAncestor(e.target)) return;

      const touch = e.touches[0];
      gesture.current = {
        armed: true,
        pulling: false,
        startX: touch.clientX,
        startY: touch.clientY,
        distance: 0,
      };
    }

    function onTouchMove(e: TouchEvent) {
      const g = gesture.current;
      if (!g.armed || e.touches.length !== 1) return;

      const touch = e.touches[0];
      const dx = touch.clientX - g.startX;
      const dy = touch.clientY - g.startY;

      if (!g.pulling) {
        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 6) {
          g.armed = false;
          return;
        }
        if (dy <= DEADZONE) {
          if (dy < -6) g.armed = false;
          return;
        }
        if (window.scrollY > 0) {
          g.armed = false;
          return;
        }
        g.pulling = true;
      }

      if (dy <= DEADZONE) {
        g.distance = 0;
        setPull(0);
        return;
      }

      if (e.cancelable) e.preventDefault();
      const distance = Math.min(MAX_PULL, (dy - DEADZONE) * 0.45);
      g.distance = distance;
      setPull(distance);
    }

    function onTouchEnd() {
      const g = gesture.current;
      if (!g.armed) return;
      const triggered = g.pulling && g.distance >= THRESHOLD;
      g.armed = false;
      g.pulling = false;
      g.distance = 0;

      if (!triggered) {
        setPull(0);
        return;
      }

      if (hasCartRef.current) {
        setPull(0);
        setConfirming(true);
        return;
      }

      setReloading(true);
      setPull(THRESHOLD);
      window.location.reload();
    }

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", reset, { passive: true });

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", reset);
    };
  }, [enabled]);

  if (!enabled) return null;

  const visible = reloading || pull > 0;
  const ready = pull >= THRESHOLD;
  const progress = Math.min(1, pull / THRESHOLD);

  return (
    <>
      {visible && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-none fixed left-1/2 z-30 flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground shadow-sm ${
            hasHeader ? "top-[calc(var(--atas,48px)+8px)]" : "top-[calc(env(safe-area-inset-top)+12px)]"
          }`}
          style={{
            opacity: reloading ? 1 : Math.min(1, progress * 1.25),
            transform: `translate3d(-50%, ${Math.round((reloading ? 16 : pull * 0.35) - 8)}px, 0)`,
            transition: reloading ? "transform var(--duration-fast) var(--ease-out)" : "none",
          }}
        >
          <Icon
            name="refresh-cw"
            className={`size-4 shrink-0 text-primary ${reloading ? "animate-spin" : ""}`}
            style={reloading ? undefined : { transform: `rotate(${Math.round(progress * 180)}deg)` }}
          />
          <span className="whitespace-nowrap">
            {reloading
              ? "Memuat ulang..."
              : ready
                ? "Lepas untuk muat ulang"
                : "Tarik untuk muat ulang"}
          </span>
        </div>
      )}

      {confirming && (
        <ConfirmDialog
          title="Muat ulang aplikasi?"
          description="Pesanan yang belum dibayar akan dihapus."
          confirmLabel="Ya, muat ulang"
          onClose={() => setConfirming(false)}
          onConfirm={() => {
            setReloading(true);
            window.location.reload();
          }}
        />
      )}
    </>
  );
}
