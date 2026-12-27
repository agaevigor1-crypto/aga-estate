import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    // A fixed id keeps installed copies and a future store build the same app.
    id: "/",
    name: "A.G.A. Estate — недвижимость в Ташкенте",
    short_name: "A.G.A.",
    description: "Квартиры, новостройки, дома и аренда в Ташкенте.",
    lang: "ru",
    start_url: "/catalog?source=app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#651b2d",
    categories: ["business", "lifestyle"],
    // Новогодний ярлык до середины января 2027; обычные файлы icon-*.png лежат рядом.
    icons: [
      { src: "/icons/ny2027-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/ny2027-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/ny2027-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Подать объявление", url: "/account?next=submit" },
      { name: "Избранное", url: "/account?next=favorites" },
    ],
  };
}
