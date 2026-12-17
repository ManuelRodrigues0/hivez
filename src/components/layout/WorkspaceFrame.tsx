import type { ReactNode } from "react";
import { useTheme } from "@/context/ThemeContext";
import "@/styles/workspace.css";
import "@/styles/appearance.css";
import { getAppearanceTheme, themePreviewStyle } from "@/theme/themes";
import ThemeExperience from "@/components/appearance/ThemeExperience";
import ContextualHelp from "@/components/common/ContextualHelp";
import { helpTopicForPath } from "@/content/contextualHelp";
import { useLocation } from "react-router-dom";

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
  const location = useLocation();
  return (
    <div
      className={`hv-app app-shell hv-standalone ${className}`}
      data-app-theme={dark ? "dark" : resolvedTheme}
      style={themePreviewStyle(
        getAppearanceTheme(appearanceTheme)[dark ? "dark" : resolvedTheme],
      )}
    >
      {children}
      {(location.pathname.startsWith("/post/") || location.pathname === "/admin" || location.pathname.startsWith("/admin/")) && (
        <ContextualHelp topic={helpTopicForPath(location.pathname)} className="hv-standalone-help-trigger" />
      )}
      <ThemeExperience modeOverride={dark ? "dark" : undefined} />
    </div>
  );
}
