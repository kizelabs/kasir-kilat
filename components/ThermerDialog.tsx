"use client";
import { Button, buttonVariants } from "@/components/ui/button";
import { THERMER_APP_STORE_URL } from "../lib/thermer";
import { AppDialog } from "./common";
import { Icon } from "./Icon";

export default function ThermerDialog({
  onRetry,
  onClose,
}: {
  onRetry?: () => void;
  onClose: () => void;
}) {
  return (
    <AppDialog
      title="Pasang aplikasi Thermer"
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          <a
            href={THERMER_APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ className: "w-full" })}
          >
            <Icon name="download" className="size-4" />
            <span>Buka App Store</span>
          </a>
          {onRetry ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={onRetry}>
                Coba cetak lagi
              </Button>
              <Button variant="outline" onClick={onClose}>
                Tutup
              </Button>
            </div>
          ) : (
            <Button variant="outline" className="w-full" onClick={onClose}>
              Tutup
            </Button>
          )}
        </div>
      }
    >
      <p className="text-sm leading-relaxed text-foreground-secondary">
        Aplikasi <strong className="font-semibold text-foreground">Thermer (Bluetooth Print)</strong> belum terdeteksi
        di iPhone/iPad ini. Untuk mencetak ke printer thermal Bluetooth dari iOS, pasang aplikasinya terlebih dahulu.
      </p>

      <ol className="flex flex-col gap-2 rounded-lg border border-border bg-surface-subtle p-4 text-sm text-foreground-secondary">
        <li>
          <strong className="font-semibold text-foreground">1.</strong> Ketuk{" "}
          <strong className="font-semibold text-foreground">Buka App Store</strong> lalu pasang aplikasi{" "}
          <strong className="font-semibold text-foreground">Bluetooth Thermal Printer App (Thermer)</strong>.
        </li>
        <li>
          <strong className="font-semibold text-foreground">2.</strong> Buka Thermer dan hubungkan printer thermal
          Bluetooth Anda.
        </li>
        <li>
          <strong className="font-semibold text-foreground">3.</strong> Kembali ke Kasir Jiu Dimsum lalu ketuk cetak
          nota atau tiket dapur.
        </li>
      </ol>
    </AppDialog>
  );
}
