import { useEffect, useRef, type CSSProperties } from "react";
import { useTheme } from "@/context/ThemeContext";
import {
  getAppearanceTheme,
  themePreviewStyle,
  type ThemeId,
  type ColorMode,
} from "@/theme/themes";
import ThemeScene from "@/components/appearance/ThemeScene";
import { useMotionPreference } from "@/components/appearance/useMotionPreference";
import HivezConnectionLoader from "@/components/appearance/HivezConnectionLoader";
import "@/components/appearance/theme-motion.css";

type HivezLoaderProps = {
  progress?: number;
  size?: "sm" | "md" | "lg";
  fullScreen?: boolean;
  label?: string;
  themeOverride?: ThemeId;
  modeOverride?: ColorMode;
};

function clampProgress(progress: number) {
  if (Number.isNaN(progress)) return 0;
  return Math.min(100, Math.max(0, progress));
}

export default function HivezLoader({
  progress = 66,
  size = "md",
  fullScreen = false,
  label = "Loading",
  themeOverride,
  modeOverride,
}: HivezLoaderProps) {
  const {
    appearanceTheme,
    resolvedTheme,
    reducedMotion,
    highContrast,
    themeDetails,
    themeEffects,
  } = useTheme();
  const systemReduced = useMotionPreference();
  const edition = getAppearanceTheme(themeOverride || appearanceTheme);
  const mode = modeOverride || resolvedTheme;
  const showThemed = themeDetails && themeEffects.loaders;
  const allowMotion =
    showThemed && !reducedMotion && !highContrast && !systemReduced;
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let inView = true;
    const update = () => {
      const playing = allowMotion && inView && !document.hidden;
      if (root.current)
        root.current.dataset.motion = playing ? "play" : "still";
    };
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((entries) => {
            inView = entries[0]?.isIntersecting ?? true;
            update();
          });
    if (root.current) observer?.observe(root.current);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [allowMotion, edition.id]);
  const palette = themePreviewStyle(edition[mode]);
  const loader = (
    <div
      ref={root}
      className={`hivez-loader hivez-loader-${size} theme-load-status`}
      data-size={size}
      data-loader-theme={edition.id}
      data-loader-style={showThemed ? "themed" : "simple"}
      data-motion={allowMotion ? "play" : "still"}
      style={
        {
          ...palette,
          "--hivez-loader-progress": `${clampProgress(progress)}%`,
        } as CSSProperties
      }
      role="status"
      aria-label={label}
    >
      <div className="theme-load-mark" aria-hidden="true">
        {!showThemed ? (
          <span className="theme-simple-loader">
            <i />
            <i />
            <i />
          </span>
        ) : edition.id === "hivez" ? (
          <HivezConnectionLoader />
        ) : (
          <ThemeScene theme={edition.id} mode="loader" />
        )}
      </div>
      <span className="theme-load-label">{label}</span>
    </div>
  );

  if (!fullScreen) return loader;

  return (
    <div className="hivez-loader-screen theme-load-screen" style={palette}>
      {loader}
    </div>
  );
}
