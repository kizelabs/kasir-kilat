"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  animateGenieClose,
  animateGenieOpen,
  animateHandoffIn,
  animateHandoffOut,
  animateHeightSpring,
  animateSheetCloseSpring,
  animateSheetOpenSpring,
  captureTriggerOrigin,
  consumeDialogHandoff,
  isDesktopModalViewport,
  markDialogHandoff,
  prefersReducedMotion,
  type RectLike,
} from "../lib/client/motion";
import { Icon } from "./Icon";

export const stack = "flex flex-col gap-4";
export const wrap = "flex flex-wrap gap-2";
export const muted = "text-sm text-muted-foreground";
export const caption = "text-xs text-muted-foreground";
export const empty = "motion-fade py-12 text-center text-sm text-muted-foreground";
export const between = "flex items-baseline justify-between gap-3";
export const grandTotal = "flex items-baseline justify-between gap-3 text-xl font-bold tracking-[-0.015em] text-foreground";
export const row = "flex min-h-12 w-full items-center gap-3 border-b border-border px-3 py-3 text-left last:border-b-0 transition-colors duration-[var(--duration-instant)] ease-[var(--ease-out)]";
export const rowText = "min-w-0 flex-1 wrap-anywhere whitespace-normal";
export const price = "text-sm font-semibold whitespace-nowrap tabular-nums text-foreground";
export const cardList = "mt-3 overflow-hidden rounded-xl border border-border bg-card shadow-xs";

export function CategoryHeading({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className="scroll-mt-36 border-b-2 border-border-strong pt-6 pb-2 font-marker text-2xl leading-tight tracking-[0.01em] text-foreground"
    >
      {children}
    </h2>
  );
}

export function Star() {
  return (
    <Icon
      name="star"
      className="ml-1 inline-block size-4 -translate-y-px fill-foreground-secondary text-foreground-secondary"
      role="img"
      aria-label="Menu favorit"
    />
  );
}

function measureDialogNaturalHeight(popup: HTMLElement) {
  const body = popup.querySelector<HTMLElement>('[data-slot="dialog-body"]');
  const bodyInner = popup.querySelector<HTMLElement>('[data-slot="dialog-body-inner"]');
  if (!body || !bodyInner) return Math.round(popup.getBoundingClientRect().height);

  const popupStyle = getComputedStyle(popup);
  const borderY = parseFloat(popupStyle.borderTopWidth) + parseFloat(popupStyle.borderBottomWidth);
  let chrome = borderY;
  for (const child of Array.from(popup.children)) {
    if (child === body) continue;
    const el = child as HTMLElement;
    const cs = getComputedStyle(el);
    if (cs.display === "none") continue;
    chrome += el.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
  }
  const bodyStyle = getComputedStyle(body);
  const bodyPadY = parseFloat(bodyStyle.paddingTop) + parseFloat(bodyStyle.paddingBottom);
  const maxHeight = Math.floor(window.innerHeight * 0.92);
  return Math.min(maxHeight, Math.round(chrome + bodyInner.offsetHeight + bodyPadY));
}

