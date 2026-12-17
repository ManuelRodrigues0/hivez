import type { IssueCommunity } from "@/types/volunteering";
import { REPORT_CATEGORIES } from "@/config/reportCategories";

export interface CivicAuthorityRoute {
  id: string;
  jurisdiction: string;
  authority: string;
  department: string;
  portalUrl: string;
  sourceUrl: string;
  sourceLabel: string;
  verifiedAt: string;
  serviceNote: string;
  channelNote: string;
  helpline?: { number: string; hours: string };
  categoryLabel: (issue: IssueCommunity) => string;
}

export type CivicJurisdictionChoice = "auto" | "india" | "bihar" | "maharashtra";

const normalize = (value: string | null | undefined) => (value || "").trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function civicCategoryId(issue: Pick<IssueCommunity, "category" | "title">) {
  const category = normalize(issue.category);
  const title = normalize(issue.title);
  const aliases: Record<string, string> = {
    waste: "garbage",
    garbage: "garbage",
    "street lights": "street_light",
    "water leakage": "water_leakage",
    "electric hazards": "electrical",
    electrical: "electrical",
    "illegal parking": "illegal_parking",
    "fallen trees": "fallen_tree",
    "lost pets": title.includes("danger") || title.includes("injur") ? "animal_in_danger" : "lost_pet",
    "blood requests": "blood_request",
    "missing persons": "missing_person",
    community: "other",
  };
  if (category === "roads") {
    return title.includes("flood") ? "flooded_road" : title.includes("property") ? "damaged_property" : "broken_road";
  }
  const normalizedId = category.replaceAll(" ", "_");
  if (aliases[category]) return aliases[category];
  if (category === "roads") return aliases.roads;
  if (["lost_pet", "animal_in_danger", "blood_request", "missing_person"].includes(normalizedId)) return normalizedId;
  if (REPORT_CATEGORIES.some((item) => item.id === normalizedId)) return normalizedId;
  return "other";
}

export const CIVIC_AUTHORITY_ROUTES: CivicAuthorityRoute[] = [
  {
    id: "bihar-pgr",
    jurisdiction: "Bihar, India",
    authority: "Urban Development & Housing Department, Government of Bihar",
    department: "Concerned urban local body (district, ULB, ward, and department selected on the official form)",
    portalUrl: "https://upyog.bihar.gov.in/c/citizen-services?tab=complaint",
    sourceUrl: "https://upyog.bihar.gov.in/c/citizen-services?tab=complaint",
    sourceLabel: "UPYOG Bihar — Raise a Civic Complaint",
    verifiedAt: "2026-12-17",
    serviceNote: "The official form lists Garbage & Sanitation, Roads & Streetlights, Water & Drainage, and Other Issue. It asks the resident to select a district, ULB, and ward/location; Hivez cannot preselect those portal records.",
    channelNote: "The official service handles submission and tracking. Hivez prepares a draft only; it does not call a submission API or create a government reference number.",
    helpline: { number: "8080942675", hours: "Monday–Saturday, 10:00 AM–6:00 PM" },
    categoryLabel: (issue) => {
      const category = civicCategoryId(issue);
      if (category === "garbage") return "Garbage & Sanitation";
      if (["broken_road", "street_light"].includes(category)) return "Roads & Streetlights";
      if (["water_leakage", "flooded_road"].includes(category)) return "Water & Drainage";
      return "Other Issue (confirm the responsible department on the portal)";
    },
  },
  {
    id: "maharashtra-dma",
    jurisdiction: "Maharashtra, India",
    authority: "Directorate of Municipal Administration, Government of Maharashtra and the selected ULB",
    department: "Municipal Grievance Redressal (the resident selects complaint type and department on the official portal)",
    portalUrl: "https://mahaulb.in/MahaULB/index",
    sourceUrl: "https://mahaulb.in/MahaULB/index",
    sourceLabel: "MahaULB — Government of Maharashtra",
    verifiedAt: "2026-12-17",
    serviceNote: "The official Maharashtra ULB portal currently lists Grievance Redressal and application tracking. A Government of Maharashtra DMA notification describes a municipal grievance form with complaint type, department, details, ward, landmark, and supporting documents. Citizen login is required; Hivez cannot choose a ULB or submit for you.",
    channelNote: "The destination is a general municipal grievance channel, not a verified department-specific API. Confirm that the issue belongs to the selected municipal body before submitting.",
    categoryLabel: () => "Municipal grievance (choose the closest complaint type and department on the official portal)",
  },
  {
    id: "swachhata-mohua",
    jurisdiction: "India — sanitation and cleanliness only",
    authority: "Ministry of Housing and Urban Affairs (MoHUA), Government of India; routed to the participating local ULB",
    department: "Swachhata-MoHUA cleanliness grievance channel",
    portalUrl: "https://www.swachh.city/",
    sourceUrl: "https://www.ux4g.gov.in/aboutus/case-studies/ux4g-swachhata.php",
    sourceLabel: "UX4G — Swachhata official app overview",
    verifiedAt: "2026-12-17",
    serviceNote: "The national Swachhata channel is documented for cleanliness issues. The citizen complaint flow is in the official app; the website is platform information, not a Hivez-submittable form.",
    channelNote: "Hivez only prepares and copies a draft. The Swachhata app may require its own sign-in, photo, and location confirmation; no Hivez data is transferred to it.",
    categoryLabel: () => "Garbage / cleanliness",
  },
];

function stateForChoice(choice: CivicJurisdictionChoice) {
  if (choice === "bihar") return "bihar";
  if (choice === "maharashtra") return "maharashtra";
  return "";
}

export function resolveCivicAuthority(input: {
  issue: IssueCommunity;
  locationText: string;
  jurisdictionChoice: CivicJurisdictionChoice;
}): CivicAuthorityRoute | null {
  const categoryId = civicCategoryId(input.issue);
  if (["lost_pet", "animal_in_danger", "blood_request", "missing_person"].includes(categoryId)) return null;

  const snapshot = input.issue.locationSnapshot;
  const fromText = normalize([
    snapshot?.state,
    snapshot?.country,
    snapshot?.city,
    input.locationText,
  ].filter(Boolean).join(" "));
  const forcedState = stateForChoice(input.jurisdictionChoice);
  const state = forcedState || (fromText.includes("bihar") ? "bihar" : fromText.includes("maharashtra") ? "maharashtra" : "");
  if (state === "bihar") return CIVIC_AUTHORITY_ROUTES.find((route) => route.id === "bihar-pgr") || null;
  if (state === "maharashtra") return CIVIC_AUTHORITY_ROUTES.find((route) => route.id === "maharashtra-dma") || null;

  const country = normalize(snapshot?.country);
  const isIndia = input.jurisdictionChoice === "india" || ["india", "bharat", "in"].includes(country) || fromText.endsWith(" india");
  if (isIndia && categoryId === "garbage") {
    return CIVIC_AUTHORITY_ROUTES.find((route) => route.id === "swachhata-mohua") || null;
  }
  return null;
}

export function categoryTitle(categoryId: string) {
  return REPORT_CATEGORIES.find((category) => category.id === categoryId)?.title || categoryId.replaceAll("_", " ");
}

export function isCivicReportCategory(categoryId: string) {
  const normalized = normalize(categoryId).replaceAll(" ", "_");
  return !["lost_pet", "lost_pets", "animal_in_danger", "blood_request", "blood_requests", "missing_person", "missing_persons"].includes(normalized);
}
