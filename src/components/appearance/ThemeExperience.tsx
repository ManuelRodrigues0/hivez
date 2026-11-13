import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useLocation } from "react-router-dom";
import { createPortal } from "react-dom";
import { useTheme } from "@/context/ThemeContext";
import {
  getAppearanceTheme,
  themePreviewStyle,
  type ThemeId,
  type ColorMode,
} from "@/theme/themes";
import ThemeDetailGlyph from "./ThemeDetailGlyph";
import BatmanTapSignature from "./BatmanTapSignature";
import { useMotionPreference } from "./useMotionPreference";
import { tapGeometry } from "./tapGeometry";
import "./theme-signatures.css";
import "./theme-motion.css";

interface ActionEffect {
  id: number;
  theme: ThemeId;
  mode: ColorMode;
  x: number;
  y: number;
  size: number;
  surface: HTMLElement | null;
}

function TapEffects({ theme, mode }: { theme: ThemeId; mode: ColorMode }) {
  const [effects, setEffects] = useState<ActionEffect[]>([]);
  const sequence = useRef(0);
  useEffect(() => {
    const frames = new Set<number>();
    let lastAction = 0;
    const onClick = (event: MouseEvent) => {
      if (
        document.hidden ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        return;
      const target =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>("button,a[href]")
          : null;
      if (
        !target ||
        !target.closest(".hv-app") ||
        target.matches(":disabled,[aria-disabled='true']")
      )
        return;
      const demo = target.dataset.themeDetailDemo;
      // Gallery preview/filter clicks should stay quiet; its explicit demo is playful.
      if (
        target.closest(".theme-studio") &&
        !demo &&
        !target.matches(".edition-apply")
      )
        return;
      const now = performance.now();
      if (now - lastAction < 150) return;
      lastAction = now;
      const rect = target.getBoundingClientRect();
      const x = event.detail === 0 ? rect.x + rect.width / 2 : event.clientX;
      const y = event.detail === 0 ? rect.y + rect.height / 2 : event.clientY;
      const effectTheme = demo ? getAppearanceTheme(demo).id : theme;
      const effectMode = demo
        ? target.dataset.demoMode === "dark"
          ? "dark"
          : "light"
        : mode;
      const next = {
        id: ++sequence.current,
        theme: effectTheme,
        mode: effectMode,
        ...tapGeometry(effectTheme, x, y),
      };
      // Wait for the action to open/close its dialog. Portaling into the active
      // native dialog keeps the signature above its top-layer backdrop.
      const frame = requestAnimationFrame(() => {
        frames.delete(frame);
        const dialogs = document.querySelectorAll<HTMLDialogElement>("dialog[open]");
        const surface = dialogs.length ? dialogs[dialogs.length - 1] : null;
        setEffects((previous) => [...previous.slice(-2), { ...next, surface }]);
      });
      frames.add(frame);
    };
    const onVisibility = () => {
      if (document.hidden) {
        frames.forEach(cancelAnimationFrame);
        frames.clear();
        setEffects([]);
      }
    };
    const resize = () => setEffects(previous => previous.map(effect => ({...effect, ...tapGeometry(effect.theme, effect.x, effect.y)})));
    document.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("resize", resize);
      frames.forEach(cancelAnimationFrame);
    };
  }, [theme, mode]);
  return (
    <>{effects.map((effect) => createPortal(
      <div className="theme-effects theme-tap-surface" aria-hidden="true">
        <div
          className="theme-action-effect"
          key={effect.id}
          data-effect-theme={effect.theme}
          style={
            {
              ...themePreviewStyle(
                getAppearanceTheme(effect.theme)[effect.mode],
              ),
              left: effect.x,
              top: effect.y,
              width: effect.size,
              height: effect.size,
            } as CSSProperties
          }
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget)
              setEffects((previous) =>
                previous.filter((item) => item.id !== effect.id),
              );
          }}
        >
          {effect.theme === "batman" ? (
            <BatmanTapSignature />
          ) : (
            <ThemeDetailGlyph theme={effect.theme} />
          )}
        </div>
      </div>, effect.surface?.isConnected ? effect.surface : document.body, effect.id
    ))}</>
  );
}

/** Lives above route layouts so navigation cannot cut a response in half. */
export function ThemeTapEffects() {
  const { appearanceTheme, resolvedTheme, themeDetails, themeEffects, reducedMotion, highContrast } = useTheme();
  const systemReduced = useMotionPreference();
  if (!themeDetails || !themeEffects.taps || reducedMotion || systemReduced || highContrast) return null;
  return <TapEffects theme={appearanceTheme} mode={resolvedTheme} />;
}

/** One short response per action/route. No cursor replacement or animation loop. */
export default function ThemeExperience({
  modeOverride,
}: {
  modeOverride?: ColorMode;
}) {
  const {
    appearanceTheme,
    resolvedTheme,
    themeDetails,
    themeEffects,
    reducedMotion,
    highContrast,
  } = useTheme();
  const { pathname } = useLocation();
  const systemReduced = useMotionPreference();
  if (
    !themeDetails ||
    reducedMotion ||
    systemReduced ||
    highContrast ||
    !themeEffects.arrivals
  )
    return null;
  const mode = modeOverride || resolvedTheme;
  const routeKey = `${appearanceTheme}:${mode}:${pathname}`;
  return (
    <div
      className="theme-effects"
      aria-hidden="true"
      data-active-signature={appearanceTheme}
    >
      {themeEffects.arrivals && (
        <div
          key={`arrival:${routeKey}`}
          className="theme-arrival"
          data-effect-theme={appearanceTheme}
          style={themePreviewStyle(getAppearanceTheme(appearanceTheme)[mode])}
        >
          <div className="theme-arrival-trace" />
          {appearanceTheme !== "hivez" && (
            <div className="theme-arrival-glyph">
              <ThemeDetailGlyph theme={appearanceTheme} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
