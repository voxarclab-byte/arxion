import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Arxion",
    short_name: "Arxion",
    description: "What happened in AI today, in plain language, with every source attached.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f4f1ea",
    theme_color: "#f4f1ea",
    lang: "en",
    categories: ["education", "news"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Today", short_name: "Today", url: "/", description: "What happened in AI today" },
      { name: "Papers", short_name: "Papers", url: "/feed", description: "Browse new papers" },
      { name: "Ask", short_name: "Ask", url: "/ask", description: "Ask from retrieved papers" },
      { name: "Saved", short_name: "Saved", url: "/saved", description: "Papers saved on this device" },
    ],
  };
}
