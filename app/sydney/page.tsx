import type { Metadata, Viewport } from "next";
import Sydney from "./Sydney";

export const metadata: Metadata = {
  title: "Jake Glick | Sydney, in different styles",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// One Sydney on its real coastline, drawn in several styles to choose from.
export default function SydneyPage() {
  return <Sydney />;
}
