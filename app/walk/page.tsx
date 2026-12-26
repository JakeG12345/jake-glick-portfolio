import type { Metadata, Viewport } from "next";
import { WALK } from "../home";
import { walkCard, walkViewport } from "./about";
import Stroll from "./Stroll";

export const metadata: Metadata = {
  ...walkCard,
  alternates: { canonical: WALK },
  // As the home page it is found at its own address, not at this one.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = walkViewport;

// Sydney in ink, with Jake's own places in colour and a small person to explore it with.
export default function WalkPage() {
  return <Stroll />;
}
