import { useEffect, useMemo, useRef, useState } from "react";
import type * as L from "leaflet";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Camera, Check, CheckCircle2, ChevronDown, Clock3, Crosshair, Droplets, Expand, Layers2, Lightbulb, List, LoaderCircle, MapPin, Navigation, PawPrint, Plus, Minus, RefreshCw, Search, Share2, ShieldCheck, SlidersHorizontal, TrafficCone, Trash2, X, type LucideIcon } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useUserLocation } from "@/context/LocationContext";
import type { FeedPost } from "@/components/feed/Feed";
import { listenMapReportStatuses, listenPostsInBounds } from "@/services/mapPosts";
import { formatDistance, haversineKm, isValidCoordinate, locationLabel, normalizeLocation, type GeoPointLike } from "@/services/location";
import { filterMapReports, isUrgent, MAP_CATEGORIES, reportAge, reportCategory, reportStatus, STATUS_LABELS, type MapCategory, type ReportStatus } from "@/services/mapReports";
import MapCanvas, { type MapView } from "./MapCanvas";
import { toast } from "sonner";
import { sensitiveContentPreference } from "@/services/privacy";
import "./Map.css";

const CATEGORY_ICONS: Record<string, LucideIcon> = { map: MapPin, trash: Trash2, road: TrafficCone, water: Droplets, light: Lightbulb, paw: PawPrint };

function startingPoint(params: URLSearchParams, location: GeoPointLike | null): GeoPointLike {
  const latitude = Number(params.get("lat")), longitude = Number(params.get("lng"));
  if (params.has("lat") && params.has("lng") && isValidCoordinate(latitude, longitude)) return { latitude, longitude };
  if (location) return location;
  try {
    const saved = JSON.parse(localStorage.getItem("hivez.last-map-center") || "null");
    if (saved && isValidCoordinate(saved.latitude, saved.longitude)) return saved;
    const area = normalizeLocation(JSON.parse(localStorage.getItem("hivez.manual-location") || "null"));
    if (area) return area;
  } catch { /* Ignore an expired or invalid map preference. */ }
  return { latitude: 19.076, longitude: 72.8777 };
}

