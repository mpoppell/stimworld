/* icons (state)
   For: the size of an icon, as its shared size in styles/tokens.css (--icon-14 to --icon-36).
   Remember: they follow the text size, so an icon beside words grows and shrinks with them. */

/** The icon sizes there are, in pixels at the usual text size. */
export type IconPixels = 14 | 16 | 18 | 20 | 24 | 32 | 36;

/** The shared size for these pixels, which follows the text size. */
export function iconSize(px: IconPixels): string {
  return `var(--icon-${px})`;
}
