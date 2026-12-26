import type { Metadata, Viewport } from "next";
import MuseumPortfolio from "./MuseumPortfolio";
import { WALK_IS_HOME } from "./home";
import { walkCard, walkViewport } from "./walk/about";
import Stroll from "./walk/Stroll";

export const metadata: Metadata = WALK_IS_HOME ? { ...walkCard, alternates: { canonical: "/" } } : {};
export const viewport: Viewport = WALK_IS_HOME ? walkViewport : {};

export default function Home() {
  return WALK_IS_HOME ? <Stroll /> : <MuseumPortfolio />;
}
