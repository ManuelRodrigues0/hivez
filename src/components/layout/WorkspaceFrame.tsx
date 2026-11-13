import type { ReactNode } from "react";
import { useTheme } from "@/context/ThemeContext";
import "@/styles/workspace.css";
import "@/styles/appearance.css";
import { getAppearanceTheme, themePreviewStyle } from "@/theme/themes";
import ThemeExperience from "@/components/appearance/ThemeExperience";

/** Scopes the signed-in visual system away from public and onboarding pages. */
export default function WorkspaceFrame({
  children,
  className = "",
  dark = false,
}: {
  children: ReactNode;
  className?: string;
  dark?: boolean;
}) {
  const { resolvedTheme, appearanceTheme } = useTheme();
  return (
    <div
      className={`hv-app app-shell hv-standalone ${className}`}
      data-app-theme={dark ? "dark" : resolvedTheme}
      style={themePreviewStyle(
        getAppearanceTheme(appearanceTheme)[dark ? "dark" : resolvedTheme],
      )}
    >
      {children}
      <ThemeExperience modeOverride={dark ? "dark" : undefined} />
    </div>
  );
}