export default function MapPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { user, profile } = useAuth();
  const { reducedMotion } = useTheme();
  const userLocation = useUserLocation();
  const [initialCenter] = useState(() => startingPoint(params, userLocation.location));
  const [initialZoom] = useState(() => params.get("post") ? 16 : 14);
  const mapRef = useRef<L.Map | null>(null);
  const [view, setView] = useState<MapView | null>(null);
  const [area, setArea] = useState<MapView | null>(null);
  const [rawPosts, setPosts] = useState<FeedPost[]>([]);
  const posts = useMemo(() => sensitiveContentPreference(profile) === "hide" ? rawPosts.filter(post => !post.sensitive) : rawPosts, [rawPosts, profile]);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusError, setStatusError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [tileError, setTileError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(() => params.get("post"));
  const [category, setCategory] = useState<MapCategory>("all");
  const [status, setStatus] = useState<"all" | ReportStatus>("all");
  const [search, setSearch] = useState("");
  const [days, setDays] = useState(0);
  const [mine, setMine] = useState(false);
  const [sort, setSort] = useState<"nearest" | "newest">("nearest");
  const [expanded, setExpanded] = useState(false);
  const [locating, setLocating] = useState(false);
  const statusesKey = JSON.stringify(posts.map(post => ({ id: post.id, issueCommunityId: post.issueCommunityId })).sort((a, b) => a.id.localeCompare(b.id)));

  useEffect(() => {
    if (!area) return;
    return listenPostsInBounds(area.bounds, area.center, next => { setPosts(next); setLoading(false); }, () => {
      setError("We couldn't load reports in this area. Please try again."); setLoading(false);
    });
  }, [area, retry]);
  useEffect(() => {
    setStatusError(false);
    return listenMapReportStatuses(JSON.parse(statusesKey), setStatuses, () => setStatusError(true));
  }, [statusesKey]);
  useEffect(() => {
    if (!view) return;
    const timeout = setTimeout(() => localStorage.setItem("hivez.last-map-center", JSON.stringify(view.center)), 500);
    return () => clearTimeout(timeout);
  }, [view]);

  const reports = useMemo(() => filterMapReports(posts, statuses, { category, status, search, days, mine, uid: user?.uid, sort, origin: userLocation.location || area?.center }), [posts, statuses, category, status, search, days, mine, user?.uid, sort, userLocation.location, area]);
  const selected = posts.find(post => post.id === selectedId) || null;
  const openCount = posts.filter(post => reportStatus(statuses[post.id] || post.reportStatus) !== "resolved").length;
  const resolvedCount = posts.length - openCount;
  const hasFilters = category !== "all" || status !== "all" || search.trim() || days || mine;
  const moved = Boolean(area && view && (haversineKm(area.center, view.center) > .15 || area.zoom !== view.zoom));

  function onView(next: MapView) { setView(next); setArea(current => current || next); }
  function searchArea() {
    if (!view) return;
    setLoading(true); setError(""); setArea(view); setSelectedId(null);
  }
  function selectReport(post: FeedPost) {
    const point = normalizeLocation(post.locationSnapshot);
    if (!point) return;
    setSelectedId(post.id); setExpanded(true);
    setParams({ post: post.id, lat: String(point.latitude), lng: String(point.longitude) }, { replace: true });
    mapRef.current?.setView([point.latitude, point.longitude], Math.max(15, mapRef.current.getZoom()), { animate: !reducedMotion });
  }
  function closeReport() { setSelectedId(null); setParams({}, { replace: true }); }
  function resetFilters() { setCategory("all"); setStatus("all"); setSearch(""); setDays(0); setMine(false); }
  function fitReports() {
    const map = mapRef.current;
    if (!map || !reports.length) return;
    const points = reports.map(post => { const point = normalizeLocation(post.locationSnapshot)!; return [point.latitude, point.longitude] as [number, number]; });
    map.fitBounds(points, { padding: [65, 65], maxZoom: 16, animate: !reducedMotion });
  }
  async function locate() {
    setLocating(true);
    try {
      const point = await userLocation.requestLocation();
      if (point) {
        const map = mapRef.current;
        map?.setView([point.latitude, point.longitude], 15, { animate: false });
        if (map) {
          const bounds = map.getBounds();
          setLoading(true); setError("");
          setArea({ center: point, zoom: 15, bounds: { north: bounds.getNorth(), south: bounds.getSouth(), east: bounds.getEast(), west: bounds.getWest() } });
        }
      }
    } finally { setLocating(false); }
  }
  const reportIssue = () => navigate("/camera", { state: { reportMode: true, includeLocation: true, returnToMap: true } });

  return <div className="hm-page" data-expanded={expanded} data-detail={Boolean(selected)}>
    <div className="hm-layout">
      <aside className="hm-sidebar" aria-label="Nearby incident reports">
        {!selected && <>
          <header className="hm-sidebar-header"><div><p className="hm-eyebrow">THE NEIGHBOURHOOD, TOGETHER.</p><h1>Around you<span className="hm-title-dot">.</span></h1><p className="hm-intro">See what needs a hand. See what's getting better.</p></div><button className="hm-mobile-toggle" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? <ChevronDown size={19} /> : <List size={19} />}<span>{expanded ? "Show map" : "See list"}</span></button></header>
          <div className="hm-stats"><button onClick={() => setStatus(status === "open" ? "all" : "open")} aria-pressed={status === "open"}><strong>{openCount}</strong><span><i />Need attention</span></button><button onClick={() => setStatus(status === "resolved" ? "all" : "resolved")} aria-pressed={status === "resolved"}><strong>{resolvedCount}</strong><span><CheckCircle2 size={12} />Resolved</span></button></div>
          <div className="hm-search"><Search size={17} /><input value={search} onChange={event => { setSearch(event.target.value); if (event.target.value) setExpanded(true); }} placeholder="Search reports in this area" aria-label="Search mapped reports" />{search && <button aria-label="Clear search" onClick={() => setSearch("")}><X size={15} /></button>}</div>
          <div className="hm-categories" aria-label="Filter reports by category">{MAP_CATEGORIES.map(item => { const Icon = CATEGORY_ICONS[item.icon]; return <button key={item.id} className={category === item.id ? "is-active" : ""} aria-pressed={category === item.id} onClick={() => setCategory(item.id)} style={{ "--category-color": item.color } as React.CSSProperties}><Icon size={14} />{item.label}</button>; })}</div>
          <div className="hm-refine"><label><span>Status</span><select value={status} onChange={event => setStatus(event.target.value as typeof status)} aria-label="Report status"><option value="all">All statuses</option><option value="open">Needs attention</option><option value="in-progress">In progress</option><option value="resolved">Resolved</option></select></label><label><span>When</span><select value={days} onChange={event => setDays(Number(event.target.value))} aria-label="Report date"><option value={0}>Any time</option><option value={1}>Last 24 hours</option><option value={7}>This week</option><option value={30}>This month</option></select></label></div>
          <div className="hm-list-heading"><span>{reports.length} {reports.length === 1 ? "report" : "reports"} in this area</span><label className="hm-sort"><SlidersHorizontal size={12} /><select value={sort} onChange={event => setSort(event.target.value as typeof sort)} aria-label="Sort reports"><option value="nearest">Nearest first</option><option value="newest">Newest first</option></select></label></div>
          <label className="hm-mine"><input type="checkbox" checked={mine} onChange={event => setMine(event.target.checked)} />Only my reports</label>
          <div className="hm-report-list" aria-label="Report list" aria-busy={loading}>
            {loading && !posts.length ? <div className="hm-empty" role="status"><LoaderCircle className="hm-spin" size={25} /><strong>Finding reports nearby…</strong><p>A little look around your neighbourhood.</p></div>
              : error ? <div className="hm-empty" role="alert"><MapPin size={27} /><strong>Reports couldn't load</strong><p>{error}</p><button onClick={() => { setError(""); setLoading(true); setRetry(value => value + 1); }}><RefreshCw size={14} />Try again</button></div>
              : reports.length ? reports.map(post => <ReportRow key={post.id} post={post} status={statusError ? undefined : reportStatus(statuses[post.id] || post.reportStatus)} origin={userLocation.location || area?.center} onClick={() => selectReport(post)} />)
              : <div className="hm-empty"><MapPin size={29} /><strong>{hasFilters ? "No reports match just yet." : "A quiet corner, for now."}</strong><p>{hasFilters ? "Try another category or widen your filters." : "No pinned reports in this area. Explore the map or be the first to share what you've noticed."}</p>{hasFilters ? <button onClick={resetFilters}>Clear filters <X size={14} /></button> : <button onClick={reportIssue}><Camera size={15} />Report an issue</button>}</div>}
          </div>
          <footer className="hm-sidebar-footer"><button className="hm-report-button" onClick={reportIssue}><Camera size={18} />Report an issue<ArrowUpRight size={17} /></button><span>Take a photo. Pin the place. Start a change.</span></footer>
        </>}
        {selected && <ReportDetail key={selected.id} post={selected} status={statusError ? undefined : reportStatus(statuses[selected.id] || selected.reportStatus)} onClose={closeReport} onOpen={() => navigate(`/post/${selected.id}`)} onCommunity={() => navigate(`/issue-community/${selected.issueCommunityId || `issue_${selected.id}`}`)} />}
      </aside>

      <section className="hm-stage" aria-label="Neighbourhood map">
        <MapCanvas initialCenter={initialCenter} initialZoom={initialZoom} reports={reports} statuses={statuses} selectedId={selectedId} location={userLocation.location} onView={onView} onSelect={selectReport} onReady={map => { mapRef.current = map; }} onTileError={setTileError} />
        <div className="hm-map-label"><span className="hm-live"><i />LIVE IN YOUR AREA</span><strong>{userLocation.location ? locationLabel(userLocation.location) || "Your neighbourhood" : "Explore your neighbourhood"}</strong><span>Small things. Real change.</span></div>
        <button className="hm-mobile-report" onClick={reportIssue}><Camera size={17} />Report</button>
        {moved && <button className="hm-search-area" onClick={searchArea}><RefreshCw size={15} />Search this area</button>}
        {loading && posts.length > 0 && <div className="hm-map-loading" role="status"><LoaderCircle size={14} className="hm-spin" />Updating reports</div>}
        <div className="hm-controls" aria-label="Map controls"><button onClick={locate} disabled={locating} aria-label="Use my current location" title="Find me">{locating ? <LoaderCircle size={20} className="hm-spin" /> : <Crosshair size={21} />}</button><span /><button onClick={() => mapRef.current?.zoomIn()} aria-label="Zoom in" title="Zoom in"><Plus size={20} /></button><button onClick={() => mapRef.current?.zoomOut()} aria-label="Zoom out" title="Zoom out"><Minus size={20} /></button><span /><button onClick={fitReports} disabled={!reports.length} aria-label="Show all loaded reports" title="Fit reports"><Expand size={18} /></button></div>
        <div className="hm-map-legend"><span><i className="hm-legend-pin" />Reported</span><span><CheckCircle2 size={12} />Resolved</span><span><i className="hm-legend-you" />{userLocation.status === "manual" ? "Saved area" : "You"}</span></div>
        {(userLocation.status === "denied" || userLocation.status === "unavailable" || userLocation.status === "timeout") && <div className="hm-location-note" role="status"><MapPin size={15} /><span>{userLocation.status === "denied" ? "Location is off. You can still move the map and explore reports." : "Couldn't find your location. Explore the map, or try again."}</span><button onClick={locate}>Retry</button></div>}
        {tileError && <div className="hm-tile-note" role="status">The street map is unavailable. Your report list is still here.<button onClick={() => { mapRef.current?.eachLayer(layer => { if ("redraw" in layer && typeof layer.redraw === "function") layer.redraw(); }); }}>Retry map</button></div>}
      </section>
    </div>
  </div>;
}

