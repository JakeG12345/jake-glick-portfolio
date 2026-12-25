import type { Metadata } from "next";
import MuseumPortfolio from "../MuseumPortfolio";

export const metadata: Metadata = {
  title: "Jake Glick | Sydney, district by district",
};

// Preview of the map-first site: the city is the whole experience.
export default function MapHome() {
  return <MuseumPortfolio layout="map" />;
}
