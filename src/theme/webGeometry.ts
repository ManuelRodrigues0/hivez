function point(cx: number, cy: number, radius: number, angle: number) {
  const radians = (angle * Math.PI) / 180;
  return `${(cx + Math.cos(radians) * radius).toFixed(2)} ${(cy + Math.sin(radians) * radius).toFixed(2)}`;
}

/** A scalloped web ring: eight anchored arcs curve inward between spokes. */
export function webRing(cx: number, cy: number, radius: number) {
  let path = `M${point(cx, cy, radius, -90)}`;
  for (let i = 0; i < 8; i++) {
    path += `Q${point(cx, cy, radius * 0.75, -67.5 + i * 45)} ${point(cx, cy, radius, -45 + i * 45)}`;
  }
  return `${path}Z`;
}

export const WEB_RINGS = [15, 29, 44, 60].map((radius) =>
  webRing(120, 82, radius),
);
export const WEB_SPOKES = Array.from(
  { length: 8 },
  (_, i) => `M120 82L${point(120, 82, 69, -90 + i * 45)}`,
);
