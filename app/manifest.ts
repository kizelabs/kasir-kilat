import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kasir JIU DIM SUM",
    short_name: "Kasir JIU",
    start_url: "/",
    display: "standalone",
    lang: "id",
    background_color: "#ffffff",
    theme_color: "#c8121a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
