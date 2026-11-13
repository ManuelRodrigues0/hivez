import { useSyncExternalStore } from "react";

const queries = ["(prefers-reduced-motion: reduce)", "(forced-colors: active)"];
function subscribe(update: () => void) {
  const media = queries.map(query => window.matchMedia(query));
  media.forEach(query => query.addEventListener("change", update));
  return () => media.forEach(query => query.removeEventListener("change", update));
}
function getSnapshot() {
  return queries.some(query => window.matchMedia(query).matches);
}

/** Shared OS preference contract for playback and demo controls. */
export function useMotionPreference() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
