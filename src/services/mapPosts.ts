import { getAccessiblePosts, listenToAccessiblePosts } from "@/services/accessiblePosts";
import type { FeedPost } from "@/components/feed/Feed";
import { haversineKm, normalizeLocation, type GeoPointLike } from "@/services/location";

export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export async function loadPostsInBounds(bounds: MapBounds, center?: GeoPointLike) {
  const southHash = `${Math.round((bounds.south + 90) * 100)}_`;
  const northHash = `${Math.round((bounds.north + 90) * 100) + 1}_\uf8ff`;
  const posts = await getAccessiblePosts({maximum:180,geoRange:[southHash,northHash]});
  return posts
    .filter((post) => {
      const location = normalizeLocation(post.locationSnapshot);
      if (!location) return false;
      return location.latitude <= bounds.north && location.latitude >= bounds.south && location.longitude <= bounds.east && location.longitude >= bounds.west;
    })
    .map((post) => {
      const location = normalizeLocation(post.locationSnapshot);
      return { ...post, distanceKm: location && center ? haversineKm(center, location) : undefined };
    });
}

export function listenPostsInBounds(bounds:MapBounds,center:GeoPointLike|undefined,next:(posts:FeedPost[])=>void,error:(issue:Error)=>void) {
  const range:[string,string]=[`${Math.round((bounds.south+90)*100)}_`,`${Math.round((bounds.north+90)*100)+1}_\uf8ff`];
  return listenToAccessiblePosts({maximum:180,geoRange:range},posts=>next(posts.filter(post=>{
    const point=normalizeLocation(post.locationSnapshot);
    return point && point.latitude<=bounds.north && point.latitude>=bounds.south && point.longitude<=bounds.east && point.longitude>=bounds.west;
  }).map(post=>{const point=normalizeLocation(post.locationSnapshot);return {...post,distanceKm:point && center ? haversineKm(center,point):undefined};})),error);
}
