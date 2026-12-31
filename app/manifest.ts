import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Kasir Jiu Dimsum",
    short_name: "Kasir Jiu",
    description: "Aplikasi kasir Jiu Dimsum",
    start_url: "/",
    scope: "/",
    display: "standalone",
    lang: "id",
    background_color: "#ffffff",
    theme_color: "#c4141c",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
