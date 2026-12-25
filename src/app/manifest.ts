import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "artistIQ",
    short_name: "artistIQ",
    description: "Teach an AI your style as a DNA. Draw with it, always credited.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f4ee",
    theme_color: "#121110",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/logomark-square-dark.png", sizes: "1024x1024", type: "image/png", purpose: "maskable" },
    ],
  };
}
