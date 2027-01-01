import { describe, expect, it } from "vitest";
import { distanceMiles, midpoint, withinMutualRadius } from "~/lib/geo";

// Approximate zip centroids.
const brooklyn = { lat: 40.6782, lng: -73.9442 }; // 11216-ish
const manhattan = { lat: 40.7831, lng: -73.9712 }; // ~7.4 mi away
const philly = { lat: 39.9526, lng: -75.1652 }; // ~80 mi from NYC

describe("distanceMiles", () => {
  it("is zero for the same point", () => {
    expect(distanceMiles(brooklyn, brooklyn)).toBe(0);
  });
  it("is symmetric and roughly right", () => {
    const d = distanceMiles(brooklyn, manhattan);
    expect(d).toBeCloseTo(distanceMiles(manhattan, brooklyn), 10);
    expect(d).toBeGreaterThan(6.5);
    expect(d).toBeLessThan(8.5);
  });
});

describe("withinMutualRadius", () => {
  it("requires BOTH radii to cover the distance", () => {
    const a = { ...brooklyn, radiusMiles: 10 };
    const bWide = { ...manhattan, radiusMiles: 10 };
    const bNarrow = { ...manhattan, radiusMiles: 5 };
    expect(withinMutualRadius(a, bWide)).toBe(true);
    expect(withinMutualRadius(a, bNarrow)).toBe(false);
    expect(withinMutualRadius(bNarrow, a)).toBe(false);
  });
  it("excludes far-apart users even with large radii", () => {
    expect(
      withinMutualRadius(
        { ...brooklyn, radiusMiles: 50 },
        { ...philly, radiusMiles: 50 },
      ),
    ).toBe(false);
  });
});

describe("midpoint", () => {
  it("lies between the two points", () => {
    const m = midpoint(brooklyn, manhattan);
    expect(m.lat).toBeGreaterThan(brooklyn.lat);
    expect(m.lat).toBeLessThan(manhattan.lat);
  });
});
