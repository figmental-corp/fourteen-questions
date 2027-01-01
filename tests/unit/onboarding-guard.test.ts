import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("~/server/auth", () => ({ getViewer: vi.fn() }));
const { redirectFor } = await import("~/app/onboarding/_lib/steps");

const fresh = { status: "active", birthDate: null, zip: null } as const;
const aged = { status: "active", birthDate: "1990-01-01", zip: null } as const;
const located = { ...aged, zip: "11216" } as const;

describe("redirectFor", () => {
  it("lets a person open the first incomplete step", () => {
    expect(redirectFor(fresh, "age")).toBeNull();
    expect(redirectFor(aged, "location")).toBeNull();
    expect(redirectFor(located, "done")).toBeNull();
  });

  it("sends a person back from a step beyond the first incomplete one", () => {
    expect(redirectFor(fresh, "location")).toBe("/onboarding/age");
    expect(redirectFor(fresh, "done")).toBe("/onboarding/age");
    expect(redirectFor(aged, "done")).toBe("/onboarding/location");
  });

  it("allows going back to completed steps", () => {
    expect(redirectFor(aged, "age")).toBeNull();
    expect(redirectFor(located, "age")).toBeNull();
    expect(redirectFor(located, "location")).toBeNull();
  });

  it("sends every inactive account to the closed page", () => {
    for (const status of ["ineligible", "deleted", "suspended"] as const) {
      expect(redirectFor({ ...located, status }, "done")).toBe(
        "/onboarding/closed",
      );
      expect(redirectFor({ ...fresh, status }, "age")).toBe(
        "/onboarding/closed",
      );
    }
  });
});
