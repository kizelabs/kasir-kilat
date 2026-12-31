"use client";
import { Trash2Icon } from "lucide-react";
import { useId, type ReactNode } from "react";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export const stack = "flex flex-col gap-3";
export const wrap = "flex flex-wrap gap-2";
export const muted = "text-[13px] text-muted-foreground";
export const empty = "py-8 text-center text-muted-foreground";
export const between = "flex items-baseline justify-between gap-3";
export const grandTotal = `${between} text-2xl font-bold text-primary`;
export const row = "flex min-h-13 w-full items-center gap-3 border-b border-border px-1 py-2 text-left";
export const rowText = "min-w-0 flex-1 wrap-anywhere whitespace-normal";
export const price = "font-bold whitespace-nowrap tabular-nums";

export function CategoryHeading({ children }: { children: ReactNode }) {
  return <h2 className="border-b-3 border-foreground pt-5 pb-1 font-marker text-2xl leading-tight text-primary">{children}</h2>;
}

export function Star() {
  return <span className="ml-1.5 text-primary" role="img" aria-label="Menu favorit">★</span>;
}

export function AppDialog({ title, onClose, footer, children }: {
  title: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog open disablePointerDismissal onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogClose render={<Button variant="outline" size="sm" />}>Tutup</DialogClose>
        </DialogHeader>
        <DialogBody>{children}</DialogBody>
        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

/** Asks before a destructive action. The safe button comes first, so it gets the focus. */
export function ConfirmDialog({ title, description, confirmLabel, disabled, onConfirm, onClose, children }: {
  title: string;
  description: string;
  confirmLabel: string;
  disabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel>Tidak</AlertDialogCancel>
          <Button
            disabled={disabled}
            onClick={() => {
              onConfirm();
              onClose();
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
export function Choices<T extends string>({ label, value, options, size, onChange }: {
  label: string;
  value: T | undefined;
  options: readonly (readonly [T, ReactNode])[];
  size?: "sm";
  onChange: (value: T) => void;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      className="flex-wrap"
      size={size}
      value={value === undefined ? [] : [value]}
      onValueChange={([next]) => next !== undefined && onChange(next as T)}
    >
      {options.map(([id, text]) => (
        <ToggleGroupItem key={id} value={id} className="tabular-nums">{text}</ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export function MoneyInput({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={value ? value.toLocaleString("id-ID") : ""}
        placeholder="0"
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 8)))}
      />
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
        <Button variant="outline" size="icon" aria-label={`Hapus ${label}`} onClick={onRemove}>
          <Trash2Icon className="size-5" aria-hidden="true" />
        </Button>
      ) : (
        <Button variant="outline" size="icon" aria-label={`Kurangi ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>-</Button>
      )}
      <span className="min-w-6 text-center font-bold tabular-nums" aria-live="polite">{value}</span>
      <Button variant="outline" size="icon" aria-label={`Tambah ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</Button>
    </span>
  );
}
