import { TAG, type Solids } from "./solids";

/** Where the camera stops. Bearings are compass degrees; x runs east and z south. */
export type Site = {
  eye: [x: number, z: number];
  /** Eye level above the ground or the water. */
  high: number;
  /** Which way we look: straight at the landmark. */
  look: number;
  /** How far down the free part of the screen the horizon sits, 0 to 1. Tall skylines need more. */
  sky: number;
  /** Compass bearing of the light, usually over one shoulder. */
  sun: number;
  /** Steps forward on a wide screen, where there is room to be closer. */
  step?: number;
  /** Hang the picture on the left on a wide screen, when something tall stands on the right. */
  left?: boolean;
};

// Real lookouts, chosen so every stop has one unmistakable piece of Sydney in front of us.
export const SITES: Record<string, Site[]> = {
  about: [
    { eye: [19.8, 8.4], high: 3.5, look: 296, sun: 70, sky: 0.12, step: 2 }, // Opera House and Bridge from Mrs Macquarie's Point
    { eye: [1.6, -9.4], high: 2.3, look: 190, sun: 45, sky: 0.5, step: 0, left: true }, // Circular Quay from the ferry
  ],
  flagship: [
    { eye: [-26.4, -16.8], high: 3.2, look: 116, sun: 340, sky: 0.14, step: 6 }, // The Bridge from Balls Head
    { eye: [-33, 20.4], high: 3.8, look: 55.5, sun: 280, sky: 0.3, step: 4 }, // Barangaroo from Pyrmont, between the Bridge and the Opera House
    { eye: [-7.2, -2], high: 1.9, look: 11, sun: 225, sky: 0.3, step: 2, left: true }, // Luna Park
    { eye: [31, -7], high: 2.6, look: 246, sun: 30, sky: 0.3, step: 4 }, // The whole skyline from Taronga
    { eye: [36, 6], high: 3, look: 256, sun: 30, sky: 0.35 }, // Spare: Double Bay
    { eye: [49, -8], high: 3.4, look: 254, sun: 30, sky: 0.3 }, // Spare: Nielsen Park
  ],
  education: [
    { eye: [46.4, 62.2], high: 3.4, look: 318, sun: 100, sky: 0.12, step: 1 }, // Moriah College on Queens Park, with the city behind
    { eye: [67.6, 50.8], high: 3.7, look: 312.5, sun: 72, sky: 0.12, step: 3 }, // Bondi Beach from the sea, with the city on the horizon
    { eye: [28, 62], high: 4, look: 322, sun: 100, sky: 0.14 }, // Spare: Centennial Park
  ],
  old: [{ eye: [57, 62.6], high: 3.2, look: 313, sun: 90, sky: 0.12, step: 2 }], // Waverley Cemetery, on the cliffs
};

export const PICTURE = { w: 4, h: 2.5 };

/** Light for the view over the whole harbour. */
export const OVERVIEW_SUN = 305;

/** A framed screen let down on two cables. Centred on the picture, facing local +z. */
export function stand(s: Solids) {
  const { w, h } = PICTURE;
  s.as(TAG.FRAME, 3).box(w + 0.2, h + 0.2, 0.14, 0, -h / 2 - 0.1, -0.08);
  s.as(TAG.SHEET, 4).quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]);
  s.as(TAG.STEEL, 5);
  for (const x of [-w * 0.36, w * 0.36]) s.beam([x, h / 2 + 0.08, -0.08], [x, 60, -0.08], 0.032);
}
