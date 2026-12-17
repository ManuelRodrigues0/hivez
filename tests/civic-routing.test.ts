import { describe, expect, it } from "vitest";
import { civicRoutingMessage, composeCivicLocation, resolveCivicAuthority } from "../src/config/civicAuthorities";

describe("verified civic routing", () => {
  it("routes a Mumbai waste issue to BMC without pretending to submit it", () => {
    const route = resolveCivicAuthority("garbage", {
      city: "Mumbai",
      state: "Maharashtra",
      country: "India",
    });

    expect(route?.authorityName).toContain("Brihanmumbai Municipal Corporation");
    expect(route?.departmentName).toBe("Solid waste management");
    expect(route?.portalUrl).toBe("https://mybmcmcgm.gov.in/");
    expect(route?.helpline).toBe("1916");
  });

  it("normalizes the legacy Hivez community category id used on published reports", () => {
    const route = resolveCivicAuthority("waste", {
      city: "Mumbai",
      state: "Maharashtra",
      country: "India",
    });

    expect(route?.departmentName).toBe("Solid waste management");
  });

  it("does not map non-civic categories to a municipal authority", () => {
    expect(resolveCivicAuthority("lost_pet", {
      city: "Mumbai",
      state: "Maharashtra",
      country: "India",
    })).toBeNull();
  });

  it("requires a confirmed city, state, and country", () => {
    expect(resolveCivicAuthority("garbage", {
      city: "Mumbai",
      state: "",
      country: "India",
    })).toBeNull();
    expect(resolveCivicAuthority("garbage", {
      city: "Pune",
      state: "Maharashtra",
      country: "India",
    })).toBeNull();
  });

  it("does not route categories absent from BMC's published complaint guidance", () => {
    const route = resolveCivicAuthority("street_light", {
      city: "mumbai",
      state: "maharashtra",
      country: "india",
    });

    expect(route).toBeNull();
    expect(civicRoutingMessage("street_light", { city: "Mumbai", state: "Maharashtra", country: "India" })).toContain("not a verified municipal-complaint category");
  });

  it("deduplicates a city repeated in the issue area and jurisdiction fields", () => {
    expect(composeCivicLocation("Test Road, Mumbai", "Mumbai", "Maharashtra", "India"))
      .toBe("Test Road, Mumbai, Maharashtra, India");
  });
});
