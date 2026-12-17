import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { flushSync } from "react-dom";
import type { ReactNode } from "react";
import { getAppearanceTheme, type ThemeId } from "@/theme/themes";
import {
  DEFAULT_THEME_EFFECTS,
  readThemeEffects,
  type ThemeEffect,
  type ThemeEffects,
} from "@/theme/effects";
import { MOTION } from "@/theme/motion";

type Theme = "dark" | "light" | "system";
export type PublicTheme = "light" | "forest" | "midnight";
type FontSize = "small" | "default" | "large";

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: "dark" | "light";
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  appearanceTheme: ThemeId;
  setAppearanceTheme: (theme: ThemeId) => void;
  themeDetails: boolean;
  setThemeDetails: (enabled: boolean) => void;
  themeEffects: ThemeEffects;
  setThemeEffect: (effect: ThemeEffect, enabled: boolean) => void;
  publicTheme: PublicTheme;
  cyclePublicTheme: () => void;
  fontSize: FontSize;
  setFontSize: (size: FontSize) => void;
  reducedMotion: boolean;
  setReducedMotion: (reduced: boolean) => void;
  highContrast: boolean;
  setHighContrast: (high: boolean) => void;
  reloadDevicePreferences: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "dark",
  resolvedTheme: "dark",
  toggleTheme: () => {},
  setTheme: () => {},
  appearanceTheme: "hivez",
  setAppearanceTheme: () => {},
  themeDetails: true,
  setThemeDetails: () => {},
  themeEffects: DEFAULT_THEME_EFFECTS,
  setThemeEffect: () => {},
  publicTheme: "forest",
  cyclePublicTheme: () => {},
  fontSize: "default",
  setFontSize: () => {},
  reducedMotion: false,
  setReducedMotion: () => {},
  highContrast: false,
  setHighContrast: () => {},
  reloadDevicePreferences: () => {},
});

const TRANSITION_DURATION = MOTION.duration.theme * 1000;
const EASING = `cubic-bezier(${MOTION.easing.enter.join(", ")})`;

function getSystemTheme(): "dark" | "light" {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

/** Lower-left origin (matches the reference video), responsive to any viewport. */
function getOrigin() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const x = w * 0.12;
  const y = h * 0.86;
  // Radius large enough to always cover the farthest viewport corner.
  const radius = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
  return { x, y, radius };
}

function applyThemeClass(theme: Theme) {
  const root = document.documentElement;
  root.classList.remove("dark", "light");
  root.classList.add(theme);
}

/** Fallback for browsers without the View Transitions API: circular color wipe. */
function ensureThemeTransitionElement() {
  let overlay = document.getElementById("hivez-theme-transition-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "hivez-theme-transition-overlay";
    document.body.appendChild(overlay);
  }
  return overlay;
}

