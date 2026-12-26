import type { Metadata, Viewport } from "next";
import { walkCard, walkViewport } from "../walk/about";
import Stroll from "../walk/Stroll";

export const metadata: Metadata = {
  ...walkCard,
  alternates: { canonical: "/ways" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = walkViewport;

// The walk with a switch, for trying out every way of getting about.
export default function WaysPage() {
  return <Stroll choose />;
}
