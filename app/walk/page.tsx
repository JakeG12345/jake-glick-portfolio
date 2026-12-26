import type { Metadata, Viewport } from "next";
import Stroll from "./Stroll";

export const metadata: Metadata = {
  title: "Jake Glick | Sydney on foot",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// Sydney in ink, with Jake's own places in colour and a small person to explore it with.
export default function WalkPage() {
  return <Stroll />;
}
