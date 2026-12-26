import type { Metadata, Viewport } from "next";
import siteData from "../data/site.json";

const words = { title: siteData.hero.name, description: siteData.hero.line };
const picture = "/walk/share.jpg";

/** What the tab, a search result and a shared link show. */
export const walkCard: Metadata = {
  ...words,
  icons: { icon: "/walk/icon.png", apple: "/walk/apple.png" },
  openGraph: {
    ...words,
    type: "website",
    images: [{ url: picture, width: 1200, height: 630, alt: "Paint fireworks over an ink drawing of Sydney Harbour, with a small person cheering" }],
  },
  twitter: { card: "summary_large_image", ...words, images: [picture] },
};

export const walkViewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f6f1e6" };
