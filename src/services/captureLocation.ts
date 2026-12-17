import { createLocationSnapshot, detectBrowserLocation, type LocationSnapshot } from "./location";

/** Take a fresh device fix for this capture, never the saved browsing location. */
export async function capturePhotoLocation(): Promise<LocationSnapshot | null> {
  const capturedAt = Date.now();
  try {
    const point = await detectBrowserLocation({ maximumAge: 0 });
    return createLocationSnapshot({ ...point, source: "camera", capturedAt });
  } catch {
    // The photo remains usable when permission is declined or GPS is unavailable.
    return null;
  }
}
