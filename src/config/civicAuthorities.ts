import type { LocationSnapshot } from "@/services/location";
import { REPORT_CATEGORIES } from "@/config/reportCategories";

export interface CivicAuthorityRoute {
  id: string;
  authorityName: string;
  departmentName: string | null;
  departmentNote: string;
  portalUrl: string;
  helpline: string;
  sourceUrl: string;
  sourceLabel: string;
  secondarySourceUrl: string;
  secondarySourceLabel: string;
  verificationDate: string;
  sourceNote: string;
}

const MUMBAI_DEPARTMENTS: Record<string, string> = {
  garbage: "Solid waste management",
  broken_road: "Roads and traffic",
  water_leakage: "Water supply",
  flooded_road: "Storm water drainage",
  illegal_parking: "Roads and traffic",
  damaged_property: "Buildings / municipal property",
};

// Limit this first registry entry to categories named in BMC's published
// complaint guidance. Unverified/ambiguous categories stay unrouted.
const MUMBAI_CIVIC_CATEGORIES = new Set(Object.keys(MUMBAI_DEPARTMENTS));

const MUMBAI_ROUTE: CivicAuthorityRoute = {
  id: "in-mh-mumbai-bmc",
  authorityName: "Brihanmumbai Municipal Corporation (BMC)",
  departmentName: null,
  departmentNote: "BMC accepts civic complaints across several departments. Select the closest category in its portal; Hivez does not submit or pre-select a department.",
  portalUrl: "https://mybmcmcgm.gov.in/",
  helpline: "1916",
  sourceUrl: "https://www.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Environment/Docs/BMC%20ENGLISH%20ESR%202025-26.pdf",
  sourceLabel: "BMC 2025–26 report — CCRS and online complaint channel",
  secondarySourceUrl: "https://www.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2F1541a2917b15d1b4a1a0713c12eb56ff&guest_user=english",
  secondarySourceLabel: "BMC civic complaint categories and channels (official FAQ)",
  verificationDate: "2026-12-17",
  sourceNote: "BMC's official portal identifies the complaint channel and 1916. Its civic-complaint guidance lists solid waste, drainage, storm-water drains, roads and traffic, water supply, pest control, buildings, and encroachment. Exact department selection remains on the official portal.",
};

function normalise(value: string | undefined) {
  return (value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}

function categoryKey(value: string) {
  return normalise(value).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

export function composeCivicLocation(localDescription: string, city: string, state: string, country: string) {
  const segments = [...localDescription.split(/[,;\n]+/), city, state, country]
    .map(value => value.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  return segments.filter(segment => {
    const key = segment.toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).join(", ");
}

/** Accept both stored report ids and the legacy community ids used on posts. */
export function canonicalCivicCategoryId(value: string) {
  const key = categoryKey(value);
  const reportCategory = REPORT_CATEGORIES.find(category =>
    [category.id, category.communityId, category.title].some(candidate => categoryKey(candidate) === key),
  );
  if (reportCategory) return reportCategory.id;
  const legacyAliases: Record<string, string> = {
    street_lights: "street_light",
    electric_hazards: "electrical",
    fallen_trees: "fallen_tree",
    community: "other",
  };
  return legacyAliases[key] || key;
}

/**
 * Return a real destination only when the issue is a civic category and the
 * user-confirmed structured location identifies Mumbai, Maharashtra, India.
 * The supported BMC portal does not expose a Hivez-authorised submission API.
 */
export function resolveCivicAuthority(
  categoryId: string,
  location: Pick<LocationSnapshot, "city" | "state" | "country">,
): CivicAuthorityRoute | null {
  const canonicalCategoryId = canonicalCivicCategoryId(categoryId);
  if (!MUMBAI_CIVIC_CATEGORIES.has(canonicalCategoryId)) return null;
  if (
    normalise(location.city) !== "mumbai" ||
    normalise(location.state) !== "maharashtra" ||
    normalise(location.country) !== "india"
  ) return null;

  const departmentName = MUMBAI_DEPARTMENTS[canonicalCategoryId] || null;
  return {
    ...MUMBAI_ROUTE,
    departmentName,
    departmentNote: departmentName
      ? `BMC's published civic-complaint guidance includes ${departmentName.toLowerCase()}. The official portal still asks you to choose and submit the complaint there.`
      : MUMBAI_ROUTE.departmentNote,
  };
}

export function civicRoutingMessage(
  categoryId: string,
  location: Pick<LocationSnapshot, "city" | "state" | "country">,
) {
  if (!MUMBAI_CIVIC_CATEGORIES.has(canonicalCivicCategoryId(categoryId))) {
    return "This Hivez category is not a verified municipal-complaint category. Hivez will not guess an authority.";
  }
  const city = normalise(location.city);
  const state = normalise(location.state);
  const country = normalise(location.country);
  if (city === "mumbai" && (state !== "maharashtra" || country !== "india")) {
    return "Confirm Mumbai, Maharashtra, India before Hivez shows the BMC route.";
  }
  return "No verified authority is configured for this location yet. You can keep the draft, but Hivez will not send it to an unverified destination.";
}
