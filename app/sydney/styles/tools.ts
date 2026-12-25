import { TAG } from "../solids";

/** Colours by material name; anything left out falls back to a base colour. */
export function palette(base: string, colours: Partial<Record<keyof typeof TAG, string>>) {
  const list = Array.from({ length: 32 }, () => base);
  for (const [name, colour] of Object.entries(colours)) list[TAG[name as keyof typeof TAG]] = colour;
  return list;
}
