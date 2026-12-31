"use client";
import { ChevronDownIcon, DeleteIcon, MinusIcon, PlusIcon, StarIcon, Trash2Icon, XIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export const stack = "flex flex-col gap-4";
export const wrap = "flex flex-wrap gap-2";
export const muted = "text-sm text-muted-foreground";
export const caption = "text-xs text-muted-foreground";
export const empty = "motion-fade py-12 text-center text-sm text-muted-foreground";
export const between = "flex items-baseline justify-between gap-3";
export const grandTotal = "flex items-baseline justify-between gap-3 text-xl font-bold tracking-[-0.015em] text-primary";
export const row = "flex min-h-12 w-full items-center gap-3 border-b border-border px-2 py-3 text-left transition-colors duration-[var(--duration-instant)] ease-[var(--ease-out)]";
export const rowText = "min-w-0 flex-1 wrap-anywhere whitespace-normal";
export const price = "text-sm font-semibold whitespace-nowrap tabular-nums text-foreground";

export function CategoryHeading({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className="scroll-mt-36 border-b-2 border-foreground pt-6 pb-2 font-marker text-2xl leading-tight tracking-[0.01em] text-primary"
    >
      {children}
    </h2>
  );
}

export function Star() {
  return (
    <StarIcon
      className="ml-1 inline-block size-4 -translate-y-px fill-primary text-primary"
      strokeWidth={2}
      role="img"
      aria-label="Menu favorit"
    />
  );
}

export function AppDialog({
  title,
  open: controlledOpen,
  onBeforeClose,
  onClose,
  footer,
  children,
}: {
  title: string;
  open?: boolean;
  onBeforeClose?: () => boolean;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  const [internalOpen, setInternalOpen] = useState(true);
  const mountedRef = useRef(false);
  const closedRef = useRef(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      mountedRef.current = true;
      setMounted(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const isOpen = mounted && (controlledOpen === undefined ? internalOpen : controlledOpen && internalOpen);

  function finishClose() {
    if (closedRef.current) return;
    closedRef.current = true;
    onClose();
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(next) => {
        if (!next) {
          if (onBeforeClose && !onBeforeClose()) return;
          setInternalOpen(false);
        }
      }}
      onOpenChangeComplete={(openNow) => {
        if (!openNow && mountedRef.current) finishClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogClose render={<Button variant="ghost" size="icon-sm" aria-label="Tutup" />}>
            <XIcon className="size-4" strokeWidth={2} aria-hidden="true" />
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
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(true);
  const mountedRef = useRef(false);
  const confirmedRef = useRef(false);
  const finishedRef = useRef(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      mountedRef.current = true;
      setMounted(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <AlertDialog
      open={mounted && open}
      onOpenChange={(next) => {
        if (!next) setOpen(false);
      }}
      onOpenChangeComplete={(openNow) => {
        if (!openNow && mountedRef.current && !finishedRef.current) {
          finishedRef.current = true;
          if (confirmedRef.current) onConfirm();
          onClose();
        }
      }}
    >
      <AlertDialogContent>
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
              setOpen(false);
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
        <DeleteIcon className="size-4" strokeWidth={2} aria-hidden="true" />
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
            open ? "border-foreground bg-background shadow-xs" : ""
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
              <XIcon className="size-4" strokeWidth={2} aria-hidden="true" />
            </Button>
          )}
          <ChevronDownIcon
            className={`pointer-events-none size-4 text-muted-foreground transition-[rotate,transform,color] duration-[var(--duration-fast)] ease-[var(--ease-out)] ${
              open ? "rotate-180 text-foreground" : ""
            }`}
            strokeWidth={2}
            aria-hidden="true"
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
          <Trash2Icon className="size-4" strokeWidth={2} aria-hidden="true" />
        </Button>
      ) : (
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={`Kurangi ${label}`}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          <MinusIcon className="size-4" strokeWidth={2} aria-hidden="true" />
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
        <PlusIcon className="size-4" strokeWidth={2} aria-hidden="true" />
      </Button>
    </span>
  );
}
