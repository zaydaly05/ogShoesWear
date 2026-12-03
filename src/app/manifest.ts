import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "OG Shoeswear by Osama Ghanem",
    short_name: "OG Shoes",
    description: "Sneakers and everyday shoes, delivered.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#2B0F9A",
    icons: [
      { src: "/assets/icon-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/assets/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/assets/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" }
    ]
  };
}
