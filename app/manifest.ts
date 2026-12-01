import type { MetadataRoute } from "next";
import { APP_NAME } from "@/lib/config";

// Makes the app installable ("Add to Home screen") and open full screen.
// Served at /manifest.webmanifest — proxy.ts lets it through without login.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: APP_NAME,
    short_name: "DopeOrca",
    description: "Deen, work, leads and money — one calm daily dashboard.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0B0B0C",
    theme_color: "#0B0B0C",
    categories: ["productivity", "business"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Today", url: "/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Leads", url: "/leads", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Money", url: "/money", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
