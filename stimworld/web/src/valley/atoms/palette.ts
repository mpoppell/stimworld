/* palette (atom)
   For: every colour in the valley, by name.
   Remember: this is the only place a colour is written. Add one here, then use it by name. */
import * as THREE from "three";

export const PAL = {
  // one green ramp for the whole valley (G1-G6), shared paints (P1-P4), one gold, one glow
  water: "#577978", water2: "#b1dbeb", foam: "#b1dbeb",
  emerald: "#538840", teal: "#426e57", moss: "#538840", leaf: "#8da84b", shoot: "#93ca4a", spring: "#c3f68f",
  terra: "#bd605b", terra2: "#af7253", ochre: "#caa25a", sand: "#e9c892", plum: "#b06b80", plum2: "#b06b80", gold: "#e1b463",
  cyan: "#639a97", magenta: "#b06b80", amber: "#e1b463",
  white: "#d9ddc6", shade: "#d9ddc6", reclaim: "#a3b8a7", reclaim2: "#829695", // reclaimed paint: a pale glacial green, a shade darker for trim
  // These five were lost behind a comment long ago, so everything that asks for them comes out as window glass. Kept
  // that way until it's decided what they should be.
  glass: "white", p1: "white", p2: "white", p3: "white", p4: "white",
  // everything else that's used, named after what it looks like
  pureWhite: "#ffffff", grey78: "#c9cdc0", grey65: "#a6a8a0", grey64: "#9ea3a6", grey62: "#a5a196", grey60: "#9c9c96", grey58: "#9a978c",
  grey57: "#91968f", grey52: "#80868b", grey52c: "#8b887e", grey52b: "#7d8489", grey51b: "#82867f", grey51: "#84837f", grey50: "#7b8186",
  grey50b: "#7f857b", grey49: "#7e7c80", grey49b: "#7e7e7e", grey46: "#71767c", grey46b: "#727c71", grey45: "#6f7377", blueGrey: "#6b7179",
  battleshipGrey: "#67766f", metallicBlue: "#646a72", cadetBlue: "#5a6b6e", dullPurple: "#6a5d66", greyBrown: "#5f6a5a", slateGrey: "#59606a",
  denim: "#5c6067", dusk: "#555c65", grey36: "#5b5c5e", darkGreenBlue: "#565d63", twilight: "#585660", darkTaupe: "#5d6450", grey35: "#585c54",
  darkTurquoise: "#55594f", grey31: "#4a5052", grey28: "#464c46", darkGreyBlue: "#3f454c", grey25b: "#3e443e", grey25: "#3c423e", grey24: "#3a3f3c",
  darkGrey: "#3a4136", grey18: "#2b2f2d", dark: "#2a2f2b", darkBrown: "#2f2a26", pureBlack: "#000000", grey97: "#fffaeb", grey94: "#f4f1e8",
  lightGrey: "#f1ead8", grey88: "#e8e2d6", lightPink: "#e8dcc4", paleRose: "#eec5b3", grey81: "#d8d2c4", palePeach: "#ffd89a", lightPeach: "#e8d3a8",
  wheat: "#ffd28a", sandy: "#ffd98a", paleSalmon: "#edb896", beige: "#f0cd8b", cloudyBlue: "#c9c2b0", silver: "#cdbfa5", blush: "#e3997c",
  orangePink: "#ff6b5b", stone: "#b9b2a0", mushroom: "#b8aba0", putty: "#c8b48a", butterscotch: "#f0b860", taupe: "#cba380", coral: "#ff5a4a",
  fawn: "#d2ae74", sandstone: "#c9a77a", pastelOrange: "#ff8a3d", toupe: "#c2a878", bland: "#bda67a", tan: "#d9b25a", sandBrown: "#c9a46a",
  cement: "#b39c7d", sandyBrown: "#c49a6a", pumpkin: "#e8743a", dullOrange: "#cf8a51", dust: "#b49b6c", dustyRose: "#b87668", camel: "#bf9a5f",
  paleBrown: "#b98a5e", lightBrown: "#ac8566", warmGrey: "#9c8870", tanBrown: "#a47b4d", terraCotta: "#c0662f", leather: "#977552", mocha: "#a27046",
  lightMaroon: "#9b504b", purpleGrey: "#85715c", earth: "#9a6a3f", mediumGrey: "#7c6a58", rawSienna: "#8b6a48", sepia: "#975c3a",
  darkMauve: "#8e4a42", rawUmber: "#86664a", burntUmber: "#8e5542", sienna: "#94583a", dirtBrown: "#93623a", dullBrown: "#93603a",
  cinnamon: "#8a5a36", dirt: "#8a5a35", muddyBrown: "#7d5f42", warmBrown: "#8b4f33", oliveBrown: "#6e5e50", redBrown: "#863834", cocoa: "#825133",
  greenyBrown: "#7a5a3a", milkChocolate: "#76593b", rustBrown: "#7d3b33", mud: "#7d5232", mediumBrown: "#7a4f2e", brownRed: "#784628",
  mudBrown: "#6b4a32", darkOliveGreen: "#5b4634", purpleBrown: "#5e4030", chestnut: "#622c22", darkOlive: "#5a3f2a", reddyBrown: "#5a3e2a",
  brown: "#4f3a2a", chocolate: "#3c2314", chocolateBrown: "#281e14", grey98: "#fffff0", offWhite: "#fdf8d8", grey90: "#e8e8e0", lightTan: "#f4f2b5",
  lightKhaki: "#efea8e", paleOlive: "#bdc884", goldenrod: "#f3c63c", lightMossGreen: "#a7c957", darkBeige: "#9b9c6a", brownGrey: "#898663",
  khakiGreen: "#6f8a4e", camoGreen: "#5c6045", greenBrown: "#454f3a", pale: "#e1fbce", lightSeaGreen: "#9bea91", lightGreyGreen: "#8fe39a",
  lichen: "#8bba83", softGreen: "#82bf79", dullGreen: "#64a668", asparagus: "#7aa95c", drabGreen: "#6e9650", flatGreen: "#5d9a46", camo: "#6e8c50",
  darkTeal: "#3c4a3a", darkBlueGreen: "#3a4a32", darkGreen: "#142814", grey89: "#dfe7e3", seafoamBlue: "#7fd6a0", aquaMarine: "#6fe3a6",
  aquamarine: "#5fd39a", bluegrey: "#7bb2af", dullTeal: "#739f9e", bluegreen: "#4d6b62", gunmetal: "#4a6463", pine: "#41604a", darkAqua: "#3f5f5c",
  spruce: "#3d5a4a", petrol: "#2f5d4f", hunterGreen: "#14321e", darkForestGreen: "#14281e", paleSkyBlue: "#dce6f5", lightBlue: "#9fd0ff",
  lightGreyBlue: "#7fb3c7", steelGrey: "#5d8a91", stormyBlue: "#4f7c95", duskyBlue: "#3f6585", darkAquamarine: "#3e6e6e", deepTurquoise: "#3c6c6c",
  slate: "#486060", darkSlateBlue: "#2c4656", deepTeal: "#2e5252", charcoalGrey: "#254343", darkBlueGrey: "#1e3c46", charcoal: "#233f40",
  navy: "#14283c", lavenderBlue: "#9d8cff", lavender: "#b9a3e3", marine: "#1f2a52", liliac: "#e08cff", eggplant: "#2b2230", rose: "#d36669",
  raspberry: "#ba024c", berry: "#901e3f", cranberry: "#9d0037", wineRed: "#692232",
};
export const col = (h: string) => new THREE.Color(h);

/** A colour that lets what's behind it through: 0 can't be seen, 1 is solid. */
export const fade = (hex: string, solid: number) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",")},${solid})`;
/** A grey, from 0 for black to 1 for white. */
export const greyOf = (v: number) => `rgb(${v * 255},${v * 255},${v * 255})`;
