import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Budgetly - Quản lý tài chính thông minh",
    short_name: "Budgetly",
    description: "Nền tảng quản lý tài chính cá nhân thông minh ứng dụng AI",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f5f3ec",
    theme_color: "#526840",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
