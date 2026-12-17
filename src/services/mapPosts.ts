import { collection, documentId, onSnapshot, query, where, type Unsubscribe } from "firebase/firestore";
import { db } from "@/firebase/firebase";
import { getAccessiblePosts, listenToAccessiblePosts } from "@/services/accessiblePosts";
import type { FeedPost } from "@/components/feed/Feed";
import { haversineKm, normalizeLocation, type GeoPointLike } from "./location";
import { isMapReport, latitudeRanges, pointInBounds } from "./mapReports";

export interface MapBounds { north: number; south: number; east: number; west: number; }
const MAX_REPORTS = 400;
function inArea(posts: FeedPost[], bounds: MapBounds, center?: GeoPointLike) {
  return [...new Map(posts.map(post => [post.id, post])).values()]
    .filter(post => { const point = normalizeLocation(post.locationSnapshot); return isMapReport(post) && point && pointInBounds(point, bounds); })
    .map(post => ({ ...post, distanceKm: center ? haversineKm(center, normalizeLocation(post.locationSnapshot)!) : undefined }))
    .sort((a, b) => (a.distanceKm || 0) - (b.distanceKm || 0)).slice(0, MAX_REPORTS);
}
export async function loadPostsInBounds(bounds: MapBounds, center?: GeoPointLike) {
  const results = await Promise.all(latitudeRanges(bounds).map(geoRange => getAccessiblePosts({ maximum: MAX_REPORTS, geoRange })));
  return inArea(results.flat(), bounds, center);
}
export function listenPostsInBounds(bounds: MapBounds, center: GeoPointLike | undefined, next: (posts: FeedPost[]) => void, error: (issue: Error) => void) {
  const ranges = latitudeRanges(bounds);
  const segments = ranges.map(() => [] as FeedPost[]);
  const stops = ranges.map((geoRange, index) => listenToAccessiblePosts({ maximum: MAX_REPORTS, geoRange }, posts => {
    segments[index] = posts;
    next(inArea(segments.flat(), bounds, center));
  }, error));
  return () => stops.forEach(stop => stop());
}
/** Only join statuses for post ids the viewer is already allowed to read. */
export function listenMapReportStatuses(posts: Pick<FeedPost, "id" | "issueCommunityId">[], next: (statuses: Record<string, string>) => void, error: (issue: Error) => void) {
  const byCommunity = new Map(posts.map(post => [post.issueCommunityId || `issue_${post.id}`, post.id]));
  const ids = [...byCommunity.keys()];
  const statuses: Record<string, string> = {};
  const stops: Unsubscribe[] = [];
  for (let start = 0; start < ids.length; start += 30) {
    stops.push(onSnapshot(query(collection(db, "issueCommunities"), where(documentId(), "in", ids.slice(start, start + 30))), snapshot => {
      for (const id of ids.slice(start, start + 30)) delete statuses[byCommunity.get(id)!];
      snapshot.docs.forEach(row => { statuses[byCommunity.get(row.id)!] = String(row.data().status || "REPORTED"); });
      next({ ...statuses });
    }, error));
  }
  if (!ids.length) next({});
  return () => stops.forEach(stop => stop());
}
