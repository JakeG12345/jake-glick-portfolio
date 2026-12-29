"use client";

import { useEffect, useMemo, useState } from "react";
import { allProjects } from "../data/projects";
import { oldProjects, ROOM } from "../walk/stops";
import { WAY_IDS, WAYS } from "../walk/ways";
import styles from "./studio.module.css";

type Json = Record<string, unknown>;
type Tab = "projects" | "city" | "site";

type Payload = {
  projects: Json[];
  city: Json[];
  site: Json;
};

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "projects", label: "Projects" },
  { id: "city", label: "Map stops" },
  { id: "site", label: "Site copy" },
];

const TIERS = ["flagship", "built", "artifact", "learning"];
const LINK_KINDS = ["repo", "live", "video", "store"];

/** The old projects that can have an island of their own in the void under the city. */
const SIGNS = oldProjects.map((p) => p.id);
const SIGN_NAMES = Object.fromEntries(oldProjects.map((p) => [p.id, p.title]));

const PROJECT_IDS = allProjects.map((p) => p.id);
const PROJECT_NAMES = { "": "None", ...Object.fromEntries(allProjects.map((p) => [p.id, p.hidden ? `${p.title} (hidden)` : p.title])) };

const str = (value: unknown) => (typeof value === "string" ? value : "");
const list = (value: unknown) => (Array.isArray(value) ? (value as string[]) : []);

/* ---------- small field primitives ---------- */

function Text({
  label,
  value,
  onChange,
  readOnly,
  wide,
}: {
  label: string;
  value: string;
  onChange?: (next: string) => void;
  readOnly?: boolean;
  wide?: boolean;
}) {
  return (
    <label className={`${styles.field} ${wide ? styles.wide : ""}`}>
      <span className={styles.label}>{label}</span>
      <input
        className={styles.input}
        value={value}
        readOnly={readOnly}
        onChange={(event) => onChange?.(event.target.value)}
      />
    </label>
  );
}

function Area({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <label className={`${styles.field} ${styles.wide}`}>
      <span className={styles.label}>{label}</span>
      <textarea
        className={styles.textarea}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function Select({
  label,
  value,
  options,
  names = {},
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  /** What to call an option, where its own name would not say much. */
  names?: Record<string, string>;
  onChange: (next: string) => void;
}) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      <select className={styles.select} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.includes(value) ? null : <option value={value}>{value || "—"}</option>}
        {options.map((option) => (
          <option key={option} value={option}>
            {names[option] ?? option}
          </option>
        ))}
      </select>
    </label>
  );
}

function Num({
  label,
  value,
  onChange,
  step = 0.05,
}: {
  label: string;
  value: number | undefined;
  onChange: (next: number | undefined) => void;
  step?: number;
}) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      <input
        className={styles.input}
        type="number"
        step={step}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value === "" ? undefined : Number(event.target.value))}
      />
    </label>
  );
}