function StatusBadge({ status }: { status?: ReportStatus }) {
  return <span className={`hm-status ${status || "unknown"}`}>{status === "resolved" ? <Check size={11} /> : <i />}{status ? STATUS_LABELS[status] : "Status unavailable"}</span>;
}
function ReportRow({ post, status, origin, onClick }: { post: FeedPost; status?: ReportStatus; origin?: GeoPointLike | null; onClick: () => void }) {
  const category = reportCategory(post), Icon = CATEGORY_ICONS[category.icon];
  const location = normalizeLocation(post.locationSnapshot)!;
  const media = post.mediaItems?.find(item => item.type === "image")?.url || (post.mediaType === "image" ? post.mediaUrl : "");
  return <button className="hm-report-row" onClick={onClick} aria-label={`View ${category.label.toLowerCase()} report: ${post.caption || "Local report"}`}>
    <span className="hm-row-photo" style={{ "--category-color": category.color } as React.CSSProperties}>{media && !post.sensitive ? <img src={media} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = "none"; }} /> : <Icon size={22} />}</span>
    <span className="hm-row-copy"><span className="hm-row-top"><span className="hm-row-category" style={{ color: category.color }}><Icon size={11} />{post.issueCategoryTitle || category.label}</span>{isUrgent(post) && <span className="hm-urgent">Urgent</span>}</span><strong>{post.caption || "A report from your neighbourhood"}</strong><span className="hm-row-place"><MapPin size={11} />{locationLabel(location, post.location) || "Pinned location"}</span><span className="hm-row-bottom"><StatusBadge status={status} /><span>{origin ? formatDistance(haversineKm(origin, location)) : reportAge(post)}</span></span></span><ArrowUpRight className="hm-row-arrow" size={14} />
  </button>;
}
function ReportDetail({ post, status, onClose, onOpen, onCommunity }: { post: FeedPost; status?: ReportStatus; onClose: () => void; onOpen: () => void; onCommunity: () => void }) {
  const point = normalizeLocation(post.locationSnapshot)!;
  const category = reportCategory(post), Icon = CATEGORY_ICONS[category.icon];
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const media = post.mediaItems?.find(item => item.type === "image")?.url || (post.mediaType === "image" ? post.mediaUrl : "");
  const canShow = !post.sensitive || revealed;
  async function share() {
    const url = new URL("/map", window.location.origin);
    url.search = new URLSearchParams({ post: post.id, lat: String(point.latitude), lng: String(point.longitude) }).toString();
    try { await navigator.clipboard.writeText(url.href); setCopied(true); } catch { toast.error("Couldn't copy the link. You can copy it from the address bar."); }
  }
  return <div className="hm-detail"><header><button onClick={onClose}><ArrowLeft size={17} />All reports</button><button className="hm-detail-close" onClick={onClose} aria-label="Close report details"><X size={18} /></button></header><div className="hm-detail-scroll">
    {media && <div className={`hm-detail-photo ${!canShow ? "is-sensitive" : ""}`}><img src={media} alt={canShow ? `Photo attached to ${category.label.toLowerCase()} report` : "Sensitive report photo"} />{!canShow && <button onClick={() => setRevealed(true)}>Show sensitive photo</button>}<span><Icon size={13} />{post.issueCategoryTitle || category.label}</span></div>}
    <div className="hm-detail-body"><div className="hm-detail-badges"><StatusBadge status={status} />{isUrgent(post) && <span className="hm-urgent">Urgent</span>}<span><Clock3 size={12} />{reportAge(post)}</span></div><h2>{post.caption || "A report from your neighbourhood"}</h2><p className="hm-detail-author">Reported by <strong>{post.displayName || post.username || "a neighbour"}</strong></p><div className="hm-detail-location"><MapPin size={20} /><div><strong>{locationLabel(point, post.location) || "Pinned location"}</strong><span>{point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</span></div></div>
    <p className="hm-photo-location">{point.source === "camera" ? <><Camera size={14} />Location saved with the camera capture</> : <><MapPin size={14} />Location added to this report</>}{typeof point.accuracy === "number" && point.accuracy > 0 && <span>GPS accuracy: about {Math.round(point.accuracy)} m</span>}</p>
    <div className="hm-detail-actions"><a href={`https://www.google.com/maps/dir/?api=1&destination=${point.latitude},${point.longitude}`} target="_blank" rel="noreferrer"><Navigation size={16} />Directions<ArrowUpRight size={13} /></a><button onClick={share}>{copied ? <Check size={16} /> : <Share2 size={16} />}{copied ? "Link copied" : "Share pin"}</button></div>
    <div className="hm-help-card"><Layers2 size={20} /><strong>{status === "resolved" ? "A little better, together." : "A little help goes a long way."}</strong><p>{status === "resolved" ? "See the updates and the people who helped." : "Check the updates, add what you know, or lend a hand."}</p><button onClick={onCommunity}>View community updates<ArrowUpRight size={15} /></button></div><button className="hm-open-report" onClick={onOpen}>Open full report<ArrowUpRight size={17} /></button><p className="hm-detail-footnote"><ShieldCheck size={13} />Report visibility follows the author's sharing settings.</p></div>
  </div></div>;
}
