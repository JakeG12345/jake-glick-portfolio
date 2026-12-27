/** A picture at the size that is drawn on the screens in the city: smaller for each one that shares its screen with others. */
export const imageUrl = (src: string, together = 1) => `/_next/image?url=${encodeURIComponent(src)}&w=${together > 6 ? 384 : together > 1 ? 750 : 1080}&q=75`;
