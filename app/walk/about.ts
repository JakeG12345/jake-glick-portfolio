import type { Metadata, Viewport } from "next";
import siteData from "../data/site.json";
import { WALK_PICTURE } from "../home";

const words = { title: siteData.hero.name, description: siteData.hero.line };

/** What the tab, a search result and a shared link show. */
export const walkCard: Metadata = {
  ...words,
  icons: { icon: "/walk/icon.png", apple: "/walk/apple.png" },
  openGraph: {
    ...words,
    type: "website",
    images: [{ url: WALK_PICTURE, width: 1200, height: 630, alt: "Paint fireworks over an ink drawing of Sydney Harbour, with a small person riding a kangaroo" }],
  },
  twitter: { card: "summary_large_image", ...words, images: [WALK_PICTURE] },
};

export const walkViewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f6f1e6" };
