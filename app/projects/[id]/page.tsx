import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSvgImage, projectById, projectImageAlt, projectImageSrc, projects } from "../../data/projects";
import { WALK_IS_HOME } from "../../home";
import "../list.css";

// Every project gets its own address and share image, so a single project can
// be linked or posted without sending people through the whole site.
export function generateStaticParams() {
  return projects.map((project) => ({ id: project.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const project = projectById.get((await params).id);
  if (!project) return {};
  const title = `${project.title} | Jake Glick`;
  const image = projectImageSrc(project);
  return {
    title,
    description: project.summary,
    openGraph: { title, description: project.summary, type: "article", images: [{ url: image }] },
    twitter: { card: "summary_large_image", title, description: project.summary, images: [image] },
  };
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const project = projectById.get((await params).id);
  if (!project) notFound();
  const images = [projectImageSrc(project), ...(project.gallery ?? [])];

  return (
    <main className="project-page" data-look={WALK_IS_HOME ? "ink" : undefined}>
      {WALK_IS_HOME ? (
        <Link className="walk-back" href="/" aria-label="Hop around Sydney"><Image src="/walk/head-full.webp" alt="" width={200} height={194} unoptimized /></Link>
      ) : (
        <Link className="project-page-back" href="/#archive">
          ← Jake Glick
        </Link>
      )}
      <header>
        <h1>{project.title}</h1>
        <p className="status-line">
          {project.year} / {project.status}
        </p>
      </header>
      <div className="project-page-images">
        {images.map((src, index) => (
          <Image
            key={src}
            src={src}
            alt={index === 0 ? projectImageAlt(project) : ""}
            width={1600}
            height={900}
            sizes="(max-width: 900px) 100vw, 860px"
            priority={index === 0}
            unoptimized={isSvgImage(src)}
          />
        ))}
      </div>
      <p className="project-page-summary">{project.summary}</p>
      {project.detail ? <p>{project.detail}</p> : null}
      <div className="chip-list">
        {project.stack.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </div>
      {project.links.length ? (
        <div className="project-links">
          {project.links.map((link) => (
            <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
              {link.label} ↗
            </a>
          ))}
        </div>
      ) : null}
    </main>
  );
}