export function AppDialog({
  title,
  open: controlledOpen,
  handoffOut = false,
  originMotion = "auto",
  onBeforeClose,
  onClose,
  footer,
  children,
}: {
  title: string;
  open?: boolean;
  handoffOut?: boolean;
  originMotion?: "auto" | "sheet";
  onBeforeClose?: () => boolean;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const [popupEl, setPopupEl] = useState<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const originRef = useRef<RectLike | null>(null);
  const handoffInRef = useRef<RectLike | null>(null);
  const initializedRef = useRef(false);
  const enteredRef = useRef(false);
  const exitingRef = useRef(false);
  const closedRef = useRef(false);
  const heightAnimRef = useRef<Animation | null>(null);
  const lastHeightRef = useRef(0);
  const handoffOutRef = useRef(handoffOut);
  const originMotionRef = useRef(originMotion);
  const onCloseRef = useRef(onClose);
  handoffOutRef.current = handoffOut;
  originMotionRef.current = originMotion;
  onCloseRef.current = onClose;

  if (!initializedRef.current) {
    initializedRef.current = true;
    handoffInRef.current = consumeDialogHandoff();
    originRef.current = captureTriggerOrigin();
  }

  const finishClose = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    onCloseRef.current();
  }, []);

  const startExit = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    heightAnimRef.current?.cancel();
    heightAnimRef.current = null;

    const popup = popupEl;
    const backdrop = backdropRef.current;
    if (!popup) {
      finishClose();
      return;
    }

    popup.style.pointerEvents = "none";
    const isDesktop = isDesktopModalViewport();
    const baseTranslate = isDesktop ? "translate3d(0, -50%, 0)" : "";

    let anim: Animation | null = null;
    if (handoffOutRef.current) {
      const rect = popup.getBoundingClientRect();
      markDialogHandoff({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });
      anim = animateHandoffOut(popup, baseTranslate);
    } else {
      if (backdrop && typeof backdrop.animate === "function") {
        backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: prefersReducedMotion() ? 100 : 260,
          easing: "ease-out",
          fill: "forwards",
        });
      }
      anim = originMotionRef.current === "sheet" || !isDesktop
        ? animateSheetCloseSpring(popup, baseTranslate)
        : animateGenieClose(popup, originRef.current, baseTranslate);
    }

    if (!anim) {
      finishClose();
      return;
    }

    const fallback = setTimeout(finishClose, 560);
    const done = () => {
      clearTimeout(fallback);
      finishClose();
    };
    anim.addEventListener("finish", done, { once: true });
    anim.addEventListener("cancel", done, { once: true });
  }, [popupEl, finishClose]);

  const startedEnterRef = useRef(false);

  const handlePopupRef = useCallback((el: HTMLDivElement | null) => {
    setPopupEl(el);
    if (!el || startedEnterRef.current) return;
    startedEnterRef.current = true;

    const backdrop = backdropRef.current;
    const isDesktop = isDesktopModalViewport();
    const baseTranslate = isDesktop ? "translate3d(0, -50%, 0)" : "";
    const naturalHeight = measureDialogNaturalHeight(el);
    lastHeightRef.current = naturalHeight;

    let anim: Animation | null = null;
    if (handoffInRef.current) {
      anim = animateHandoffIn(el, baseTranslate, handoffInRef.current.height, naturalHeight);
    } else {
      if (backdrop && typeof backdrop.animate === "function") {
        backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: prefersReducedMotion() ? 100 : 240,
          easing: "ease-out",
          fill: "backwards",
        });
      }
      anim = originMotionRef.current === "sheet" || !isDesktop
        ? animateSheetOpenSpring(el, baseTranslate)
        : animateGenieOpen(el, originRef.current, baseTranslate);
    }

    const markEntered = () => {
      enteredRef.current = true;
      lastHeightRef.current = measureDialogNaturalHeight(el);
    };

    if (!anim) {
      markEntered();
      return;
    }

    const fallback = setTimeout(markEntered, 760);
    const onDone = () => {
      clearTimeout(fallback);
      markEntered();
    };
    anim.addEventListener("finish", onDone, { once: true });
    anim.addEventListener("cancel", onDone, { once: true });
  }, []);

  useEffect(() => {
    if (!popupEl || typeof ResizeObserver === "undefined") return;
    const bodyInner = popupEl.querySelector<HTMLElement>('[data-slot="dialog-body-inner"]');
    const footerEl = popupEl.querySelector<HTMLElement>('[data-slot="dialog-footer"]');
    if (!bodyInner) return;

    const observer = new ResizeObserver(() => {
      if (!enteredRef.current || exitingRef.current) return;
      const nextHeight = measureDialogNaturalHeight(popupEl);
      const prevTarget = lastHeightRef.current;
      if (Math.abs(nextHeight - prevTarget) < 3) return;

      const activeAnim = heightAnimRef.current;
      const fromHeight =
        activeAnim && activeAnim.playState === "running"
          ? Math.round(popupEl.getBoundingClientRect().height)
          : prevTarget;

      lastHeightRef.current = nextHeight;
      activeAnim?.cancel();
      const nextAnim = animateHeightSpring(popupEl, fromHeight, nextHeight);
      heightAnimRef.current = nextAnim;
      if (nextAnim) {
        const clear = () => {
          if (heightAnimRef.current === nextAnim) heightAnimRef.current = null;
        };
        nextAnim.addEventListener("finish", clear, { once: true });
        nextAnim.addEventListener("cancel", clear, { once: true });
      }
    });

    observer.observe(bodyInner);
    if (footerEl) observer.observe(footerEl);
    return () => {
      observer.disconnect();
      heightAnimRef.current?.cancel();
      heightAnimRef.current = null;
    };
  }, [popupEl]);

  useEffect(() => {
    if (controlledOpen === false) startExit();
  }, [controlledOpen, startExit]);

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) {
          if (onBeforeClose && !onBeforeClose()) return;
          startExit();
        }
      }}
    >
      <DialogContent popupRef={handlePopupRef} backdropRef={backdropRef}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogClose render={<Button variant="ghost" size="icon-sm" aria-label="Tutup" />}>
            <Icon name="x" className="size-4" />
          </DialogClose>
        </DialogHeader>
        <DialogBody>{children}</DialogBody>
        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