function Colour({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const safe = /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#888888";
  return (
    <div className={styles.field}>
      <span className={styles.label}>Colour</span>
      <div className={styles.colorRow}>
        <input type="color" value={safe} onChange={(event) => onChange(event.target.value)} />
        <input className={styles.input} value={value} onChange={(event) => onChange(event.target.value)} />
      </div>
    </div>
  );
}

function StringList({
  label,
  values,
  onChange,
}: {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <div className={`${styles.field} ${styles.wide}`}>
      <span className={styles.label}>{label}</span>
      <div className={styles.chips}>
        {values.map((entry, index) => (
          <div className={styles.chip} key={index}>
            <input
              className={styles.input}
              value={entry}
              onChange={(event) => {
                const next = [...values];
                next[index] = event.target.value;
                onChange(next);
              }}
            />
            <button
              className={styles.iconButton}
              type="button"
              aria-label={`Remove ${label} item ${index + 1}`}
              onClick={() => onChange(values.filter((_, i) => i !== index))}
            >
              ×
            </button>
          </div>
        ))}
        <button className={styles.addButton} type="button" onClick={() => onChange([...values, ""])}>
          + Add {label.toLowerCase()}
        </button>
      </div>
    </div>
  );
}

/* ---------- editors ---------- */

function ProjectForm({ value, onChange }: { value: Json; onChange: (next: Json) => void }) {
  const set = (key: string, next: unknown) => onChange({ ...value, [key]: next });
  const links = Array.isArray(value.links) ? (value.links as Json[]) : [];

  return (
    <>
      <p className={styles.groupTitle}>Identity</p>
      <div className={styles.grid}>
        <label className={styles.field}>
          <span className={styles.label}>Show on site</span>
          <input
            type="checkbox"
            checked={value.hidden !== true}
            onChange={(event) => set("hidden", !event.target.checked)}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Featured (leads the archive)</span>
          <input
            type="checkbox"
            checked={value.featured === true}
            onChange={(event) => set("featured", event.target.checked)}
          />
        </label>
        <Text label="ID (not editable)" value={str(value.id)} readOnly />
        <Text label="Title" value={str(value.title)} onChange={(v) => set("title", v)} />
        <Text label="Short title" value={str(value.shortTitle)} onChange={(v) => set("shortTitle", v)} />
        <Text label="Year" value={str(value.year)} onChange={(v) => set("year", v)} />
        <Text label="Zone" value={str(value.zone)} onChange={(v) => set("zone", v)} />
        <Text label="Category" value={str(value.category)} onChange={(v) => set("category", v)} />
        <Select label="Tier" value={str(value.tier)} options={TIERS} onChange={(v) => set("tier", v)} />
        <Text label="Status" value={str(value.status)} onChange={(v) => set("status", v)} />
        <Colour value={str(value.color)} onChange={(v) => set("color", v)} />
      </div>

      <p className={styles.groupTitle}>Copy</p>
      <div className={styles.grid}>
        <Area label="Summary (archive card)" value={str(value.summary)} onChange={(v) => set("summary", v)} />
        <Area label="Detail (popup card)" value={str(value.detail)} onChange={(v) => set("detail", v)} />
      </div>

      <p className={styles.groupTitle}>Evidence</p>
      <div className={styles.grid}>
        <StringList label="Stack" values={list(value.stack)} onChange={(v) => set("stack", v)} />
        <StringList label="Proof" values={list(value.proof)} onChange={(v) => set("proof", v)} />
        <Text label="Source" value={str(value.source)} onChange={(v) => set("source", v)} />
        <Text label="Image override" value={str(value.image)} onChange={(v) => set("image", v)} />
        <StringList label="Gallery image" values={list(value.gallery)} onChange={(v) => set("gallery", v)} />
      </div>

      <p className={styles.groupTitle}>Links</p>
      <div className={styles.chips}>
        {links.map((link, index) => (
          <div className={styles.subCard} key={index}>
            <div className={styles.grid}>
              <Text
                label="Label"
                value={str(link.label)}
                onChange={(v) => {
                  const next = [...links];
                  next[index] = { ...link, label: v };
                  set("links", next);
                }}
              />
              <Select
                label="Kind"
                value={str(link.kind)}
                options={LINK_KINDS}
                onChange={(v) => {
                  const next = [...links];
                  next[index] = { ...link, kind: v };
                  set("links", next);
                }}
              />
              <Text
                label="URL"
                wide
                value={str(link.href)}
                onChange={(v) => {
                  const next = [...links];
                  next[index] = { ...link, href: v };
                  set("links", next);
                }}
              />
            </div>
            <button
              className={styles.addButton}
              type="button"
              onClick={() => set("links", links.filter((_, i) => i !== index))}
            >
              Remove link
            </button>
          </div>
        ))}
        <button
          className={styles.addButton}
          type="button"
          onClick={() => set("links", [...links, { label: "", href: "", kind: "repo" }])}
        >
          + Add link
        </button>
      </div>
    </>
  );
}

function CityForm({ value, onChange }: { value: Json; onChange: (next: Json) => void }) {
  const content = (value.content ?? {}) as Json;
  const setContent = (key: string, next: unknown) =>
    onChange({ ...value, content: { ...content, [key]: next } });
  const featured = value.base === "featured";

  return (
    <>
      <p className={styles.groupTitle}>Placement (set in code)</p>
      <div className={styles.grid}>
        <label className={styles.field}>
          <span className={styles.label}>Show on map</span>
          <input
            type="checkbox"
            checked={value.hidden !== true}
            onChange={(event) =>
              onChange(event.target.checked ? omit(value, "hidden") : { ...value, hidden: true })
            }
          />
        </label>
        <Select
          label="District (map tour)"
          value={str(value.district) || "none"}
          options={["none", "about", "flagship", "education", "old"]}
          onChange={(v) => onChange(v === "none" ? omit(value, "district") : { ...value, district: v })}
        />
        <Text label="ID" value={str(value.id)} readOnly />
        <Text label="Plot" value={str(value.plot)} readOnly />
        <Text
          label="Base"
          value={featured ? "overrides a project" : "standalone landmark"}
          readOnly
        />
        <Num label="Height" value={value.height as number} onChange={(v) => onChange({ ...value, height: v })} />
        <Num
          label="Heading (radians)"
          step={0.005}
          value={value.heading as number | undefined}
          onChange={(v) =>
            onChange(v === undefined ? omit(value, "heading") : { ...value, heading: v })
          }
        />
      </div>

      <p className={styles.groupTitle}>
        {featured ? "Overrides — blank fields fall back to the project" : "Landmark content"}
      </p>
      <div className={styles.grid}>
        <Text label="Title" value={str(content.title)} onChange={(v) => setContent("title", v)} />
        <Text label="Short title" value={str(content.shortTitle)} onChange={(v) => setContent("shortTitle", v)} />
        <Text label="Year" value={str(content.year)} onChange={(v) => setContent("year", v)} />
        <Text label="Zone" value={str(content.zone)} onChange={(v) => setContent("zone", v)} />
        <Text label="Category" value={str(content.category)} onChange={(v) => setContent("category", v)} />
        <Select label="Tier" value={str(content.tier)} options={TIERS} onChange={(v) => setContent("tier", v)} />
        <Text label="Status" value={str(content.status)} onChange={(v) => setContent("status", v)} />
        <Colour value={str(content.color)} onChange={(v) => setContent("color", v)} />
        <Area label="Summary" value={str(content.summary)} onChange={(v) => setContent("summary", v)} />
        <Area label="Detail" value={str(content.detail)} onChange={(v) => setContent("detail", v)} />
        <StringList label="Stack" values={list(content.stack)} onChange={(v) => setContent("stack", v)} />
        <StringList label="Proof" values={list(content.proof)} onChange={(v) => setContent("proof", v)} />
        <Text label="Source" value={str(content.source)} onChange={(v) => setContent("source", v)} />
      </div>
      <p className={styles.groupTitle}>
        Category “Landmark” means no card and no placard. A project whose stop is hidden shows up
        in the graveyard.
      </p>
    </>
  );
}

function omit(value: Json, key: string): Json {
  const next = { ...value };
  delete next[key];
  return next;
}

/** Buttons: what they say and where they lead. */
function LinksForm({ label, values, onChange }: { label: string; values: Json[]; onChange: (next: Json[] | undefined) => void }) {
  const set = (next: Json[]) => onChange(next.length ? next : undefined);
  return (
    <div className={`${styles.field} ${styles.wide}`}>
      <span className={styles.label}>{label}</span>
      {values.map((link, index) => {
        const update = (key: string, next: string) => set(values.map((l, i) => (i === index ? { ...l, [key]: next } : l)));
        return (
          <div className={styles.grid} key={index}>
            <Text label="Says" value={str(link.label)} onChange={(v) => update("label", v)} />
            <Text label="Address (mailto: uses the email under Contact)" value={str(link.href)} onChange={(v) => update("href", v)} />
            <button className={styles.addButton} type="button" onClick={() => set(values.filter((_, i) => i !== index))}>
              Remove button
            </button>
          </div>
        );
      })}
      <button className={styles.addButton} type="button" onClick={() => set([...values, { label: "", href: "" }])}>
        + Add a button
      </button>
    </div>
  );
}

/** The things to tell about a place, each next to a large picture or a video. */
function BlocksForm({ values, onChange }: { values: Json[]; onChange: (next: Json[] | undefined) => void }) {
  const set = (next: Json[]) => onChange(next.length ? next : undefined);
  return (
    <div className={`${styles.field} ${styles.wide}`}>
      <span className={styles.label}>Blocks: a few words next to a large picture or a video</span>
      {values.map((block, index) => {
        const update = (key: string, next: unknown) => set(values.map((b, i) => (i !== index ? b : next === undefined || next === "" ? omit(b, key) : { ...b, [key]: next })));
        return (
          <div className={styles.subCard} key={index}>
            <div className={styles.grid}>
              <Text label="Title" value={str(block.title)} onChange={(v) => set(values.map((b, i) => (i === index ? { ...b, title: v } : b)))} />
              <Select
                label="Project (its pictures and links; hidden when the project is)"
                value={str(block.project)}
                options={["", ...PROJECT_IDS]}
                names={PROJECT_NAMES}
                onChange={(v) => update("project", v)}
              />
              <Area label="Words (an empty line starts a new paragraph)" value={str(block.text)} onChange={(v) => set(values.map((b, i) => (i === index ? { ...b, text: v } : b)))} />
              <StringList label="Pictures, instead of the ones of the project (paths under public)" values={list(block.images)} onChange={(v) => update("images", v.length ? v : undefined)} />
              <Text label="YouTube video (the first picture shows until it plays)" wide value={str(block.video)} onChange={(v) => update("video", v.trim())} />
              <LinksForm label="Buttons, instead of the links of the project" values={Array.isArray(block.links) ? (block.links as Json[]) : []} onChange={(v) => update("links", v)} />
            </div>
            <div className={styles.chip}>
              {index > 0 && (
                <button className={styles.addButton} type="button" onClick={() => set([...values.slice(0, index - 1), block, values[index - 1], ...values.slice(index + 1)])}>
                  Move earlier
                </button>
              )}
              <button className={styles.addButton} type="button" onClick={() => set(values.filter((_, i) => i !== index))}>
                Remove block
              </button>
            </div>
          </div>
        );
      })}
      <button className={styles.addButton} type="button" onClick={() => set([...values, { title: "", text: "" }])}>
        + Add a block
      </button>
    </div>
  );
}

/** Marks, large, each with what it was for. */
function ResultsForm({ value, onChange }: { value: Json | undefined; onChange: (next: Json | undefined) => void }) {
  const rows = Array.isArray(value?.rows) ? (value.rows as Json[]) : [];
  const set = (next: Json[]) => onChange(next.length ? { title: "My results", ...value, rows: next } : undefined);
  return (
    <div className={`${styles.field} ${styles.wide}`}>
      <span className={styles.label}>Results: a row without a mark is left off</span>
      {value && <Text label="Title" value={str(value.title)} onChange={(title) => onChange({ ...value, title })} />}
      {rows.map((row, index) => {
        const update = (key: string, next: string) => set(rows.map((r, i) => (i === index ? { ...r, [key]: next } : r)));
        return (
          <div className={styles.grid} key={index}>
            <Text label="For" value={str(row.name)} onChange={(v) => update("name", v)} />
            <Text label="Mark" value={str(row.mark)} onChange={(v) => update("mark", v)} />
            <Text label="A few words (optional)" value={str(row.note)} onChange={(v) => update("note", v)} />
            <button className={styles.addButton} type="button" onClick={() => set(rows.filter((_, i) => i !== index))}>
              Remove result
            </button>
          </div>
        );
      })}
      <button className={styles.addButton} type="button" onClick={() => set([...rows, { name: "", mark: "", note: "" }])}>
        + Add a result
      </button>
    </div>
  );
}

/** One story of a place: pictures in order, each with when that was and a few words. */
function StoryForm({ value, onChange }: { value: Json; onChange: (next: Json | undefined) => void }) {
  const steps = Array.isArray(value.steps) ? (value.steps as Json[]) : [];
  // With no pictures left there is no story, and the place doesn't show it.
  const setSteps = (next: Json[]) => onChange(next.length ? { ...value, steps: next } : undefined);

  return (
    <div className={`${styles.field} ${styles.wide}`}>
      <Text label="Story title" value={str(value.title)} onChange={(title) => onChange({ ...value, title })} />
      <label className={styles.field}>
        <span className={styles.label}>Small square pictures, for drawings</span>
        <input
          type="checkbox"
          checked={value.square === true}
          onChange={(event) => onChange(event.target.checked ? { ...value, square: true } : omit(value, "square"))}
        />
      </label>
      {steps.map((step, index) => {
        const update = (key: string, next: string) => setSteps(steps.map((s, i) => (i === index ? { ...s, [key]: next } : s)));
        return (
          <div className={styles.subCard} key={index}>
            <div className={styles.grid}>
              <Text label="In bold: a time, a year or a name" value={str(step.when)} onChange={(v) => update("when", v)} />
              <Text label="A few words" value={str(step.text)} onChange={(v) => update("text", v)} />
              <Text label="Picture (path under public)" value={str(step.image)} onChange={(v) => update("image", v)} />
            </div>
            <div className={styles.chip}>
              {index > 0 && (
                <button
                  className={styles.addButton}
                  type="button"
                  onClick={() => setSteps([...steps.slice(0, index - 1), step, steps[index - 1], ...steps.slice(index + 1)])}
                >
                  Move earlier
                </button>
              )}
              <button className={styles.addButton} type="button" onClick={() => setSteps(steps.filter((_, i) => i !== index))}>
                Remove picture
              </button>
            </div>
          </div>
        );
      })}
      <button className={styles.addButton} type="button" onClick={() => setSteps([...steps, { when: "", text: "", image: "" }])}>
        + Add a picture
      </button>
    </div>
  );
}

/** Everything a place has to tell, one story after the other. */
function StoriesForm({ values, onChange }: { values: Json[]; onChange: (next: Json[] | undefined) => void }) {
  const set = (next: Json[]) => onChange(next.length ? next : undefined);
  return (
    <div className={`${styles.field} ${styles.wide}`}>
      <span className={styles.label}>Stories: pictures in order, each with a few words</span>
      {values.map((story, index) => (
        <div className={styles.subCard} key={index}>
          <StoryForm value={story} onChange={(next) => set(values.flatMap((s, i) => (i !== index ? [s] : next ? [next] : [])))} />
        </div>
      ))}
      <button className={styles.addButton} type="button" onClick={() => set([...values, { title: "", steps: [{ when: "", text: "", image: "" }] }])}>
        + Add a story
      </button>
    </div>
  );
}

/** What hangs in the void: old projects, and things that are not a project of their own. */
function IslandsForm({ values, onChange }: { values: Json[]; onChange: (next: Json[]) => void }) {
  const unused = SIGNS.filter((id) => !values.some((item) => item.id === id));
  return (
    <div className={styles.chips}>
      {values.map((item, index) => {
        const put = (next: Json) => onChange(values.map((u, i) => (i === index ? next : u)));
        const update = (key: string, next: unknown) => put(next === undefined || next === "" ? omit(item, key) : { ...item, [key]: next });
        const known = PROJECT_IDS.includes(str(item.id));
        const or = known ? " (empty uses the project's)" : "";
        return (
          <div className={styles.subCard} key={index}>
            <div className={styles.grid}>
              {known ? (
                <Select label="Old project" value={str(item.id)} options={SIGNS.filter((id) => id === item.id || unused.includes(id))} names={SIGN_NAMES} onChange={(id) => put({ id, line: "" })} />
              ) : (
                <Text label="Name in the address" value={str(item.id)} onChange={(v) => put({ ...item, id: v.toLowerCase().replace(/[^a-z0-9]+/g, "-") })} />
              )}
              <Text label={`Title${or}`} value={str(item.title)} onChange={(v) => update("title", v)} />
              <Text label="Name next to the year" value={str(item.short)} onChange={(v) => update("short", v)} />
              <Text label={`Year${or}`} value={str(item.year)} onChange={(v) => update("year", v)} />
              <Text label={`Colour, like #ff7a3d${or}`} value={str(item.color)} onChange={(v) => update("color", v)} />
              <Text label={`One line about it${or}`} wide value={str(item.line)} onChange={(line) => put({ ...item, line })} />
              <Area label={`About it, on its page${or}`} value={str(item.about)} onChange={(v) => update("about", v)} />
              <StringList label={`On its screen: one picture, or four (paths under public)${or}`} values={list(item.screen)} onChange={(v) => update("screen", v.length ? v : undefined)} />
              <LinksForm label={`Buttons under the words${or}`} values={Array.isArray(item.links) ? (item.links as Json[]) : []} onChange={(v) => update("links", v)} />
              <BlocksForm values={Array.isArray(item.blocks) ? (item.blocks as Json[]) : []} onChange={(v) => update("blocks", v)} />
            </div>
            <div className={styles.chip}>
              {index > 0 && (
                <button className={styles.addButton} type="button" onClick={() => onChange([...values.slice(0, index - 1), item, values[index - 1], ...values.slice(index + 1)])}>
                  Move earlier in its year
                </button>
              )}
              <button className={styles.addButton} type="button" onClick={() => onChange(values.filter((_, i) => i !== index))}>
                Remove island
              </button>
            </div>
          </div>
        );
      })}
      {values.length < ROOM && unused.length > 0 && (
        <button className={styles.addButton} type="button" onClick={() => onChange([...values, { id: unused[0], line: "" }])}>
          + Add an old project
        </button>
      )}
      {values.length < ROOM && (
        <button className={styles.addButton} type="button" onClick={() => onChange([...values, { id: `other-${values.length + 1}`, title: "Something else", year: "", line: "" }])}>
          + Add something else
        </button>
      )}
    </div>
  );
}

function SiteForm({ value, onChange }: { value: Json; onChange: (next: Json) => void }) {
  const hero = (value.hero ?? {}) as Json;
  const stats = (value.stats ?? {}) as Json;
  const sections = (value.sections ?? {}) as Json;
  const contacts = Array.isArray(value.contactLinks) ? (value.contactLinks as Json[]) : [];
  const experiences = Array.isArray(value.experiences) ? (value.experiences as Json[]) : [];
  const courses = Array.isArray(value.courses) ? (value.courses as Json[]) : [];
  const walk = (value.walk ?? {}) as Json;
  const places = Array.isArray(walk.places) ? (walk.places as Json[]) : [];
  const under = Array.isArray(walk.under) ? (walk.under as Json[]) : [];
  const setSection = (name: string, key: string, next: string) => {
    const section = (sections[name] ?? {}) as Json;
    onChange({ ...value, sections: { ...sections, [name]: { ...section, [key]: next } } });
  };

  return (
    <>
      <p className={styles.groupTitle}>Hero</p>
      <div className={styles.grid}>
        <Text label="Kicker" value={str(hero.kicker)} onChange={(v) => onChange({ ...value, hero: { ...hero, kicker: v } })} />
        <Text label="Name" value={str(hero.name)} onChange={(v) => onChange({ ...value, hero: { ...hero, name: v } })} />
        <Area label="Intro" value={str(hero.intro)} onChange={(v) => onChange({ ...value, hero: { ...hero, intro: v } })} />
        <Select
          label="Home page layout"
          value={str(value.homeLayout) || "city"}
          options={["walk", "projects", "city", "map"]}
          onChange={(v) => onChange({ ...value, homeLayout: v })}
        />
        <Select
          label="Walk: how you get around (see them all at /ways)"
          value={str(value.walkWay) || "foot"}
          options={WAY_IDS}
          names={Object.fromEntries(WAY_IDS.map((id, i) => [id, `${i + 1}. ${WAYS[id].name}`]))}
          onChange={(v) => onChange({ ...value, walkWay: v })}
        />
        <Text label="Opening line (projects layout)" wide value={str(hero.line)} onChange={(v) => onChange({ ...value, hero: { ...hero, line: v } })} />
        <Text label="Photo (projects layout)" value={str(hero.photo)} onChange={(v) => onChange({ ...value, hero: { ...hero, photo: v } })} />
      </div>

      <p className={styles.groupTitle}>Walk: the words at each place, in the order that “Next stop” goes through them</p>
      <div className={styles.chips}>
        {places.map((item, index) => {
          const update = (key: string, next: unknown) => {
            const copy = [...places];
            copy[index] = next === undefined ? omit(item, key) : { ...item, [key]: next };
            onChange({ ...value, walk: { ...walk, places: copy } });
          };
          const earlier = () => {
            const copy = [...places];
            [copy[index - 1], copy[index]] = [copy[index], copy[index - 1]];
            onChange({ ...value, walk: { ...walk, places: copy } });
          };
          return (
            <div className={styles.subCard} key={str(item.id)}>
              <div className={styles.grid}>
                <Text label="Place" value={str(item.id)} readOnly />
                <Text label="Title" value={str(item.title)} onChange={(v) => update("title", v)} />
                <Text label="Name on the map" value={str(item.short)} onChange={(v) => update("short", v)} />
                <Text label="One line about it" wide value={str(item.line)} onChange={(v) => update("line", v)} />
                <Area label="About it (an empty line starts a new paragraph)" value={str(item.about)} onChange={(v) => update("about", v)} />
                <StringList label="On its screen: one picture, or four (paths under public)" values={list(item.screen)} onChange={(v) => update("screen", v.length ? v : undefined)} />
                <LinksForm label="Buttons under the words" values={Array.isArray(item.links) ? (item.links as Json[]) : []} onChange={(v) => update("links", v)} />
                <ResultsForm value={item.results as Json | undefined} onChange={(v) => update("results", v)} />
                <Text label="My post about it (link, optional)" wide value={str(item.post)} onChange={(v) => update("post", v.trim() || undefined)} />
                <StoriesForm values={Array.isArray(item.stories) ? (item.stories as Json[]) : []} onChange={(v) => update("stories", v)} />
                <BlocksForm values={Array.isArray(item.blocks) ? (item.blocks as Json[]) : []} onChange={(v) => update("blocks", v)} />
              </div>
              {index > 0 && (
                <button className={styles.addButton} type="button" onClick={earlier}>
                  Move earlier
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p className={styles.groupTitle}>
        Walk: the old projects with an island of their own in the void, up to {ROOM}. They hang there newest first, once they have a picture. The wall at the top shows every one.
      </p>
      <IslandsForm values={under} onChange={(next) => onChange({ ...value, walk: { ...walk, under: next } })} />

      <p className={styles.groupTitle}>Stats — map stops and archive items are counted automatically</p>
      <div className={styles.grid}>
        <Text label="Public repos" value={str(stats.repos)} onChange={(v) => onChange({ ...value, stats: { ...stats, repos: v } })} />
        <Text label="Grad year" value={str(stats.gradYear)} onChange={(v) => onChange({ ...value, stats: { ...stats, gradYear: v } })} />
        <Text label="Grad label" value={str(stats.gradLabel)} onChange={(v) => onChange({ ...value, stats: { ...stats, gradLabel: v } })} />
      </div>

      {(["archive", "courses", "experience", "contact"] as const).map((name) => {
        const section = (sections[name] ?? {}) as Json;
        return (
          <div key={name}>
            <p className={styles.groupTitle}>{name} section</p>
            <div className={styles.grid}>
              <Text label="Eyebrow" value={str(section.eyebrow)} onChange={(v) => setSection(name, "eyebrow", v)} />
              <Text label="Heading" wide value={str(section.heading)} onChange={(v) => setSection(name, "heading", v)} />
              {"intro" in section ? (
                <Area label="Intro" value={str(section.intro)} onChange={(v) => setSection(name, "intro", v)} />
              ) : null}
            </div>
          </div>
        );
      })}

      <p className={styles.groupTitle}>Contact links — the icon follows the label</p>
      <div className={styles.chips}>
        {contacts.map((link, index) => (
          <div className={styles.subCard} key={index}>
            <div className={styles.grid}>
              <Text
                label="Label"
                value={str(link.label)}
                onChange={(v) => {
                  const next = [...contacts];
                  next[index] = { ...link, label: v };
                  onChange({ ...value, contactLinks: next });
                }}
              />
              <Text
                label="URL"
                value={str(link.href)}
                onChange={(v) => {
                  const next = [...contacts];
                  next[index] = { ...link, href: v };
                  onChange({ ...value, contactLinks: next });
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <p className={styles.groupTitle}>Districts — the four parts of the map tour, in tour order</p>
      <div className={styles.chips}>
        {(Array.isArray(value.districts) ? (value.districts as Json[]) : []).map((item, index, all) => {
          const update = (key: string, next: string) => {
            const copy = [...all];
            copy[index] = { ...item, [key]: next };
            onChange({ ...value, districts: copy });
          };
          return (
            <div className={styles.subCard} key={index}>
              <div className={styles.grid}>
                <Text label="ID (used by map stops)" value={str(item.id)} readOnly />
                <Text label="Label" value={str(item.label)} onChange={(v) => update("label", v)} />
                <Text label="Colour" value={str(item.color)} onChange={(v) => update("color", v)} />
              </div>
            </div>
          );
        })}
      </div>

      <p className={styles.groupTitle}>Courses — finished courses, not tutorials</p>
      <div className={styles.chips}>
        {courses.map((item, index) => {
          const update = (key: string, next: string) => {
            const copy = [...courses];
            copy[index] = { ...item, [key]: next };
            onChange({ ...value, courses: copy });
          };
          return (
            <div className={styles.subCard} key={index}>
              <div className={styles.grid}>
                <Text label="Name" wide value={str(item.name)} onChange={(v) => update("name", v)} />
                <Text label="Provider" value={str(item.provider)} onChange={(v) => update("provider", v)} />
                <Text label="Year" value={str(item.year)} onChange={(v) => update("year", v)} />
                <Text label="Image (path under /projects)" wide value={str(item.image)} onChange={(v) => update("image", v)} />
                <Text label="Link (certificate or course page)" wide value={str(item.href)} onChange={(v) => update("href", v)} />
              </div>
              <button
                className={styles.addButton}
                type="button"
                onClick={() => onChange({ ...value, courses: courses.filter((_, i) => i !== index) })}
              >
                Remove course
              </button>
            </div>
          );
        })}
        <button
          className={styles.addButton}
          type="button"
          onClick={() =>
            onChange({ ...value, courses: [...courses, { name: "", provider: "", year: "", image: "", href: "" }] })
          }
        >
          + Add course
        </button>
      </div>

      <p className={styles.groupTitle}>Experience</p>
      <div className={styles.chips}>
        {experiences.map((item, index) => {
          const update = (key: string, next: string) => {
            const copy = [...experiences];
            copy[index] = { ...item, [key]: next };
            onChange({ ...value, experiences: copy });
          };
          return (
            <div className={styles.subCard} key={index}>
              <div className={styles.grid}>
                <Text label="Role" value={str(item.role)} onChange={(v) => update("role", v)} />
                <Text label="Company" value={str(item.company)} onChange={(v) => update("company", v)} />
                <Text label="Date" value={str(item.date)} onChange={(v) => update("date", v)} />
                <Text label="Image (path under /projects)" wide value={str(item.image)} onChange={(v) => update("image", v)} />
              </div>
              <button
                className={styles.addButton}
                type="button"
                onClick={() => onChange({ ...value, experiences: experiences.filter((_, i) => i !== index) })}
              >
                Remove role
              </button>
            </div>
          );
        })}
        <button
          className={styles.addButton}
          type="button"
          onClick={() =>
            onChange({
              ...value,
              experiences: [...experiences, { role: "", company: "", date: "", image: "" }],
            })
          }
        >
          + Add role
        </button>
      </div>

      <p className={styles.groupTitle}>Footer</p>
      <StringList
        label="Footer lines"
        values={list(value.footer)}
        onChange={(v) => onChange({ ...value, footer: v })}
      />
    </>
  );
}

/* ---------- shell ---------- */

export default function Studio() {
  const [data, setData] = useState<Payload | null>(null);
  const [tab, setTab] = useState<Tab>("projects");
  const [selected, setSelected] = useState(0);
  const [query, setQuery] = useState("");
  const [dirty, setDirty] = useState<Record<Tab, boolean>>({ projects: false, city: false, site: false });
  const [note, setNote] = useState<{ tone: string; text: string }>({ tone: "idle", text: "" });

  useEffect(() => {
    fetch("/api/studio")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("Load failed"))))
      .then(setData)
      .catch(() => setNote({ tone: "error", text: "Could not load content" }));
  }, []);

  const anyDirty = dirty.projects || dirty.city || dirty.site;
  useEffect(() => {
    if (!anyDirty) return undefined;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [anyDirty]);

  const rows = useMemo(() => {
    if (!data || tab === "site") return [];
    const items = tab === "projects" ? data.projects : data.city;
    const clean = query.trim().toLowerCase();
    return items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => {
        if (!clean) return true;
        const title = tab === "projects" ? str(item.title) : str((item.content as Json)?.title) || str(item.id);
        return `${str(item.id)} ${title}`.toLowerCase().includes(clean);
      });
  }, [data, tab, query]);

  if (!data) {
    return (
      <div className={styles.shell}>
        <div className={styles.topbar}>
          <span className={styles.brand}>Studio</span>
        </div>
        <p className={styles.empty}>{note.text || "Loading content…"}</p>
      </div>
    );
  }

  const updateItem = (next: Json) => {
    if (tab === "site") {
      setData({ ...data, site: next });
    } else {
      const items = [...(tab === "projects" ? data.projects : data.city)];
      items[selected] = next;
      setData(tab === "projects" ? { ...data, projects: items } : { ...data, city: items });
    }
    setDirty({ ...dirty, [tab]: true });
    setNote({ tone: "dirty", text: "Unsaved changes" });
  };

  const save = async () => {
    setNote({ tone: "idle", text: "Saving…" });
    const body = tab === "projects" ? data.projects : tab === "city" ? data.city : data.site;
    try {
      const response = await fetch(`/api/studio?file=${tab}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Save failed");
      setDirty({ ...dirty, [tab]: false });
      setNote({ tone: "saved", text: `Saved ${result.saved}.json — the site reloads itself` });
    } catch (error) {
      setNote({ tone: "error", text: error instanceof Error ? error.message : "Save failed" });
    }
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      if (dirty[tab]) void save();
    }
  };

  const current =
    tab === "site" ? data.site : (tab === "projects" ? data.projects : data.city)[selected];

  return (
    <div className={styles.shell} onKeyDown={onKeyDown}>
      <div className={styles.topbar}>
        <span className={styles.brand}>Studio</span>
        <span className={styles.brandNote}>app/data/{tab}.json</span>
        <div className={styles.tabs}>
          {TABS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={styles.tab}
              data-active={tab === entry.id}
              onClick={() => {
                setTab(entry.id);
                setSelected(0);
                setQuery("");
              }}
            >
              {entry.label}
              {dirty[entry.id] ? " •" : ""}
            </button>
          ))}
        </div>
        <span className={styles.spacer} />
        <span className={styles.status} data-tone={note.tone}>
          {note.text}
        </span>
        <a className={styles.viewLink} href="/" target="_blank" rel="noreferrer">
          View site ↗
        </a>
        <button className={styles.save} type="button" disabled={!dirty[tab]} onClick={save} title="Save (⌘S)">
          Save
        </button>
      </div>

      <div className={styles.body}>
        {tab === "site" ? (
          <div className={styles.list}>
            <p className={styles.empty}>Everything on this tab is one file.</p>
          </div>
        ) : (
          <div className={styles.list}>
            <input
              className={styles.search}
              value={query}
              placeholder="Search…"
              onChange={(event) => setQuery(event.target.value)}
            />
            {rows.map(({ item, index }) => {
              const content = (item.content ?? {}) as Json;
              const title = tab === "projects" ? str(item.title) : str(content.title) || str(item.id);
              const meta =
                tab === "projects"
                  ? `${str(item.year)} · ${str(item.tier)}${item.hidden === true ? " · hidden" : ""}`
                  : `${str(item.plot)} · ${str(item.base)}${item.hidden === true ? " · hidden" : ""}`;
              return (
                <button
                  key={str(item.id) || index}
                  type="button"
                  className={styles.row}
                  data-active={index === selected}
                  onClick={() => setSelected(index)}
                >
                  <span className={styles.rowTitle}>{title || str(item.id)}</span>
                  <span className={styles.rowMeta}>{meta}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className={styles.editor}>
          {tab === "projects" ? <ProjectForm value={current as Json} onChange={updateItem} /> : null}
          {tab === "city" ? <CityForm value={current as Json} onChange={updateItem} /> : null}
          {tab === "site" ? <SiteForm value={current as Json} onChange={updateItem} /> : null}
        </div>
      </div>
    </div>
  );
}
