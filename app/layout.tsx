import type { Metadata, Viewport } from "next";
import { Permanent_Marker, Poppins } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const text = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-poppins" });
const marker = Permanent_Marker({ subsets: ["latin"], weight: "400", variable: "--font-permanent-marker" });

export const metadata: Metadata = {
  title: "Kasir Jiu Dimsum",
  description: "Aplikasi kasir Jiu Dimsum",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#c4141c" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={`${text.variable} ${marker.variable}`}>
      <body>{children}</body>
    </html>
  );
}