function runFallbackWipe(theme: Theme, background?: string) {
  const { x, y, radius } = getOrigin();
  const overlay = ensureThemeTransitionElement();
  overlay.style.setProperty("--theme-x", `${x}px`);
  overlay.style.setProperty("--theme-y", `${y}px`);
  overlay.style.setProperty("--theme-r", `${radius}px`);
  overlay.style.background =
    background || (theme === "dark" ? "#050505" : "#f6f4ee");
  overlay.classList.remove("is-active");
  void overlay.offsetWidth;
  overlay.classList.add("is-active");
  window.setTimeout(
    () => overlay.classList.remove("is-active"),
    TRANSITION_DURATION + 60,
  );
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);
  const [appearanceTheme, setAppearanceThemeState] = useState<ThemeId>(
    () => getAppearanceTheme(localStorage.getItem("hivez-appearance-theme")).id,
  );
  const [themeDetails, setThemeDetails] = useState(
    () => localStorage.getItem("hivez-theme-details") !== "false",
  );
  const [themeEffects, setThemeEffects] = useState(() =>
    readThemeEffects(localStorage.getItem("hivez-theme-effects")),
  );
  const setThemeEffect = useCallback(
    (effect: ThemeEffect, enabled: boolean) => {
      setThemeEffects((previous) => ({ ...previous, [effect]: enabled }));
    },
    [],
  );
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = localStorage.getItem("hivez-theme");
    return saved === "light" || saved === "dark" || saved === "system"
      ? saved
      : "dark";
  });
  // Public/onboarding palettes are independent of the authenticated app's
  // existing light/dark/system setting. Legacy visitors keep their prior look.
  const [publicTheme, setPublicTheme] = useState<PublicTheme>(() => {
    const saved = localStorage.getItem("hivez-public-theme");
    if (saved === "light" || saved === "forest" || saved === "midnight")
      return saved;
    const legacy = localStorage.getItem("hivez-theme");
    return legacy === "light" ||
      (legacy === "system" && getSystemTheme() === "light")
      ? "light"
      : "forest";
  });
  const cyclePublicTheme = useCallback(() => {
    setPublicTheme((current) =>
      current === "light"
        ? "forest"
        : current === "forest"
          ? "midnight"
          : "light",
    );
  }, []);
  useEffect(() => {
    localStorage.setItem("hivez-public-theme", publicTheme);
  }, [publicTheme]);
  const [fontSize, setFontSizeState] = useState<FontSize>(() => {
    const saved = localStorage.getItem("hivez-font-size");
    return saved === "small" || saved === "large" ? saved : "default";
  });
  const [reducedMotion, setReducedMotionState] = useState<boolean>(() => {
    const saved = localStorage.getItem("hivez-reduced-motion");
    if (saved === "true") return true;
    if (saved === "false") return false;
    // Default to system preference
    return (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  });
  const [highContrast, setHighContrastState] = useState<boolean>(() => {
    return localStorage.getItem("hivez-high-contrast") === "true";
  });
  const animating = useRef(false);

  // Compute resolved theme (system → actual)
  const resolvedTheme: "dark" | "light" =
    theme === "system" ? systemTheme : theme;

  useLayoutEffect(() => {
    const root = document.documentElement;
    const edition = getAppearanceTheme(appearanceTheme);
    const palette = edition[resolvedTheme];
    root.dataset.hivezTheme = edition.id;
    root.dataset.themeMotif = edition.motif;
    root.dataset.themeDetails = String(themeDetails);
    root.dataset.themeAccents = String(themeDetails && themeEffects.accents);
    for (const [key, value] of Object.entries(palette)) {
      root.style.setProperty(`--edition-${key}`, value);
    }
    localStorage.setItem("hivez-appearance-theme", edition.id);
    localStorage.setItem("hivez-theme", theme);
    localStorage.setItem("hivez-theme-details", String(themeDetails));
    localStorage.setItem("hivez-theme-effects", JSON.stringify(themeEffects));
    applyThemeClass(resolvedTheme);
  }, [appearanceTheme, resolvedTheme, theme, themeDetails, themeEffects]);

  const setAppearanceTheme = useCallback((id: ThemeId) => {
    const edition = getAppearanceTheme(id);
    setAppearanceThemeState(edition.id);
    setThemeState(edition.preferredMode);
  }, []);

  // Apply font size
  useEffect(() => {
    localStorage.setItem("hivez-font-size", fontSize);
    const root = document.documentElement;
    const sizes: Record<FontSize, string> = {
      small: "14px",
      default: "16px",
      large: "18px",
    };
    root.style.fontSize = sizes[fontSize];
  }, [fontSize]);

  // Apply reduced motion
  useEffect(() => {
    localStorage.setItem("hivez-reduced-motion", String(reducedMotion));
    document.documentElement.classList.toggle("reduce-motion", reducedMotion);
  }, [reducedMotion]);

  // Apply high contrast
  useEffect(() => {
    localStorage.setItem("hivez-high-contrast", String(highContrast));
    document.documentElement.classList.toggle("high-contrast", highContrast);
  }, [highContrast]);

  // Listen for system theme changes when in system mode
  useEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => setSystemTheme(getSystemTheme());
    handler();
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [theme]);

  const setTheme = useCallback((newTheme: Theme) => {
    setThemeState(newTheme);
  }, []);

  const setFontSize = useCallback((size: FontSize) => {
    setFontSizeState(size);
  }, []);

  const setReducedMotion = useCallback((reduced: boolean) => {
    setReducedMotionState(reduced);
  }, []);

  const setHighContrast = useCallback((high: boolean) => {
    setHighContrastState(high);
  }, []);
  const reloadDevicePreferences = useCallback(() => {
    const savedTheme = localStorage.getItem("hivez-theme");
    if (
      savedTheme === "dark" ||
      savedTheme === "light" ||
      savedTheme === "system"
    )
      setThemeState(savedTheme);
    setAppearanceThemeState(
      getAppearanceTheme(localStorage.getItem("hivez-appearance-theme")).id,
    );
    setThemeDetails(localStorage.getItem("hivez-theme-details") !== "false");
    setThemeEffects(
      readThemeEffects(localStorage.getItem("hivez-theme-effects")),
    );
    const publicPalette = localStorage.getItem("hivez-public-theme");
    if (
      publicPalette === "light" ||
      publicPalette === "forest" ||
      publicPalette === "midnight"
    )
      setPublicTheme(publicPalette);
    const size = localStorage.getItem("hivez-font-size");
    setFontSizeState(size === "small" || size === "large" ? size : "default");
    setReducedMotionState(
      localStorage.getItem("hivez-reduced-motion") === "true",
    );
    setHighContrastState(
      localStorage.getItem("hivez-high-contrast") === "true",
    );
  }, []);

  const toggleTheme = () => {
    if (animating.current) return;
    // Toggle cycles: dark → light → (system if was system, otherwise dark)
    const next: "dark" | "light" = resolvedTheme === "dark" ? "light" : "dark";

    const userReduced =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      reducedMotion ||
      !themeDetails ||
      !themeEffects.transitions ||
      highContrast;
    const startViewTransition = (
      document as Document & {
        startViewTransition?: (cb: () => void) => {
          ready: Promise<void>;
          finished: Promise<void>;
        };
      }
    ).startViewTransition?.bind(document);

    if (userReduced || !startViewTransition) {
      if (!userReduced)
        runFallbackWipe(next, getAppearanceTheme(appearanceTheme)[next].bg);
      setThemeState(next);
      return;
    }

    animating.current = true;
    const { x, y, radius } = getOrigin();
    const root = document.documentElement;
    root.classList.add("theme-switching");

    const transition = startViewTransition(() => {
      flushSync(() => {
        applyThemeClass(next);
        setThemeState(next);
      });
    });

    transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${radius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: TRANSITION_DURATION,
            easing: EASING,
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {});

    const finishTransition = () => {
      root.classList.remove("theme-switching");
      animating.current = false;
    };
    // Interrupted transitions still release the switch; consume rejection too.
    void transition.finished.then(finishTransition, finishTransition);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        toggleTheme,
        setTheme,
        appearanceTheme,
        setAppearanceTheme,
        themeDetails,
        setThemeDetails,
        themeEffects,
        setThemeEffect,
        publicTheme,
        cyclePublicTheme,
        fontSize,
        setFontSize,
        reducedMotion,
        setReducedMotion,
        highContrast,
        setHighContrast,
        reloadDevicePreferences,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

// The provider and its hook intentionally share this context module.
// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  return useContext(ThemeContext);
}
