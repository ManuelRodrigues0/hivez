import { useTheme } from "@/context/ThemeContext";
import { getAppearanceTheme, themePreviewStyle } from "@/theme/themes";
import ThemeScene from "./ThemeScene";
import "./theme-motion.css";
import type { ReactNode } from "react";

export default function ThemeVignette({ fallback }: { fallback?: ReactNode }) {
  const {
    appearanceTheme,
    resolvedTheme,
    themeDetails,
    themeEffects,
    highContrast,
  } = useTheme();
  if (!themeDetails || !themeEffects.illustrations || highContrast)
    return <>{fallback}</>;
  return (
    <div
      className="theme-vignette"
      style={themePreviewStyle(
        getAppearanceTheme(appearanceTheme)[resolvedTheme],
      )}
      aria-hidden="true"
    >
      <ThemeScene theme={appearanceTheme} />
    </div>
  );
}
