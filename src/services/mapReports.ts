import type { FeedPost } from "@/components/feed/Feed";
import { haversineKm, normalizeLocation, type GeoPointLike } from "./location";
import type { MapBounds } from "./mapPosts";
import { timestampMillis } from "@/types/timestamp";

export const MAP_CATEGORIES = [
  { id: "all", label: "All reports", color: "#365c43", icon: "map" },
  { id: "waste", label: "Waste", color: "#b46a23", icon: "trash" },
  { id: "roads", label: "Roads", color: "#8d65bc", icon: "road" },
  { id: "water", label: "Water", color: "#2a83a1", icon: "water" },
  { id: "lighting", label: "Lights & power", color: "#a27a19", icon: "light" },
  { id: "animals", label: "Animals", color: "#bc6681", icon: "paw" },
  { id: "other", label: "Other", color: "#587b67", icon: "map" },
] as const;
export type MapCategory = typeof MAP_CATEGORIES[number]["id"];
export type ReportStatus = "open" | "in-progress" | "resolved";
export const STATUS_LABELS: Record<ReportStatus, string> = { open: "Reported", "in-progress": "In progress", resolved: "Resolved" };

export function isMapReport(post: FeedPost) {
  if (post.postType === "photo_report" || post.postType === "text_report") return true;
  return ["image", "video"].includes(post.mediaType) && ["waste", "roads", "water-leakage", "street-lights", "electric-hazards", "lost-pets", "illegal-parking", "fallen-trees", "blood-requests", "missing-persons"].includes(post.category || "");
}

export function reportCategory(post: FeedPost) {
  const category = post.category || post.issueCategory || "";
  const id: MapCategory = /waste|garbage|dump/.test(category) ? "waste"
    : /road|pothole|parking/.test(category) ? "roads"
    : /water|leak|flood/.test(category) ? "water"
    : /light|electric|power/.test(category) ? "lighting"
    : /pet|animal/.test(category) ? "animals" : "other";
  return MAP_CATEGORIES.find(item => item.id === id)!;
}
export function reportStatus(status?: string): ReportStatus {
  if (["RESOLVED", "VERIFIED", "ARCHIVED", "COMPLETED"].includes((status || "").toUpperCase())) return "resolved";
  if (["ACTION_STARTED", "IN_PROGRESS", "AWAITING_VERIFICATION", "ACTIVE"].includes((status || "").toUpperCase())) return "in-progress";
  return "open";
}
export function isUrgent(post: FeedPost) { return post.urgency === "urgent" || (typeof post.urgency === "number" && post.urgency >= 3); }
export function pointInBounds(point: GeoPointLike, bounds: MapBounds) {
  const longitude = ((point.longitude + 180) % 360 + 360) % 360 - 180;
  return point.latitude >= bounds.south && point.latitude <= bounds.north &&
    (bounds.west <= bounds.east ? longitude >= bounds.west && longitude <= bounds.east : longitude >= bounds.west || longitude <= bounds.east);
}
/** The existing location index uses unpadded latitude buckets. Split digit boundaries. */
export function latitudeRanges(bounds: MapBounds): [string, string][] {
  const low = Math.max(0, Math.floor((bounds.south + 90) * 100) - 1);
  const high = Math.min(18000, Math.ceil((bounds.north + 90) * 100) + 1);
  return [[0, 9], [10, 99], [100, 999], [1000, 9999], [10000, 18000]]
    .filter(([a, b]) => a <= high && b >= low)
    .map(([a, b]) => [`${Math.max(a, low)}_`, `${Math.min(b, high)}_\uf8ff`]);
}
export interface ReportFilters {
  category: MapCategory;
  status: "all" | "open" | "in-progress" | "resolved";
  search: string;
  days: number;
  mine: boolean;
  uid?: string;
  sort: "nearest" | "newest";
  origin?: GeoPointLike | null;
}
export function filterMapReports(posts: FeedPost[], statuses: Record<string, string>, filters: ReportFilters, now = Date.now()) {
  const term = filters.search.trim().toLowerCase();
  return posts.filter(post => {
    if (!isMapReport(post) || !normalizeLocation(post.locationSnapshot)) return false;
    const status = reportStatus(statuses[post.id] || post.reportStatus);
    return (filters.category === "all" || reportCategory(post).id === filters.category) &&
      (filters.status === "all" || (filters.status === "open" ? status !== "resolved" : status === filters.status)) &&
      (!filters.mine || post.uid === filters.uid) &&
      (!filters.days || timestampMillis(post.createdAt) >= now - filters.days * 86400000) &&
      (!term || [post.caption, post.location, post.locationSnapshot?.area, post.locationSnapshot?.city, post.issueCategoryTitle, reportCategory(post).label, post.displayName].join(" ").toLowerCase().includes(term));
  }).sort((a, b) => {
    if (filters.sort === "nearest" && filters.origin) {
      const difference = haversineKm(filters.origin, normalizeLocation(a.locationSnapshot)!) - haversineKm(filters.origin, normalizeLocation(b.locationSnapshot)!);
      if (Math.abs(difference) > .001) return difference;
    }
    return timestampMillis(b.createdAt) - timestampMillis(a.createdAt);
  });
}
export function reportAge(post: FeedPost, now = Date.now()) {
  const time = timestampMillis(post.createdAt);
  if (!time) return "Date unavailable";
  const minutes = Math.max(0, Math.floor((now - time) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 10080) return `${Math.floor(minutes / 1440)}d ago`;
  return new Date(time).toLocaleDateString([], { month: "short", day: "numeric" });
}
