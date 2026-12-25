import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Neptino",
    short_name: "Neptino",
    description: "Create, teach and manage courses.",
    start_url: "/teacher",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [{ src: "/icon.png", sizes: "192x192", type: "image/png" }],
  }
}
