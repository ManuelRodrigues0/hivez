export const THEME_EFFECTS = [
  {
    key: "taps",
    title: "Tap signatures",
    description:
      "A small edition-specific response when you activate a button or link.",
  },
  {
    key: "arrivals",
    title: "Page arrivals",
    description: "A brief line along the top when you navigate to another page.",
  },
  {
    key: "loaders",
    title: "Themed loaders",
    description:
      "Your edition's loading animation. Off keeps a simple, still loading status.",
  },
  {
    key: "illustrations",
    title: "Empty-state artwork",
    description:
      "Small illustrations in empty feeds, saved posts, profiles and notifications.",
  },
  {
    key: "accents",
    title: "Interface accents",
    description:
      "Decorative navigation marks, button details, sidebar art and composer edges.",
  },
  {
    key: "transitions",
    title: "Colour transitions",
    description: "The circular reveal when switching between light and dark.",
  },
] as const;

export type ThemeEffect = (typeof THEME_EFFECTS)[number]["key"];
export type ThemeEffects = Record<ThemeEffect, boolean>;
export const DEFAULT_THEME_EFFECTS: ThemeEffects = {
  taps: true,
  arrivals: true,
  loaders: true,
  illustrations: true,
  accents: true,
  transitions: true,
};

/** Accept only known boolean preferences; old or damaged storage stays usable. */
export function readThemeEffects(raw: string | null): ThemeEffects {
  const result = { ...DEFAULT_THEME_EFFECTS };
  try {
    const saved: unknown = JSON.parse(raw || "null");
    if (saved && typeof saved === "object" && !Array.isArray(saved)) {
      for (const { key } of THEME_EFFECTS) {
        const value = (saved as Record<string, unknown>)[key];
        if (typeof value === "boolean") result[key] = value;
      }
    }
  } catch {
    /* Keep defaults when browser storage contains invalid JSON. */
  }
  return result;
}
