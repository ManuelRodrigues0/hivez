import type { CSSProperties } from "react";

export type ColorMode = "light" | "dark";
export type ThemeId =
  | "hivez"
  | "spider-man"
  | "hello-kitty"
  | "batman"
  | "kuromi"
  | "matrix"
  | "minecraft"
  | "aurora"
  | "matcha"
  | "ocean"
  | "terracotta"
  | "lavender"
  | "espresso";
export type ThemeMotif =
  | "hive"
  | "web"
  | "ribbon"
  | "gotham"
  | "moon"
  | "code"
  | "voxel"
  | "aurora"
  | "leaf"
  | "wave"
  | "sun"
  | "bloom"
  | "orbit";

export interface ThemePalette {
  bg: string;
  surface: string;
  soft: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  secondary: string;
}
export interface AppearanceTheme {
  id: ThemeId;
  name: string;
  subtitle: string;
  story: string;
  category: "original" | "character" | "colour";
  motif: ThemeMotif;
  preferredMode: ColorMode;
  light: ThemePalette;
  dark: ThemePalette;
}

// Each edition has two deliberately tuned palettes. Mode remains a separate
// preference, so System and the existing day/night switch work for every edition.
export const APPEARANCE_THEMES: readonly AppearanceTheme[] = [
  {
    id: "hivez",
    name: "Hivez original",
    subtitle: "Right at home.",
    story:
      "Warm paper, forest ink, and a familiar little buzz. The place it all starts.",
    category: "original",
    motif: "hive",
    preferredMode: "light",
    light: {
      bg: "#f5f3eb",
      surface: "#fffef9",
      soft: "#eeede3",
      border: "#dddfd2",
      text: "#293326",
      muted: "#53604e",
      accent: "#365c43",
      onAccent: "#fffef7",
      secondary: "#b39a42",
    },
    dark: {
      bg: "#0b0d0e",
      surface: "#141719",
      soft: "#1b2022",
      border: "#343c3d",
      text: "#eef1e9",
      muted: "#afb9ad",
      accent: "#ffd43b",
      onAccent: "#171a13",
      secondary: "#83ab99",
    },
  },
  {
    id: "spider-man",
    name: "Spider-Man",
    subtitle: "Your friendly neighbourhood.",
    story:
      "Electric red. Midnight blue. A web of people looking out for their corner of the city.",
    category: "character",
    motif: "web",
    preferredMode: "dark",
    light: {
      bg: "#f3f5fb",
      surface: "#ffffff",
      soft: "#e8edf8",
      border: "#cbd3e6",
      text: "#172746",
      muted: "#52627e",
      accent: "#bc243c",
      onAccent: "#ffffff",
      secondary: "#2b5ec5",
    },
    dark: {
      bg: "#0b1223",
      surface: "#121d33",
      soft: "#1a2843",
      border: "#35435d",
      text: "#f4f5fc",
      muted: "#aab9d4",
      accent: "#ff6b7e",
      onAccent: "#280b17",
      secondary: "#75a5ff",
    },
  },
  {
    id: "hello-kitty",
    name: "Hello Kitty",
    subtitle: "A little extra kindness.",
    story:
      "Milk-white paper, cherry-pink ribbons, and the joy of making someone feel welcome.",
    category: "character",
    motif: "ribbon",
    preferredMode: "light",
    light: {
      bg: "#fff5f7",
      surface: "#fffdfd",
      soft: "#fbe6ed",
      border: "#e9c9d4",
      text: "#492538",
      muted: "#84586c",
      accent: "#b92d60",
      onAccent: "#ffffff",
      secondary: "#ca6d8b",
    },
    dark: {
      bg: "#22131e",
      surface: "#301d2a",
      soft: "#402536",
      border: "#654255",
      text: "#ffeff5",
      muted: "#d1a6bb",
      accent: "#ffa2c8",
      onAccent: "#43132c",
      secondary: "#e9bdd0",
    },
  },
  {
    id: "batman",
    name: "Batman",
    subtitle: "A light in the city.",
    story:
      "Graphite architecture and a sharp gold signal. For the ones who show up when it matters.",
    category: "character",
    motif: "gotham",
    preferredMode: "dark",
    light: {
      bg: "#f1f0e9",
      surface: "#fbfaf5",
      soft: "#e5e3d8",
      border: "#cbc8b9",
      text: "#26272b",
      muted: "#64645d",
      accent: "#785d0b",
      onAccent: "#ffffff",
      secondary: "#777b89",
    },
    dark: {
      bg: "#101114",
      surface: "#1a1c21",
      soft: "#252830",
      border: "#42454e",
      text: "#f4f2e8",
      muted: "#b6b6ba",
      accent: "#f4cc58",
      onAccent: "#241e0b",
      secondary: "#8d9bb5",
    },
  },
  {
    id: "kuromi",
    name: "Kuromi",
    subtitle: "Sweet. With a little mischief.",
    story:
      "Inky plum meets candy lavender. Soft edges, a rebellious streak, and a midnight moon.",
    category: "character",
    motif: "moon",
    preferredMode: "dark",
    light: {
      bg: "#f6f1fc",
      surface: "#fffbff",
      soft: "#ece1f8",
      border: "#d7c6e9",
      text: "#372448",
      muted: "#745b86",
      accent: "#7d36a8",
      onAccent: "#ffffff",
      secondary: "#ae4f86",
    },
    dark: {
      bg: "#18111f",
      surface: "#241a30",
      soft: "#32233f",
      border: "#514062",
      text: "#f7edff",
      muted: "#c3acd2",
      accent: "#d4a2ff",
      onAccent: "#301040",
      secondary: "#f39fc7",
    },
  },
  {
    id: "matrix",
    name: "The Matrix",
    subtitle: "See things differently.",
    story:
      "Deep black, phosphor green, and precise digital traces. A new perspective on your everyday.",
    category: "character",
    motif: "code",
    preferredMode: "dark",
    light: {
      bg: "#eef5ee",
      surface: "#fafff9",
      soft: "#deecdf",
      border: "#c0d5c3",
      text: "#153924",
      muted: "#4d6d55",
      accent: "#14633b",
      onAccent: "#ffffff",
      secondary: "#397b71",
    },
    dark: {
      bg: "#080f0b",
      surface: "#101c15",
      soft: "#192a1f",
      border: "#304c38",
      text: "#e4fae9",
      muted: "#9abca3",
      accent: "#80eca0",
      onAccent: "#102e1b",
      secondary: "#6bc2a9",
    },
  },
  {
    id: "minecraft",
    name: "Minecraft",
    subtitle: "A better world, block by block.",
    story:
      "Daylight on grass blocks. Diamond-blue details. Quiet deepslate after dark. A familiar world, with a little more room to build.",
    category: "character",
    motif: "voxel",
    preferredMode: "light",
    light: {
      bg: "#f0f2e9",
      surface: "#fbfcf7",
      soft: "#e3e9dd",
      border: "#c9d2c1",
      text: "#283a31",
      muted: "#5a6c60",
      accent: "#3e673a",
      onAccent: "#ffffff",
      secondary: "#247e89",
    },
    dark: {
      bg: "#121a1d",
      surface: "#1b272a",
      soft: "#243438",
      border: "#405653",
      text: "#ecf2e7",
      muted: "#adc1b8",
      accent: "#a9d875",
      onAccent: "#192a16",
      secondary: "#79d2d4",
    },
  },
  {
    id: "aurora",
    name: "Aurora",
    subtitle: "A quieter kind of magic.",
    story:
      "Northern lights in a deep blue sky. Cool mint, soft violet, and a little space to breathe.",
    category: "colour",
    motif: "aurora",
    preferredMode: "dark",
    light: {
      bg: "#f1f6fa",
      surface: "#fbfdff",
      soft: "#e2edf3",
      border: "#c9d8e1",
      text: "#233448",
      muted: "#566b7e",
      accent: "#226c68",
      onAccent: "#ffffff",
      secondary: "#8061a8",
    },
    dark: {
      bg: "#0e1726",
      surface: "#172338",
      soft: "#213049",
      border: "#3a4b67",
      text: "#edf4fc",
      muted: "#a6b8d0",
      accent: "#89e2d0",
      onAccent: "#102f30",
      secondary: "#b7a3f6",
    },
  },
  {
    id: "matcha",
    name: "Matcha",
    subtitle: "Take a slower moment.",
    story:
      "Tea leaves, oat milk, and softly textured greens. A small everyday ritual, made digital.",
    category: "colour",
    motif: "leaf",
    preferredMode: "light",
    light: {
      bg: "#f2f3e8",
      surface: "#fcfcf4",
      soft: "#e6ead5",
      border: "#cbd3b5",
      text: "#303c27",
      muted: "#606e50",
      accent: "#48612e",
      onAccent: "#ffffff",
      secondary: "#a08c51",
    },
    dark: {
      bg: "#181e15",
      surface: "#222c1d",
      soft: "#2e3a27",
      border: "#47583c",
      text: "#edf2e3",
      muted: "#b1bfa0",
      accent: "#bbd88e",
      onAccent: "#263615",
      secondary: "#d1bb85",
    },
  },
  {
    id: "ocean",
    name: "Ocean",
    subtitle: "A fresh point of view.",
    story:
      "Salt-white surfaces and open-water blue. Clear, unhurried, and always a little refreshing.",
    category: "colour",
    motif: "wave",
    preferredMode: "light",
    light: {
      bg: "#eff6f8",
      surface: "#fcfeff",
      soft: "#e0eef2",
      border: "#c3d8e0",
      text: "#1b3b4a",
      muted: "#526f7c",
      accent: "#126c8c",
      onAccent: "#ffffff",
      secondary: "#548c90",
    },
    dark: {
      bg: "#0b1b24",
      surface: "#132a35",
      soft: "#1d3946",
      border: "#365967",
      text: "#eaf7fb",
      muted: "#a2c2cf",
      accent: "#81d4f3",
      onAccent: "#0c3545",
      secondary: "#8dccc2",
    },
  },
  {
    id: "terracotta",
    name: "Terracotta",
    subtitle: "Warmth, by nature.",
    story:
      "Sun-baked clay, linen, and earthy red. The feeling of a familiar street at golden hour.",
    category: "colour",
    motif: "sun",
    preferredMode: "light",
    light: {
      bg: "#f8f1e9",
      surface: "#fffbf5",
      soft: "#efe1d4",
      border: "#ddc9b8",
      text: "#4b332a",
      muted: "#7d6051",
      accent: "#a3472d",
      onAccent: "#ffffff",
      secondary: "#9a7943",
    },
    dark: {
      bg: "#241814",
      surface: "#32231d",
      soft: "#443027",
      border: "#63483b",
      text: "#f9efe5",
      muted: "#cfaf99",
      accent: "#f4ad88",
      onAccent: "#402215",
      secondary: "#d7c08c",
    },
  },
  {
    id: "lavender",
    name: "Lavender",
    subtitle: "Room for a softer day.",
    story:
      "Powder lilac and deep violet ink. Thoughtful, airy, and a little unexpected.",
    category: "colour",
    motif: "bloom",
    preferredMode: "light",
    light: {
      bg: "#f4f1fa",
      surface: "#fdfbff",
      soft: "#eae3f5",
      border: "#d5cbe7",
      text: "#3f3153",
      muted: "#756387",
      accent: "#715199",
      onAccent: "#ffffff",
      secondary: "#ab7394",
    },
    dark: {
      bg: "#1b1725",
      surface: "#282134",
      soft: "#362d45",
      border: "#534563",
      text: "#f4eefc",
      muted: "#c1afd2",
      accent: "#cbb1ee",
      onAccent: "#322244",
      secondary: "#e5adc8",
    },
  },
  {
    id: "espresso",
    name: "Espresso",
    subtitle: "Stay a little longer.",
    story:
      "Roasted coffee, dark walnut, and warm caramel. A late-night conversation in your favourite corner.",
    category: "colour",
    motif: "orbit",
    preferredMode: "dark",
    light: {
      bg: "#f3eee7",
      surface: "#fcf8f2",
      soft: "#e8dfd3",
      border: "#d2c3b2",
      text: "#3f3027",
      muted: "#766353",
      accent: "#765034",
      onAccent: "#ffffff",
      secondary: "#9a7949",
    },
    dark: {
      bg: "#1b1512",
      surface: "#29201a",
      soft: "#372a22",
      border: "#554338",
      text: "#f7eee3",
      muted: "#c6b19d",
      accent: "#e6bd8d",
      onAccent: "#382515",
      secondary: "#bbcaac",
    },
  },
];

export function getAppearanceTheme(id: unknown): AppearanceTheme {
  return (
    APPEARANCE_THEMES.find((theme) => theme.id === id) || APPEARANCE_THEMES[0]
  );
}

export function themePreviewStyle(palette: ThemePalette): CSSProperties {
  return Object.fromEntries(
    Object.entries(palette).map(([key, value]) => [`--edition-${key}`, value]),
  ) as CSSProperties;
}
