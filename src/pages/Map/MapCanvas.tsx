import { useEffect, useRef, useState } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeedPost } from "@/components/feed/Feed";
import { normalizeLocation, type GeoPointLike, type LocationSnapshot } from "@/services/location";
import { isUrgent, reportCategory, reportStatus } from "@/services/mapReports";
import type { MapBounds } from "@/services/mapPosts";

export interface MapView { bounds: MapBounds; center: GeoPointLike; zoom: number; }
type Props = {
  initialCenter: GeoPointLike;
  initialZoom: number;
  reports: FeedPost[];
  statuses: Record<string, string>;
  selectedId: string | null;
  location: LocationSnapshot | null;
  onSelect: (post: FeedPost) => void;
  onView: (view: MapView) => void;
  onReady: (map: L.Map | null) => void;
  onTileError: (failed: boolean) => void;
};
const ICON_PATHS: Record<string, string> = {
  trash: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V3h6v4"/>',
  road: '<path d="m7 3-4 18M17 3l4 18M12 3v3m0 4v4m0 4v3"/>',
  water: '<path d="M12 3C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-12Z"/>',
  light: '<path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0l-1 3H9Z"/>',
  paw: '<ellipse cx="12" cy="16" rx="6" ry="5"/><ellipse cx="5" cy="8" rx="2" ry="3"/><ellipse cx="11" cy="5" rx="2" ry="3"/><ellipse cx="18" cy="7" rx="2" ry="3"/>',
  map: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
};
function markerIcon(post: FeedPost, selected: boolean, status: string) {
  const category = reportCategory(post);
  const element = document.createElement("span");
  element.className = `hm-pin ${selected ? "is-selected" : ""} ${reportStatus(status) === "resolved" ? "is-resolved" : ""} ${isUrgent(post) ? "is-urgent" : ""}`;
  element.style.setProperty("--pin-color", category.color);
  // Only our static icon paths go into HTML. Report text is never interpreted as HTML.
  element.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${reportStatus(status) === "resolved" ? '<path d="m5 12 4 4L19 6"/>' : ICON_PATHS[category.icon]}</svg>`;
  return L.divIcon({ html: element, className: "hm-pin-host", iconSize: [40, 46], iconAnchor: [20, 43] });
}

export default function MapCanvas(props: Props) {
  const nodeRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const youRef = useRef<L.LayerGroup | null>(null);
  const callbacks = useRef(props);
  const [revision, setRevision] = useState(0);
  useEffect(() => { callbacks.current = props; });
  useEffect(() => {
    if (!nodeRef.current) return;
    const initial = callbacks.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const map = L.map(nodeRef.current, { zoomControl: false, minZoom: 5, maxZoom: 19, zoomAnimation: !reduced, fadeAnimation: !reduced, worldCopyJump: true })
      .setView([initial.initialCenter.latitude, initial.initialCenter.longitude], initial.initialZoom);
    mapRef.current = map;
    const tileUrl = import.meta.env.VITE_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
    const tiles = L.tileLayer(tileUrl, { maxZoom: 19, keepBuffer: 1, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors' }).addTo(map);
    let successfulTiles = 0;
    tiles.on("tileload", () => { successfulTiles++; callbacks.current.onTileError(false); });
    tiles.on("tileerror", () => { if (!successfulTiles) callbacks.current.onTileError(true); });
    map.attributionControl.setPrefix(false);
    L.control.scale({ imperial: false, position: "bottomleft", maxWidth: 100 }).addTo(map);
    markersRef.current = L.layerGroup().addTo(map);
    youRef.current = L.layerGroup().addTo(map);
    const reportView = () => {
      setRevision(value => value + 1);
      const bounds = map.getBounds(), center = map.getCenter();
      const normalizeLon = (lon: number) => ((lon + 180) % 360 + 360) % 360 - 180;
      callbacks.current.onView({ center: { latitude: center.lat, longitude: normalizeLon(center.lng) }, zoom: map.getZoom(), bounds: {
        north: Math.min(90, bounds.getNorth()), south: Math.max(-90, bounds.getSouth()),
        west: bounds.getEast() - bounds.getWest() >= 360 ? -180 : normalizeLon(bounds.getWest()),
        east: bounds.getEast() - bounds.getWest() >= 360 ? 180 : normalizeLon(bounds.getEast()),
      } });
    };
    map.on("moveend", reportView);
    const resize = new ResizeObserver(() => { map.invalidateSize({ pan: false }); reportView(); });
    resize.observe(nodeRef.current);
    initial.onReady(map);
    reportView();
    return () => { resize.disconnect(); initial.onReady(null); map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current, layer = markersRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    // Screen-space clusters keep dense streets readable, then open on zoom/tap.
    const groups: { point: L.Point; posts: FeedPost[] }[] = [];
    const distance = map.getZoom() >= 18 ? 18 : 48;
    for (const post of props.reports) {
      const location = normalizeLocation(post.locationSnapshot);
      if (!location) continue;
      const point = map.latLngToContainerPoint([location.latitude, location.longitude]);
      const group = groups.find(item => item.point.distanceTo(point) < distance);
      if (group && !group.posts.some(item => item.id === props.selectedId) && post.id !== props.selectedId) group.posts.push(post);
      else groups.push({ point, posts: [post] });
    }
    for (const group of groups) {
      const first = group.posts[0], location = normalizeLocation(first.locationSnapshot)!;
      if (group.posts.length === 1) {
        const marker = L.marker([location.latitude, location.longitude], {
          icon: markerIcon(first, first.id === props.selectedId, props.statuses[first.id] || first.reportStatus || "REPORTED"),
          title: `${reportCategory(first).label}: ${first.caption || "Local report"}`,
          alt: `${reportCategory(first).label} report: ${first.caption || "Local report"}`, keyboard: true, riseOnHover: true,
          zIndexOffset: first.id === props.selectedId ? 1000 : 0,
        }).addTo(layer);
        marker.on("click", () => callbacks.current.onSelect(first));
      } else {
        const button = document.createElement("span");
        button.className = "hm-cluster";
        button.textContent = String(group.posts.length);
        L.marker([location.latitude, location.longitude], { title: `${group.posts.length} reports. Zoom in to explore.`, alt: `${group.posts.length} reports`,
          icon: L.divIcon({ html: button, className: "hm-pin-host", iconSize: [46, 46], iconAnchor: [23, 23] }), keyboard: true,
        }).on("click", () => {
          if (map.getZoom() >= 18) callbacks.current.onSelect(first);
          else map.fitBounds(L.latLngBounds(group.posts.map(post => { const point = normalizeLocation(post.locationSnapshot)!; return [point.latitude, point.longitude] as [number, number]; })), { padding: [70, 70], maxZoom: Math.min(19, map.getZoom() + 3) });
        }).addTo(layer);
      }
    }
  }, [props.reports, props.selectedId, props.statuses, revision]);

  useEffect(() => {
    const layer = youRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!props.location) return;
    const point: L.LatLngExpression = [props.location.latitude, props.location.longitude];
    if (props.location.accuracy && props.location.source !== "manual") L.circle(point, { radius: Math.min(props.location.accuracy, 3000), weight: 1, color: "#488bdb", fillOpacity: .08, interactive: false }).addTo(layer);
    L.circleMarker(point, { radius: 7, weight: 3, color: "#fff", fillColor: "#488bdb", fillOpacity: 1 }).addTo(layer)
      .bindTooltip(props.location.source === "manual" ? "Your saved area" : "Your location");
  }, [props.location]);
  return <div ref={nodeRef} className="hm-map-canvas" role="region" aria-label="Interactive neighbourhood incident map. Use arrow keys to pan and plus or minus to zoom." />;
}
