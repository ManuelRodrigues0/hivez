import type { ThemeId } from "@/theme/themes";

/** Keep the full animation frame within the visible viewport, including zoom. */
export function tapGeometry(theme: ThemeId, x: number, y: number) {
  const viewport = window.visualViewport;
  const width = viewport?.width || innerWidth;
  const height = viewport?.height || innerHeight;
  const left = viewport?.offsetLeft || 0;
  const top = viewport?.offsetTop || 0;
  const nominal = theme === "hivez" ? (width < 1024 ? 86 : 100) : (width < 1024 ? 116 : 144);
  const size = Math.max(1, Math.min(nominal, width - 12, height - 12));
  const margin = size / 2 + 6;
  return {
    size,
    x: Math.max(left + margin, Math.min(left + width - margin, x)),
    y: Math.max(top + margin, Math.min(top + height - margin, y)),
  };
}