/** Asks before a destructive action. The safe button comes first, so it gets initial focus. */
export function ConfirmDialog({ title, description, confirmLabel, disabled, onConfirm, onClose, children }: {
  title: string;
  description: string;
  confirmLabel: string;
  disabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const [popupEl, setPopupEl] = useState<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const originRef = useRef<RectLike | null>(null);
  const initializedRef = useRef(false);
  const exitingRef = useRef(false);
  const confirmedRef = useRef(false);
  const finishedRef = useRef(false);
  const onConfirmRef = useRef(onConfirm);
  const onCloseRef = useRef(onClose);
  onConfirmRef.current = onConfirm;
  onCloseRef.current = onClose;

  if (!initializedRef.current) {
    initializedRef.current = true;
    originRef.current = captureTriggerOrigin();
  }

  const finishClose = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (confirmedRef.current) onConfirmRef.current();
    onCloseRef.current();
  }, []);

  const startExit = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    const popup = popupEl;
    const backdrop = backdropRef.current;
    if (!popup) {
      finishClose();
      return;
    }

    popup.style.pointerEvents = "none";
    if (backdrop && typeof backdrop.animate === "function") {
      backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: prefersReducedMotion() ? 100 : 240,
        easing: "ease-out",
        fill: "forwards",
      });
    }
    const anim = animateGenieClose(popup, originRef.current, "translate3d(-50%, -50%, 0)");
    if (!anim) {
      finishClose();
      return;
    }
    const fallback = setTimeout(finishClose, 540);
    const done = () => {
      clearTimeout(fallback);
      finishClose();
    };
    anim.addEventListener("finish", done, { once: true });
    anim.addEventListener("cancel", done, { once: true });
  }, [popupEl, finishClose]);

  useLayoutEffect(() => {
    if (!popupEl) return;
    const backdrop = backdropRef.current;
    if (backdrop && typeof backdrop.animate === "function") {
      backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: prefersReducedMotion() ? 100 : 220,
        easing: "ease-out",
        fill: "backwards",
      });
    }
    animateGenieOpen(popupEl, originRef.current, "translate3d(-50%, -50%, 0)");
  }, [popupEl]);

  return (
    <AlertDialog
      open
      onOpenChange={(next) => {
        if (!next) startExit();
      }}
    >
      <AlertDialogContent popupRef={setPopupEl} backdropRef={backdropRef}>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel>Tidak</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={disabled}
            onClick={() => {
              confirmedRef.current = true;
              startExit();
            }}
          >
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** A toggle group where one option stays selected: pressing it again does nothing. */
export function Choices<T extends string>({ label, value, options, size, fullWidth = false, onChange }: {
  label: string;
  value: T | undefined;
  options: readonly (readonly [T, ReactNode])[];
  size?: "sm";
  fullWidth?: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      className={fullWidth ? "grid w-full grid-cols-2 gap-2" : "flex-wrap"}
      size={size}
      value={value === undefined ? [] : [value]}
      onValueChange={([next]) => next !== undefined && onChange(next as T)}
    >
      {options.map(([id, text]) => (
        <ToggleGroupItem key={id} value={id} className={fullWidth ? "w-full tabular-nums" : "tabular-nums"}>
          {text}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

export function NumericKeypad({
  label,
  empty = false,
  tripleZero = false,
  disabled = false,
  onDigit,
  onBackspace,
  onClear,
}: {
  label: string;
  empty?: boolean;
  tripleZero?: boolean;
  disabled?: boolean;
  onDigit: (digits: string) => void;
  onBackspace: () => void;
  onClear: () => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-surface-subtle p-2"
    >
      {DIGITS.map((digit) => (
        <Button
          key={digit}
          type="button"
          variant="outline"
          disabled={disabled}
          className="text-base tabular-nums"
          onClick={() => onDigit(digit)}
        >
          {digit}
        </Button>
      ))}
      {tripleZero ? (
        <Button
          type="button"
          variant="secondary"
          disabled={disabled || empty}
          className="text-sm tabular-nums"
          onClick={() => onDigit("000")}
        >
          000
        </Button>
      ) : (
        <Button
          type="button"
          variant="secondary"
          aria-label="Hapus semua"
          disabled={disabled || empty}
          className="text-sm"
          onClick={onClear}
        >
          C
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        className="text-base tabular-nums"
        onClick={() => onDigit("0")}
      >
        0
      </Button>
      <Button
        type="button"
        variant="secondary"
        aria-label="Hapus satu angka"
        disabled={disabled || empty}
        onClick={onBackspace}
      >
        <Icon name="delete" className="size-4" />
      </Button>
    </div>
  );
}

export function MoneyInput({ label, value, prefix = "Rp", onChange }: {
  label: string;
  value: number;
  prefix?: string;
  onChange: (n: number) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const padRef = useRef<HTMLDivElement>(null);

  function append(digits: string) {
    const base = value ? String(value) : "";
    const next = `${base}${digits}`.slice(0, 8);
    onChange(Number(next || 0));
  }

  function backspace() {
    onChange(Math.floor(value / 10));
  }

  function toggle() {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => padRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 300);
      }
      return next;
    });
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      append(e.key);
    } else if (e.key === "Backspace") {
      e.preventDefault();
      backspace();
    } else if (e.key === "Delete") {
      e.preventDefault();
      onChange(0);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  }

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative flex items-center">
        {prefix && (
          <span className="pointer-events-none absolute left-3 text-sm font-medium text-muted-foreground select-none">
            {prefix}
          </span>
        )}
        <Input
          id={id}
          readOnly
          inputMode="none"
          autoComplete="off"
          aria-expanded={open}
          value={value ? value.toLocaleString("id-ID") : ""}
          placeholder="0"
          className={`${prefix ? "pl-12" : ""} cursor-pointer pr-16 font-semibold tabular-nums ${
            open ? "border-foreground bg-card shadow-xs" : ""
          }`}
          onClick={toggle}
          onKeyDown={onKeyDown}
        />
        <div className="absolute right-2 flex items-center gap-1">
          {value > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Kosongkan ${label}`}
              onClick={(e) => {
                e.stopPropagation();
                onChange(0);
              }}
            >
              <Icon name="x" className="size-4" />
            </Button>
          )}
          <Icon
            name="chevron-down"
            className={`pointer-events-none size-4 text-muted-foreground transition-[rotate,transform,color] duration-[var(--duration-fast)] ease-[var(--ease-out)] ${
              open ? "rotate-180 text-foreground" : ""
            }`}
          />
        </div>
      </div>

      <div ref={padRef} className="motion-collapsible" data-open={open}>
        <div className="flex flex-col gap-2 pt-2">
          <NumericKeypad
            label={`Papan angka ${label}`}
            empty={value === 0}
            tripleZero={prefix === "Rp"}
            onDigit={append}
            onBackspace={backspace}
            onClear={() => onChange(0)}
          />
          <Button type="button" variant="ghost" size="sm" className="self-end" onClick={() => setOpen(false)}>
            Selesai
          </Button>
        </div>
      </div>
    </Field>
  );
}

function formatDateLabel(value: string) {
  if (!value) return "Pilih tanggal";
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export function DateInput({
  id: explicitId,
  label,
  value,
  min,
  max,
  onChange,
}: {
  id?: string;
  label: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
}) {
  const autoId = useId();
  const id = explicitId ?? autoId;

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative flex min-h-12 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-3 py-2 text-sm font-medium text-foreground shadow-xs transition-[background-color,border-color,box-shadow] duration-[var(--duration-instant)] ease-[var(--ease-out)] hover:border-foreground/60 has-[input:focus-visible]:border-foreground has-[input:focus-visible]:outline-2 has-[input:focus-visible]:-outline-offset-2 has-[input:focus-visible]:outline-ring">
        <span className="min-w-0 truncate tabular-nums">{formatDateLabel(value)}</span>
        <Icon name="calendar" className="size-4 shrink-0 text-muted-foreground" />
        <input
          id={id}
          type="date"
          value={value}
          min={min}
          max={max}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker?.();
            } catch {
              // Safari and older mobile browsers open the native picker directly on tap.
            }
          }}
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0 text-base"
        />
      </div>
    </Field>
  );
}

const SWIPE_REVEAL = 96;
const SWIPE_TRIGGER = 156;

export function SwipeToDelete({
  label,
  disabled = false,
  className = "",
  onDelete,
  children,
}: {
  label: string;
  disabled?: boolean;
  className?: string;
  onDelete: () => void;
  children: ReactNode;
}) {
  const [revealed, setRevealed] = useState(false);
  const [swiping, setSwiping] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const state = useRef({
    active: false,
    locked: null as null | "x" | "y",
    startX: 0,
    startY: 0,
    startTime: 0,
    baseX: 0,
    currentX: 0,
    swiped: false,
  });

  useEffect(() => () => {
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
  }, []);

  function setOffset(x: number, animate: boolean) {
    const el = trackRef.current;
    if (!el) return;
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    el.style.transition = animate ? "transform var(--duration-fast) var(--ease-sheet)" : "none";
    el.style.transform = `translate3d(${x}px, 0, 0)`;
    state.current.currentX = x;
    if (x === 0) {
      const clearLayer = () => {
        if (state.current.currentX === 0 && trackRef.current) {
          trackRef.current.style.transition = "";
          trackRef.current.style.transform = "";
          setSwiping(false);
        }
      };
      if (animate) clearTimerRef.current = setTimeout(clearLayer, 260);
      else clearLayer();
    }
  }

  function close() {
    setRevealed(false);
    setOffset(0, true);
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (disabled || !e.isPrimary || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("[data-swipe-action]")) return;
    state.current = {
      active: true,
      locked: null,
      startX: e.clientX,
      startY: e.clientY,
      startTime: Date.now(),
      baseX: revealed ? -SWIPE_REVEAL : 0,
      currentX: revealed ? -SWIPE_REVEAL : 0,
      swiped: false,
    };
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const s = state.current;
    if (!s.active || !e.isPrimary) return;
    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;

    if (!s.locked) {
      if (Math.abs(dx) < 14 && Math.abs(dy) < 10) return;
      if (Math.abs(dy) * 1.5 >= Math.abs(dx)) {
        s.locked = "y";
        s.active = false;
        return;
      }
      if (s.baseX === 0 && dx > 0) {
        s.locked = "y";
        s.active = false;
        return;
      }
      s.locked = "x";
      s.swiped = true;
      setSwiping(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }

    const raw = s.baseX + dx;
    let clamped = Math.min(0, raw);
    if (clamped < -SWIPE_REVEAL) {
      clamped = -SWIPE_REVEAL + (clamped + SWIPE_REVEAL) * 0.45;
    }
    setOffset(clamped, false);
  }

  function onPointerCancel(e: PointerEvent<HTMLDivElement>) {
    const s = state.current;
    if (!s.active) return;
    s.active = false;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (s.locked !== "x") return;
    if (revealed) setOffset(-SWIPE_REVEAL, true);
    else close();
  }

  function onPointerEnd(e: PointerEvent<HTMLDivElement>) {
    const s = state.current;
    if (!s.active) return;
    s.active = false;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (s.locked !== "x") return;

    const elapsed = Math.max(1, Date.now() - s.startTime);
    const velocity = (s.currentX - s.baseX) / elapsed;

    if (s.currentX <= -SWIPE_TRIGGER || (velocity < -0.55 && s.currentX < -64)) {
      setRevealed(false);
      setOffset(0, true);
      onDelete();
    } else if (s.currentX <= -SWIPE_REVEAL * 0.5 || velocity < -0.3) {
      setRevealed(true);
      setOffset(-SWIPE_REVEAL, true);
    } else {
      setRevealed(false);
      setOffset(0, true);
    }
  }

  const showAction = swiping || revealed;

  return (
    <div
      className={`relative overflow-hidden select-none touch-pan-y ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerCancel}
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest("[data-swipe-action]")) return;
        if (state.current.swiped) {
          state.current.swiped = false;
          e.preventDefault();
          e.stopPropagation();
        } else if (revealed) {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
      }}
    >
      <div
        aria-hidden={!showAction}
        className={`absolute inset-y-0 right-0 flex w-24 items-stretch py-1.5 pl-3 transition-opacity duration-[var(--duration-instant)] ${
          showAction ? "visible opacity-100" : "pointer-events-none invisible opacity-0"
        }`}
      >
        <button
          type="button"
          data-swipe-action="true"
          tabIndex={revealed ? 0 : -1}
          aria-label={`Hapus ${label}`}
          onClick={() => {
            close();
            onDelete();
          }}
          className="flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-md bg-destructive text-xs font-semibold text-destructive-foreground transition-colors duration-[var(--duration-instant)] hover:bg-destructive-hover active:bg-destructive-hover"
        >
          <Icon name="trash-2" className="size-4" />
          <span>Hapus</span>
        </button>
      </div>
      <div ref={trackRef} className="relative bg-card">
        {children}
      </div>
    </div>
  );
}

export function Stepper({ label, value, min = 0, max = 99, className = "", onChange, onRemove }: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  className?: string;
  onChange: (n: number) => void;
  onRemove?: () => void;
}) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {onRemove && value <= 1 ? (
        <Button variant="destructive-outline" size="icon-sm" aria-label={`Hapus ${label}`} onClick={onRemove}>
          <Icon name="trash-2" className="size-4" />
        </Button>
      ) : (
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={`Kurangi ${label}`}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          <Icon name="minus" className="size-4" />
        </Button>
      )}
      <span key={value} className="motion-tick min-w-6 text-center text-sm font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={`Tambah ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Icon name="plus" className="size-4" />
      </Button>
    </span>
  );
}
