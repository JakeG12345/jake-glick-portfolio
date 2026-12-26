import type { StyleDef } from "../painter";
import { BLUEPRINT } from "./blueprint";
import { GOLDEN } from "./golden";
import { INK } from "./ink";
import { NIGHT } from "./night";
import { PAINTED } from "./painted";
import { PIXEL } from "./pixel";
import { POSTER } from "./poster";
import { TIMBER } from "./timber";
import { WATERCOLOUR } from "./watercolour";

export const STYLES: StyleDef[] = [POSTER, INK, WATERCOLOUR, GOLDEN, NIGHT, TIMBER, BLUEPRINT, PIXEL, PAINTED];

/** The style the page opens on. */
export const CHOSEN = STYLES.indexOf(GOLDEN);
