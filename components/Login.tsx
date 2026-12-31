"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Role } from "../lib/types";
import { muted, stack } from "./common";

export default function Login({ note, onLogin }: { note: string; onLogin: (role: Role) => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const body = await response.json().catch(() => ({}));
      if (response.ok) return onLogin(body.role);
      setError(body.error ?? "Server bermasalah. Coba lagi.");
      setPin("");
    } catch {
      setError("Tidak ada koneksi. Masuk pertama kali butuh internet.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-[360px] place-content-center gap-4 p-6 text-center">
      <img className="mx-auto rounded-lg" src="/icon-192.png" width={112} height={112} alt="Logo JIU DIM SUM" />
      <h1 className="text-2xl leading-tight font-bold">Kasir JIU DIM SUM</h1>
      {note && <p className={muted}>{note}</p>}
      <form onSubmit={submit} className={stack}>
        <Field>
          <FieldLabel htmlFor="pin" className="self-center">PIN (6 angka)</FieldLabel>
          <Input
            id="pin"
            className="text-center tracking-[0.3em]"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          />
        </Field>
        <FieldError>{error}</FieldError>
        <Button type="submit" disabled={busy || pin.length !== 6}>{busy ? "Memeriksa..." : "Masuk"}</Button>
      </form>
    </main>
  );
}
