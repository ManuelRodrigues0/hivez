import { afterEach, describe, expect, it, vi } from "vitest";
import { capturePhotoLocation } from "../src/services/captureLocation";
import { createLocationSnapshot, normalizeLocation } from "../src/services/location";
import { filterMapReports, latitudeRanges, pointInBounds, reportStatus, type ReportFilters } from "../src/services/mapReports";
import type { FeedPost } from "../src/components/feed/Feed";
import { serverTimestamp, Timestamp } from "firebase/firestore";
import { cleanUndefined } from "../src/services/firestoreData";

const now = Date.now();
const timestamp = (millis: number) => ({ toDate: () => new Date(millis) });
function post(id: string, overrides: Partial<FeedPost> = {}) {
  return { id, uid: "me", postType: "photo_report", caption: "Overflowing bin on Garden Road", category: "waste", createdAt: timestamp(now - 3600000), locationSnapshot: { latitude: 19.076, longitude: 72.8777 }, ...overrides } as FeedPost;
}
const defaults: ReportFilters = { category: "all", status: "all", search: "", days: 0, mine: false, uid: "me", sort: "newest" };

describe("map data and real location filters", () => {
  const reports = [post("waste"), post("road", { category: "roads", uid: "neighbour", caption: "Broken pavement", createdAt: timestamp(now - 10 * 86400000) }), post("water", { category: "water-leakage", caption: "Water leak", locationSnapshot: { latitude: 19.08, longitude: 72.88 } }), post("unpinned", { locationSnapshot: null })];
  it("only plots valid coordinates and never invents a location for a text-only place", () => {
    expect(filterMapReports(reports, {}, defaults).map(row => row.id)).not.toContain("unpinned");
    expect(normalizeLocation({ latitude: 100, longitude: 73 })).toBeNull();
    expect(normalizeLocation({ latitude: 0, longitude: 0 })).not.toBeNull();
  });
  it("combines category, date, ownership, and keyword filters", () => {
    expect(filterMapReports(reports, {}, { ...defaults, category: "waste", search: "garden", mine: true, days: 7 }, now).map(row => row.id)).toEqual(["waste"]);
    expect(filterMapReports(reports, {}, { ...defaults, days: 7 }, now).map(row => row.id)).not.toContain("road");
  });
  it("uses live community status instead of a stale post status", () => {
    const statuses = { waste: "RESOLVED", water: "IN_PROGRESS" };
    expect(filterMapReports(reports, statuses, { ...defaults, status: "resolved" }).map(row => row.id)).toEqual(["waste"]);
    expect(filterMapReports(reports, statuses, { ...defaults, status: "open" }).map(row => row.id)).toEqual(expect.arrayContaining(["road", "water"]));
    expect(filterMapReports(reports, statuses, { ...defaults, status: "in-progress" }).map(row => row.id)).toEqual(["water"]);
    expect(reportStatus("AWAITING_VERIFICATION")).toBe("in-progress");
  });
  it("sorts by actual distance to the chosen origin", () => {
    expect(filterMapReports(reports, {}, { ...defaults, sort: "nearest", origin: { latitude: 19.08, longitude: 72.88 } })[0].id).toBe("water");
  });
  it("includes the viewport edges and handles the international date line", () => {
    const bounds = { north: 20, south: 10, east: -170, west: 170 };
    expect(pointInBounds({ latitude: 15, longitude: 179 }, bounds)).toBe(true);
    expect(pointInBounds({ latitude: 15, longitude: -179 }, bounds)).toBe(true);
    expect(pointInBounds({ latitude: 15, longitude: 0 }, bounds)).toBe(false);
    expect(pointInBounds({ latitude: 10, longitude: 170 }, bounds)).toBe(true);
  });
  it("splits the existing latitude index at digit boundaries instead of querying an inverted range", () => {
    const ranges = latitudeRanges({ north: 10.02, south: 9.98, east: 74, west: 72 });
    expect(ranges.length).toBe(2);
    expect(ranges.every(([low, high]) => low < high)).toBe(true);
    for (const latitude of [9.98, 10, 10.02]) {
      const hash = createLocationSnapshot({ latitude, longitude: 73 }).geohash!;
      expect(ranges.some(([low, high]) => hash >= low && hash <= high)).toBe(true);
    }
  });
});
describe("camera GPS provenance", () => {
  afterEach(() => vi.restoreAllMocks());
  it("requests a fresh fix and preserves source, accuracy and capture time through serialization", async () => {
    const getCurrentPosition = vi.fn(success => success({ coords: { latitude: 19.08123, longitude: 72.88123, accuracy: 8 }, timestamp: now }));
    vi.spyOn(navigator, "geolocation", "get").mockReturnValue({ getCurrentPosition } as unknown as Geolocation);
    const location = await capturePhotoLocation();
    expect(getCurrentPosition.mock.calls[0][2]).toMatchObject({ enableHighAccuracy: true, maximumAge: 0 });
    expect(location).toMatchObject({ latitude: 19.08123, longitude: 72.88123, accuracy: 8, source: "camera", capturedAt: expect.any(Number), geohash: expect.any(String) });
    expect(normalizeLocation(JSON.parse(JSON.stringify(location)))).toMatchObject({ source: "camera", capturedAt: location!.capturedAt, latitude: 19.08123 });
  });
  it("returns no pin when location is denied instead of substituting the browsing location", async () => {
    vi.spyOn(navigator, "geolocation", "get").mockReturnValue({ getCurrentPosition: (_success: unknown, error: (value: unknown) => void) => error({ code: 1, PERMISSION_DENIED: 1, message: "Denied" }) } as unknown as Geolocation);
    expect(await capturePhotoLocation()).toBeNull();
  });
});
describe("report persistence", () => {
  it("preserves native Firestore server timestamps and dates while cleaning optional GPS fields", () => {
    const sentinel = serverTimestamp(), timestamp = Timestamp.now(), date = new Date();
    const result = cleanUndefined({ createdAt: sentinel, reportedAt: sentinel, timestamp, date, locationSnapshot: { latitude: 19.076, longitude: 72.8777, address: undefined } });
    expect(result.createdAt).toBe(sentinel);
    expect(result.reportedAt).toBe(sentinel);
    expect(result.timestamp).toBe(timestamp);
    expect(result.date).toBe(date);
    expect(Object.keys(result.locationSnapshot)).toEqual(["latitude", "longitude"]);
  });
});
