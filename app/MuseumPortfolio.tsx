"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { ArrowUpRight, Maximize2, MapPin, Minimize2, Search, X } from "lucide-react";
import { type Project, projects, projectImageSrc, projectImageAlt, isSvgImage } from "./data/projects";
import siteData from "./data/site.json";
import { WALK, WALK_PICTURE } from "./home";
import Mark from "./walk/Mark";
import {
  contactLinks,
  GRAVEYARD_ID,
  cityItems,
  archiveProjects,
  mapItems,
  selectableItems,
  landmarkStopIds,
  mapShortcutButtons,
  experiences,
  cityStats,
  ARCHIVE_PREVIEW,
  archiveRank,
  filters,
  linkIcon,
  districts,
  districtOf,
  tourStops,
} from "./cityModel";
import dynamic from "next/dynamic";

// The 3D city (and three.js with it) only downloads when it is opened.
const CityScene = dynamic(() => import("./CityScene"), {
  ssr: false,
  loading: () => <div className="city-canvas city-canvas-loading" role="status">Loading the city…</div>,
});

export default function MuseumPortfolio({ layout, look }: { layout?: string; /** "ink": the list drawn to match the walk, which it leads back to. */ look?: "ink" } = {}) {
  // "map": the city is the whole site, toured district by district.
  // "projects": photo and lead projects first, the city behind a tile.
  // anything else: the original city hero with the sections below it.
  const homeLayout = layout ?? siteData.homeLayout;
  const mapFirst = homeLayout === "map";
  const mapShellRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState(mapFirst && tourStops.length ? tourStops[0].id : cityItems[0].id);
  const [detailMode, setDetailMode] = useState<"closed" | "auto" | "pinned">(mapFirst ? "pinned" : "closed");
  const [travel, setTravel] = useState({ id: mapFirst && tourStops.length ? tourStops[0].id : "", n: mapFirst ? 1 : 0 });
  const [listOpen, setListOpen] = useState(false);
  // In the map layout a district's landmark (Town Hall) carries a card too.
  const opensCard = (id: string) => !landmarkStopIds.has(id) || (mapFirst && districtOf(id) !== null);
  const [dismissedZoneId, setDismissedZoneId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);
  // Archive cards open in place instead of throwing the reader back to the map.
  const [cardProject, setCardProject] = useState<Project | null>(null);
  const activeProject = selectableItems.find((project) => project.id === activeId) ?? cityItems[0];
  const detailsOpen = detailMode !== "closed";

  useEffect(() => {
    const syncFullscreenState = () => {
      setIsMapFullscreen(document.fullscreenElement === mapShellRef.current);
    };
    document.addEventListener("fullscreenchange", syncFullscreenState);
    return () => document.removeEventListener("fullscreenchange", syncFullscreenState);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("is-map-fullscreen", isMapFullscreen);
    const closeFallbackFullscreen = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.fullscreenElement === mapShellRef.current) {
        void document.exitFullscreen().catch(() => {
          setIsMapFullscreen(false);
        });
        return;
      }
      if (!document.fullscreenElement) {
        setIsMapFullscreen(false);
      }
    };
    document.addEventListener("keydown", closeFallbackFullscreen);
    return () => {
      document.body.classList.remove("is-map-fullscreen");
      document.removeEventListener("keydown", closeFallbackFullscreen);
    };
  }, [isMapFullscreen]);

  const openProjectDetails = (id: string, scrollToStage = false) => {
    setActiveId(id);
    setDetailMode(opensCard(id) ? "pinned" : "closed");
    setDismissedZoneId(null);
    if (scrollToStage) {
      requestAnimationFrame(() => {
        document.querySelector(".city-map-shell")?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
  };

  // /map?stop=jashby opens the tour at that stop.
  useEffect(() => {
    if (!mapFirst) return undefined;
    const requested = new URLSearchParams(window.location.search).get("stop");
    if (!requested || !mapItems.some((item) => item.id === requested)) return undefined;
    // Wait a frame so the scene is mounted before the ball is sent there.
    const frame = requestAnimationFrame(() => {
      setActiveId(requested);
      setDetailMode("pinned");
      setTravel((current) => ({ id: requested, n: current.n + 1 }));
    });
    return () => cancelAnimationFrame(frame);
  }, [mapFirst]);

  const closeProjectDetails = () => {
    setDetailMode("closed");
    setDismissedZoneId(activeId);
  };

  useEffect(() => {
    if (!cardProject) return undefined;
    const closeCardOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCardProject(null);
    };
    document.addEventListener("keydown", closeCardOnEscape);
    document.body.classList.add("has-project-modal");
    return () => {
      document.removeEventListener("keydown", closeCardOnEscape);
      document.body.classList.remove("has-project-modal");
    };
  }, [cardProject]);

  useEffect(() => {
    if (!detailsOpen) return undefined;

    const closeDetailsOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.fullscreenElement) {
        setDetailMode("closed");
        setDismissedZoneId(activeId);
      }
    };

    document.addEventListener("keydown", closeDetailsOnEscape);
    return () => document.removeEventListener("keydown", closeDetailsOnEscape);
  }, [activeId, detailsOpen]);

  const handleNearbyProjectChange = (id: string | null) => {
    if (detailMode === "pinned") return;

    if (!id) {
      setDismissedZoneId(null);
      setDetailMode((mode) => (mode === "auto" ? "closed" : mode));
      return;
    }

    setActiveId(id);
    if (!opensCard(id)) {
      setDetailMode((mode) => (mode === "auto" ? "closed" : mode));
      return;
    }
    if (dismissedZoneId !== id) {
      setDetailMode("auto");
    }
  };

  const toggleMapFullscreen = () => {
    const mapShell = mapShellRef.current;

    if (!isMapFullscreen) {
      setIsMapFullscreen(true);
      void mapShell?.requestFullscreen?.().catch(() => {
        setIsMapFullscreen(true);
      });
      return;
    }

    setIsMapFullscreen(false);
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {
        setIsMapFullscreen(false);
      });
    }
  };

  const [showAllProjects, setShowAllProjects] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const filteredProjects = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    return projects.filter((project) => {
      const filterMatches =
        filter === "All" ||
        project.category === filter ||
        (filter === "Learning" && project.tier === "learning");
      const searchMatches =
        !cleanQuery ||
        [project.title, project.shortTitle, project.summary, project.stack.join(" "), project.zone]
          .join(" ")
          .toLowerCase()
          .includes(cleanQuery);
      return filterMatches && searchMatches;
    })
      // Featured projects lead, drawn placeholder covers go last, and everything
      // else keeps its order.
      .sort((a, b) => archiveRank(a) - archiveRank(b));
  }, [filter, query]);
  // The archive opens short, which matters most on a phone: one column of
  // every project is a very long page.
  // The projects-first home page already shows the featured ones up top.
  const archiveList = homeLayout === "projects" && filter === "All" && !query.trim()
    ? filteredProjects.filter((project) => !project.featured)
    : filteredProjects;
  const archivePreview = homeLayout === "projects" ? 8 : ARCHIVE_PREVIEW;
  const archiveIsCut = !showAllProjects && filter === "All" && !query.trim() && archiveList.length > archivePreview;
  const visibleProjects = archiveIsCut ? archiveList.slice(0, archivePreview) : archiveList;

  const workFirst = homeLayout === "projects";
  const featuredProjects = projects.filter((project) => project.featured);
  // Guided moves open the stop's card and roll the ball there, even if the
  // visitor has been steering it themselves.
  const goToStop = (id: string) => {
    openProjectDetails(id);
    setTravel((current) => ({ id, n: current.n + 1 }));
  };
  const tourList = mapFirst ? tourStops : mapItems;
  const tourIndex = tourList.findIndex((item) => item.id === activeId);
  const stepStop = (direction: number) => {
    const next = tourIndex === -1 && direction < 0 ? tourList.length - 1 : tourIndex + direction;
    goToStop(tourList[(next + tourList.length) % tourList.length].id);
  };
  const activeDistrict = districts.find((district) => district.id === districtOf(activeId)) ?? null;
  const marks = contactLinks.map(({ label, href }) => <Mark key={href} href={href} label={label} />);
  const ribbon = (
        <nav className="contact-ribbon" aria-label="Primary navigation">
          {look ? (
            <Link className="walk-back" href={WALK} aria-label="Hop around Sydney"><Image src="/walk/head-full.webp" alt="" width={200} height={195} unoptimized priority /></Link>
          ) : (
            <a className="brand-lockup" href="#top" aria-label="Jake Glick home">
              <span>JG</span>
              <strong>Jake Glick</strong>
            </a>
          )}
          <div className="contact-links">
            {look ? marks : contactLinks.map(({ label, href, Icon }) => (
              <a key={href} href={href} target={href.startsWith("mailto:") ? undefined : "_blank"} rel={href.startsWith("mailto:") ? undefined : "noreferrer"}>
                <Icon size={17} aria-hidden="true" />
                {label}
              </a>
            ))}
          </div>
        </nav>
  );
  const stage = (
            <div className="city-stage">
              <CityScene
                activeId={activeId}
                onInspectProject={openProjectDetails}
                onNearbyProjectChange={handleNearbyProjectChange}
                travel={travel}
              />
              {detailsOpen ? (
                activeProject.id === GRAVEYARD_ID ? (
                  <GraveyardGallery
                    title={activeProject.title}
                    items={archiveProjects}
                    onPick={setCardProject}
                    onClose={closeProjectDetails}
                  />
                ) : mapFirst && landmarkStopIds.has(activeProject.id) ? (
                  <AboutCard onClose={closeProjectDetails} onStart={() => stepStop(1)} />
                ) : (
                  <ProjectInspector key={activeProject.id} project={activeProject} onClose={closeProjectDetails}>
                    {mapFirst && activeProject.id === "idea-aid" ? <CourseStrip /> : null}
                  </ProjectInspector>
                )
              ) : null}
              <div className="stage-dock">
                <div className="interest-strip" aria-label="Jump to a place on the map" hidden={mapFirst}>
                  {mapShortcutButtons.map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      className={activeId === id ? "is-active" : ""}
                      onClick={() => openProjectDetails(id)}
                    >
                      <Icon size={15} aria-hidden="true" />
                      {label}
                    </button>
                  ))}
                </div>
                <p className="stage-hint" aria-hidden="true">
                  <kbd>WASD</kbd> roll <kbd>Space</kbd> jump <kbd>Click</kbd> travel
                </p>
              </div>
            </div>
  );

  const sections = (
    <>
      <section className="archive-section" id="archive" aria-labelledby="archive-title">
        <div className="section-copy">
          <p className="eyebrow">{siteData.sections.archive.eyebrow}</p>
          <h2 id="archive-title">{siteData.sections.archive.heading}</h2>
        </div>

        <div className="archive-controls">
          <label className="search-box">
            <Search size={18} aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search projects"
              aria-label="Search projects"
            />
          </label>
          <div className="filter-row" aria-label="Archive filters">
            {filters.map((item) => (
              <button
                key={item}
                type="button"
                className={filter === item ? "is-active" : ""}
                onClick={() => setFilter(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="archive-grid">
          {visibleProjects.map((project) => {
            const imageSrc = projectImageSrc(project);

            return (
              <button
                className={`archive-card ${project.featured ? "is-featured" : ""} ${project.id === cardProject?.id ? "is-active" : ""}`}
                key={project.id}
                type="button"
                onClick={() => setCardProject(project)}
                aria-haspopup="dialog"
                style={{ "--project-color": project.color } as CSSProperties}
              >
                <span className="archive-thumb" aria-hidden="true">
                  <Image
                    src={imageSrc}
                    alt=""
                    width={480}
                    height={270}
                    sizes="(max-width: 760px) 92vw, (max-width: 1180px) 45vw, 280px"
                    unoptimized={isSvgImage(imageSrc)}
                  />
                </span>
                <span className="archive-caption">
                  <strong>{project.title}</strong>
                  <span className="archive-year">{project.year}</span>
                </span>
              </button>
            );
          })}
        </div>
        {archiveIsCut ? (
          <button className="archive-more" type="button" onClick={() => setShowAllProjects(true)}>
            See all {archiveList.length} projects
          </button>
        ) : null}
      </section>

      {siteData.courses.length ? (
        <section className="courses-section" id="courses" aria-labelledby="courses-title">
          <div className="section-copy">
            <p className="eyebrow">{siteData.sections.courses.eyebrow}</p>
            <h2 id="courses-title">{siteData.sections.courses.heading}</h2>
          </div>
          <div className="courses-list">
            {siteData.courses.map((course) => (
              <a className="course-card" key={course.name} href={course.href || undefined} target="_blank" rel="noreferrer">
                {course.image ? (
                  <span className="course-thumb" aria-hidden="true">
                    <Image src={course.image} alt="" width={640} height={480} sizes="(max-width: 760px) 92vw, 380px" />
                  </span>
                ) : null}
                <span className="course-meta">{course.provider} · {course.year}</span>
                <strong>{course.name}</strong>
              </a>
            ))}
          </div>
        </section>
      ) : null}

      <section className="experience-section" id="experience" aria-labelledby="experience-title">
        <div className="section-copy">
          <p className="eyebrow">{siteData.sections.experience.eyebrow}</p>
          <h2 id="experience-title">{siteData.sections.experience.heading}</h2>
        </div>
        <div className="experience-list">
          {experiences.map((item) => (
            <article className="experience-row" key={`${item.company}-${item.role}`}>
              <div className="experience-thumb" aria-hidden="true">
                {item.image ? (
                  <Image src={item.image} alt="" width={480} height={270} sizes="(max-width: 760px) 92vw, 240px" />
                ) : (
                  <b>{item.company.slice(0, 1)}</b>
                )}
              </div>
              <div>
                <span>{item.date}</span>
                <h3>{item.company}</h3>
                <p>{item.role}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="contact-section" id="contact" aria-labelledby="contact-title">
        <div className="section-copy">
          <p className="eyebrow">{siteData.sections.contact.eyebrow}</p>
          <h2 id="contact-title">{siteData.sections.contact.heading}</h2>
        </div>
        <div className="contact-card">
          {look ? marks : contactLinks.map(({ label, href, Icon }) => (
            <a key={href} href={href} target={href.startsWith("mailto:") ? undefined : "_blank"} rel={href.startsWith("mailto:") ? undefined : "noreferrer"}>
              <Icon size={20} aria-hidden="true" />
              {label}
              <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          ))}
        </div>
      </section>

      <footer className="footer">
        {siteData.footer.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </footer>
    </>
  );

  return (
    <main className={`city-page${mapFirst ? " map-page" : ""}`} data-look={look} id="top">
      {mapFirst ? (
        <section className="map-hero" id="museum" aria-label="Portfolio city">
          {stage}
          <header className="map-top">
            <a className="map-brand" href="#top" onClick={() => goToStop(tourStops[0].id)}>
              {siteData.hero.photo ? (
                <Image src={siteData.hero.photo} alt="" width={88} height={88} priority />
              ) : null}
              <h1>{siteData.hero.name}</h1>
            </a>
            <nav className="district-tabs" aria-label="Districts">
              {districts.map((district) => {
                const first = tourStops.find((item) => districtOf(item.id) === district.id);
                if (!first) return null;
                return (
                  <button
                    key={district.id}
                    type="button"
                    className={activeDistrict?.id === district.id ? "is-active" : ""}
                    style={{ "--district-color": district.color } as CSSProperties}
                    onClick={() => goToStop(first.id)}
                  >
                    <i aria-hidden="true" />
                    {district.label}
                  </button>
                );
              })}
            </nav>
            <button className="map-list-button" type="button" onClick={() => setListOpen(true)}>
              <Search size={16} aria-hidden="true" />
              All projects
            </button>
          </header>
          <div className="tour-bar" aria-label="Guided tour">
            <button type="button" onClick={() => stepStop(-1)} aria-label="Previous stop">← Back</button>
            <p>
              <strong>{activeDistrict?.label ?? "Sydney"}</strong>
              <span>{tourIndex === -1 ? "Press Next to tour" : `${tourIndex + 1} of ${tourList.length}`}</span>
            </p>
            <button type="button" className="is-primary" onClick={() => stepStop(1)} aria-label="Next stop">Next →</button>
          </div>
          {listOpen ? (
            <div className="list-panel" role="dialog" aria-modal="true" aria-label="All projects">
              <button className="list-panel-close" type="button" onClick={() => setListOpen(false)}>
                <X size={18} aria-hidden="true" />
                Back to the map
              </button>
              {sections}
            </div>
          ) : null}
        </section>
      ) : workFirst ? (
        <section className="work-hero" id="museum" aria-labelledby="hero-title">
          {ribbon}
          <div className="work-intro">
            {siteData.hero.photo ? (
              <Image className="work-photo" src={siteData.hero.photo} alt={siteData.hero.name} width={200} height={200} priority />
            ) : null}
            <div>
              <h1 id="hero-title">{siteData.hero.name}</h1>
              <p>{siteData.hero.line}</p>
            </div>
          </div>
          <div className="work-grid">
            {featuredProjects.map((project) => {
              const imageSrc = projectImageSrc(project);
              return (
                <button
                  className="work-card"
                  key={project.id}
                  type="button"
                  onClick={() => setCardProject(project)}
                  style={{ "--project-color": project.color } as CSSProperties}
                >
                  <span className="work-thumb">
                    <Image src={imageSrc} alt="" width={960} height={540} sizes="(max-width: 760px) 92vw, 600px" unoptimized={isSvgImage(imageSrc)} />
                  </span>
                  <strong>{project.title}</strong>
                  <span className="work-line">{project.summary}</span>
                </button>
              );
            })}
            {look ? (
              <Link className="work-card work-city-tile" href={WALK} aria-label="Hop around Sydney">
                <span className="work-thumb">
                  <Image src={WALK_PICTURE} alt="" width={1200} height={630} sizes="(max-width: 760px) 92vw, 1220px" />
                </span>
              </Link>
            ) : (
              <button className="work-card work-city-tile" type="button" onClick={() => setCityOpen(true)}>
                <span className="work-thumb">
                  <Image src="/projects/city-tile.jpg" alt="" width={1280} height={580} sizes="(max-width: 760px) 92vw, 1220px" />
                </span>
                <strong>Explore the 3D city</strong>
                <span className="work-line">A mini Sydney built from these projects. Press Next to tour it, or roll the ball yourself.</span>
              </button>
            )}
          </div>
          {cityOpen ? (
            <div className="city-overlay" role="dialog" aria-modal="true" aria-label="3D city">
              {stage}
              <div className="city-overlay-bar">
                <button type="button" onClick={() => stepStop(-1)}>← Back</button>
                <button type="button" onClick={() => stepStop(1)}>Next →</button>
                <button type="button" onClick={() => setCityOpen(false)} aria-label="Close the 3D city">Close</button>
              </div>
            </div>
          ) : null}
        </section>
      ) : (
      <section className="city-hero" id="museum" aria-labelledby="hero-title">
        {ribbon}

        <div className="city-hero-copy">
          <div className="city-intro">
            <p className="kicker">
              <MapPin size={16} aria-hidden="true" />
              {siteData.hero.kicker}
            </p>
            <h1 id="hero-title">{siteData.hero.name}</h1>
            {siteData.hero.intro ? <p>{siteData.hero.intro}</p> : null}
          </div>

          <div className="hero-stats" aria-label="Portfolio facts">
            {cityStats.map(([value, label]) => (
              <span key={label}>
                <strong>{value}</strong>
                {label}
              </span>
            ))}
          </div>
        </div>

        <div className="city-walkthrough">
          <div
            className={`city-map-shell${isMapFullscreen ? " is-fullscreen" : ""}`}
            ref={mapShellRef}
          >
            <div className="stage-toolbar" aria-label="3D map controls">
              <button
                className="stage-action"
                type="button"
                onClick={toggleMapFullscreen}
                aria-label={isMapFullscreen ? "Exit full screen map" : "Open full screen map"}
              >
                {isMapFullscreen ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
                <span>{isMapFullscreen ? "Exit full screen" : "Full screen"}</span>
              </button>
            </div>
            {stage}
          </div>
        </div>
      </section>
      )}

      {mapFirst ? null : sections}

      {cardProject ? (
        <div
          className="project-modal"
          role="dialog"
          aria-modal="true"
          aria-label={`${cardProject.title} details`}
        >
          <button
            className="project-modal-scrim"
            type="button"
            onClick={() => setCardProject(null)}
            aria-label="Close project details"
          />
          <div className="project-modal-card">
            <ProjectInspector key={cardProject.id} project={cardProject} onClose={() => setCardProject(null)} />
          </div>
        </div>
      ) : null}
    </main>
  );
}

/** Town Hall's card in the map layout: who I am, where I've worked, how to reach me. */
function AboutCard({ onClose, onStart }: { onClose: () => void; onStart: () => void }) {
  return (
    <aside className="project-inspector about-card">
      <div className="inspector-header">
        <div className="about-heading">
          {siteData.hero.photo ? <Image src={siteData.hero.photo} alt={siteData.hero.name} width={144} height={144} /> : null}
          <div className="inspector-heading">
            <h2>{siteData.hero.name}</h2>
            <p className="status-line">Sydney</p>
          </div>
        </div>
        <button className="inspector-close" type="button" onClick={onClose} aria-label="Close about me">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <p>{siteData.hero.line}</p>
      <ul className="about-roles">
        {experiences.map((item) => (
          <li key={`${item.company}-${item.role}`}>
            <strong>{item.company}</strong>
            <span>{item.role}</span>
            <small>{item.date}</small>
          </li>
        ))}
      </ul>
      <div className="project-links">
        {contactLinks.map(({ label, href, Icon }) => (
          <a key={href} href={href} target={href.startsWith("mailto:") ? undefined : "_blank"} rel={href.startsWith("mailto:") ? undefined : "noreferrer"}>
            <Icon size={16} aria-hidden="true" />
            {label}
          </a>
        ))}
      </div>
      <button className="about-start" type="button" onClick={onStart}>
        Start the tour →
      </button>
    </aside>
  );
}

/** Course certificates, shown on the education district's Harvard stop. */
function CourseStrip() {
  return (
    <div className="course-strip">
      {siteData.courses.map((course) => (
        <a key={course.href} href={course.href} target="_blank" rel="noreferrer">
          <Image src={course.image} alt="" width={320} height={220} sizes="170px" />
          <span>{course.name}</span>
          <small>{course.provider} · {course.year}</small>
        </a>
      ))}
    </div>
  );
}

function ProjectInspector({ project, onClose, children }: { project: Project; onClose: () => void; children?: ReactNode }) {
  const images = [projectImageSrc(project), ...(project.gallery ?? [])];
  const [shot, setShot] = useState(0);
  const imageSrc = images[shot] ?? images[0];

  return (
    <aside className="project-inspector" style={{ "--project-color": project.color } as CSSProperties}>
      <div className="inspector-header">
        <div className="inspector-heading">
          <h2>{project.title}</h2>
          <p className="status-line">{project.year} / {project.status}</p>
        </div>
        <button className="inspector-close" type="button" onClick={onClose} aria-label="Close project details">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="inspector-media">
        <Image
          src={imageSrc}
          alt={projectImageAlt(project)}
          width={720}
          height={430}
          sizes="(max-width: 760px) 88vw, 360px"
          loading="eager"
          unoptimized={isSvgImage(imageSrc)}
        />
      </div>
      {images.length > 1 ? (
        <div className="inspector-gallery" aria-label={`${project.title} images`}>
          {images.map((src, index) => (
            <button
              key={src}
              type="button"
              className={index === shot ? "is-active" : ""}
              onClick={() => setShot(index)}
              aria-label={`Show image ${index + 1}`}
            >
              <Image src={src} alt="" width={160} height={96} sizes="80px" unoptimized={isSvgImage(src)} />
            </button>
          ))}
        </div>
      ) : null}
      <p>{project.summary}</p>
      {children}
      <a className="inspector-permalink" href={`/projects/${project.id}`}>
        Open project page
      </a>
      <div className="chip-list" aria-label={`${project.title} stack`}>
        {project.stack.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </div>
      <div className="project-links">
        {project.links.length ? (
          project.links.map((link) => {
            const Icon = linkIcon(link.kind);
            return (
              <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
                <Icon size={16} aria-hidden="true" />
                {link.label}
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            );
          })
        ) : null}
      </div>
    </aside>
  );
}

/** The graveyard's card: every project without a map stop, as a wall of images. */
function GraveyardGallery({
  title,
  items,
  onPick,
  onClose,
}: {
  title: string;
  items: Project[];
  onPick: (project: Project) => void;
  onClose: () => void;
}) {
  return (
    <aside className="project-inspector graveyard-gallery">
      <div className="inspector-header">
        <div className="inspector-heading">
          <h2>{title}</h2>
          <p className="status-line">{items.length} projects</p>
        </div>
        <button className="inspector-close" type="button" onClick={onClose} aria-label="Close graveyard">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="graveyard-grid">
        {items.map((project) => {
          const imageSrc = projectImageSrc(project);
          return (
            <button
              key={project.id}
              type="button"
              onClick={() => onPick(project)}
              style={{ "--project-color": project.color } as CSSProperties}
            >
              <Image
                src={imageSrc}
                alt=""
                width={320}
                height={180}
                sizes="180px"
                unoptimized={isSvgImage(imageSrc)}
              />
              <span>{project.shortTitle || project.title}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
