import type { Metadata, Viewport } from "next";
import { Permanent_Marker, Poppins } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const text = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-poppins" });
const marker = Permanent_Marker({ subsets: ["latin"], weight: "400", variable: "--font-permanent-marker" });

export const metadata: Metadata = {
  title: "Kasir Jiu Dimsum",
  description: "Aplikasi kasir Jiu Dimsum",
  applicationName: "Kasir Jiu Dimsum",
  appleWebApp: {
    capable: true,
    title: "Kasir Jiu",
    statusBarStyle: "black-translucent",
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#1e242b",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={`${text.variable} ${marker.variable}`}>
      <head>
        <link rel="preload" href="/icons.svg?v=2" as="image" type="image/svg+xml" />
      </head>
      <body>{children}</body>
    </html>
  );
}
