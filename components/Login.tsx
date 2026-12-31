"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import type { Role } from "../lib/types";
import { muted, NumericKeypad, stack } from "./common";

const SLOTS = [0, 1, 2, 3, 4, 5] as const;

export default function Login({ note, onLogin }: { note: string; onLogin: (role: Role) => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [errorSeq, setErrorSeq] = useState(0);
  const [busy, setBusy] = useState(false);
  const autoSubmitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const submitPin = useCallback(async (value: string) => {
    if (busy || value.length !== 6) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: value }),
      });
      const body = await response.json().catch(() => ({}));
      if (response.ok) return onLogin(body.role);
      setError(body.error ?? "Server bermasalah. Coba lagi.");
      setErrorSeq((n) => n + 1);
      setPin("");
    } catch {
      setError("Tidak ada koneksi. Masuk pertama kali butuh internet.");
      setErrorSeq((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }, [busy, onLogin]);

  function submit(event: FormEvent) {
    event.preventDefault();
    submitPin(pin);
  }

  const appendDigit = useCallback((digit: string) => {
    if (busy) return;
    setError("");
    setPin((prev) => {
      if (prev.length >= 6) return prev;
      const next = `${prev}${digit}`.slice(0, 6);
      if (next.length === 6) {
        if (autoSubmitTimer.current) clearTimeout(autoSubmitTimer.current);
        autoSubmitTimer.current = setTimeout(() => submitPin(next), 140);
      }
      return next;
    });
  }, [busy, submitPin]);

  const backspace = useCallback(() => {
    if (busy) return;
    if (autoSubmitTimer.current) clearTimeout(autoSubmitTimer.current);
    setError("");
    setPin((prev) => prev.slice(0, -1));
  }, [busy]);

  const clear = useCallback(() => {
    if (busy) return;
    if (autoSubmitTimer.current) clearTimeout(autoSubmitTimer.current);
    setError("");
    setPin("");
  }, [busy]);

  useEffect(() => () => {
    if (autoSubmitTimer.current) clearTimeout(autoSubmitTimer.current);
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || busy) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        backspace();
      } else if (e.key === "Escape" || e.key === "Delete") {
        e.preventDefault();
        clear();
      } else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) {
        if (pin.length === 6) {
          e.preventDefault();
          submitPin(pin);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [appendDigit, backspace, busy, clear, pin, submitPin]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-6 py-6 text-center">
      <div className="motion-enter flex flex-col items-center gap-3">
        <img
          className="size-16 rounded-xl border border-border shadow-xs"
          src="/icon-192.png"
          width={64}
          height={64}
          alt="Logo Jiu Dimsum"
        />
        <div className="flex flex-col gap-1">
          <h1 className="text-xl leading-snug font-bold tracking-[-0.015em] text-foreground">Kasir Jiu Dimsum</h1>
          {note && <p className={muted}>{note}</p>}
        </div>
      </div>

      <form onSubmit={submit} className={`${stack} motion-enter w-full`}>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-foreground-secondary">Masukkan PIN 6 angka</span>
          <div
            key={errorSeq}
            role="status"
            aria-label={`PIN ${pin.length} dari 6 angka terisi`}
            className={`flex min-h-12 w-full items-center justify-center gap-4 rounded-lg border bg-card px-4 shadow-xs transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] ${
              error ? "motion-shake border-destructive bg-destructive-soft" : "border-border"
            }`}
          >
            {SLOTS.map((i) => {
              const filled = i < pin.length;
              return (
                <span
                  key={i}
                  aria-hidden="true"
                  className={`size-3 rounded-full transition-[background-color,scale,transform] duration-[var(--duration-fast)] ease-[var(--ease-spring)] ${
                    error
                      ? "bg-destructive/35"
                      : filled
                        ? "scale-125 bg-primary"
                        : "scale-100 bg-border-strong"
                  }`}
                />
              );
            })}
          </div>
        </div>

        <FieldError>{error}</FieldError>

        <NumericKeypad
          label="Papan angka PIN"
          empty={pin.length === 0}
          disabled={busy}
          onDigit={appendDigit}
          onBackspace={backspace}
          onClear={clear}
        />

        <Button type="submit" disabled={busy || pin.length !== 6}>
          {busy ? "Memeriksa..." : "Masuk"}
        </Button>
      </form>
    </main>
  );
}
