import type { Metadata } from "next";
import MuseumPortfolio from "../MuseumPortfolio";
import siteData from "../data/site.json";
import { LIST } from "../home";
import "./list.css";

export const metadata: Metadata = {
  title: `${siteData.hero.name} | Projects`,
  description: siteData.hero.line,
  alternates: { canonical: LIST },
};

/** Every project in a list, in the same ink as the walk, whatever the home page is. */
export default function ProjectList() {
  return <MuseumPortfolio layout="projects" look="ink" />;
}
