import type { Metadata, Viewport } from "next";
import Explore from "./Explore";

export const metadata: Metadata = {
  title: "Jake Glick | Map options",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// Options to choose from: five maps, five ways to explore, any pair together.
export default function ExplorePage() {
  return <Explore />;
}
