/* scheme (state)
   For: the colour recipe: Stimworld's Material Design 3 palette for one source colour, light or dark, with the markers
   (focus, in progress and the rest) blended towards it. scripts/theme builds theme.css with it; Appearance uses it for your own colours.
   Remember: it's the one recipe, so a colour you pick and theme.css can't drift apart. */
import { Blend, Hct, MaterialDynamicColors, SchemeNeutral, SchemeTonalSpot, TonalPalette, argbFromHex, hexFromArgb } from "@material/material-color-utilities";

/** Stimworld's own source colours. */
export const SEEDS = {
  home: "#a8612a", // timber
  work: "#1d5b6e", // ink teal
  both: "#4f6358", // eucalyptus grey
  break: "#4f6358", // a pomodoro break: the Both seed, almost without colour
} as const;

/** Fixed meanings, nudged towards each palette's primary so they sit in the same family. */
export const MARKERS: Record<string, string> = {
  focus: "#c08a12", progress: "#3f8a4f", waiting: "#8a5aa8", watching: "#4f7a99", ongoing: "#7c7468", high: "#c7702a",
};

const ROLES = [
  "primary", "onPrimary", "primaryContainer", "onPrimaryContainer",
  "secondary", "onSecondary", "secondaryContainer", "onSecondaryContainer",
  "tertiary", "onTertiary", "tertiaryContainer", "onTertiaryContainer",
  "error", "onError", "errorContainer", "onErrorContainer",
  "background", "onBackground", "surface", "onSurface", "surfaceVariant", "onSurfaceVariant",
  "surfaceDim", "surfaceBright", "surfaceContainerLowest", "surfaceContainerLow", "surfaceContainer",
  "surfaceContainerHigh", "surfaceContainerHighest", "outline", "outlineVariant", "shadow", "scrim",
  "inverseSurface", "inverseOnSurface", "inversePrimary",
] as const;
const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

/** Every colour for one source colour, as CSS names and #rrggbb. quiet: a pomodoro break's, barely any colour. */
export function schemeFor(seed: string, dark: boolean, quiet = false): Record<string, string> {
  const Scheme = quiet ? SchemeNeutral : SchemeTonalSpot;
  const scheme = new Scheme(Hct.fromInt(argbFromHex(seed)), dark, 0);
  const out: Record<string, string> = {};
  for (const role of ROLES) out[`--md-sys-color-${kebab(role)}`] = hexFromArgb((MaterialDynamicColors as any)[role].getArgb(scheme));
  for (const [name, hex] of Object.entries(MARKERS)) {
    const pal = TonalPalette.fromInt(Blend.harmonize(argbFromHex(hex), scheme.sourceColorArgb));
    out[`--sw-${name}`] = hexFromArgb(pal.tone(dark ? 80 : 40));
    out[`--sw-${name}-container`] = hexFromArgb(pal.tone(dark ? 30 : 90));
    out[`--sw-on-${name}-container`] = hexFromArgb(pal.tone(dark ? 90 : 10));
  }
  return out;
}

/** A source colour's primary, light or dark: the Home and Work colours shown everywhere, as on stream group markers. */
export function primaryOf(seed: string, dark: boolean): string {
  return hexFromArgb(MaterialDynamicColors.primary.getArgb(new SchemeTonalSpot(Hct.fromInt(argbFromHex(seed)), dark, 0)));
}
