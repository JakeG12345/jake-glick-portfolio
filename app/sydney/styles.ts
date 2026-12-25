import type { StyleDef } from "./painter";

export const CLAY: StyleDef = {
  id: "clay", name: "Clay",
  palette: ["#dfe8ee", "#7fb0c4", "#d9d2bf", "#a9bf86", "#ecd9a8", "#cdb48a", "#cfc8bb", "#9fb4c2", "#d8cfc0", "#d9b98a", "#c9724c", "#8b8f94", "#efe7d8", "#6d747a", "#55585c", "#fbf7ec", "#7a5a3c", "#c99f88",
    "#6f9a5a", "#4f7a50", "#e0b040", "#ffffff", "#2f7a55", "#f2c94c", "#d8412f", "#ffffff", "#3a3a3e", "#f2f0ea", "#49c0cf", "#333333", "#ffffff", "#ffcc33"],
  sun: [-0.5, 0.75, 0.35],
  glsl: `vec3 paint(Surf s, vec2 uv, vec3 ray) {
    vec3 c = uPal[s.tag];
    if (s.tag == SKY) return c;
    float k = max(0.0, dot(s.n, uSun)) * lit(s.p, s.n);
    c *= mix(vec3(0.42, 0.47, 0.58), vec3(1.08, 1.03, 0.95), k) * mix(0.6, 1.0, hollow(s, 0.8));
    vec2 e = edges(s, 1.0);
    return c * (1.0 - 0.25 * max(e.x, e.y) * smoothstep(80.0, 20.0, s.far));
  }`,
  ui: { bg: "#fff", fg: "#222", accent: "#222", ink: "#fff", sky: "#dfe8ee", radius: "12px", border: "none", font: "sans-serif" },
};

export const STYLES: StyleDef[] = [];
