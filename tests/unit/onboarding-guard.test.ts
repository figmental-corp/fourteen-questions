import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("~/server/auth", () => ({ getViewer: vi.fn() }));
const { redirectFor } = await import("~/app/onboarding/_lib/steps");

const none = { firstName: null, city: null, photoBlobKey: null } as const;
const fresh = {
  status: "active",
  birthDate: null,
  zip: null,
  ...none,
} as const;
const aged = { ...fresh, birthDate: "1990-01-01" } as const;
const located = { ...aged, zip: "11216" } as const;
const profiled = {
  ...located,
  firstName: "Sam",
  city: "Brooklyn",
  photoBlobKey: "photos/a.jpg",
} as const;

const all = [1, 2, 3, 4, 5, 6, 7];

describe("redirectFor", () => {
  it("lets a person open the first incomplete step", () => {
    expect(redirectFor(fresh, "age", [])).toBeNull();
    expect(redirectFor(aged, "location", [])).toBeNull();
    expect(redirectFor(located, "questions", [], 1)).toBeNull();
    expect(redirectFor(located, "profile", all)).toBeNull();
    expect(redirectFor(profiled, "done", all)).toBeNull();
  });

  it("lets a person already onboarded in our database open the done page again", () => {
    const onboarded = { ...profiled, onboardedAt: new Date() };
    expect(redirectFor(onboarded, "done", all)).toBeNull();
  });

  it("sends a person back from a step beyond the first incomplete one", () => {
    expect(redirectFor(fresh, "location", [])).toBe("/onboarding/age");
    expect(redirectFor(fresh, "done", [])).toBe("/onboarding/age");
    expect(redirectFor(aged, "done", [])).toBe("/onboarding/location");
    expect(redirectFor(aged, "questions", [])).toBe("/onboarding/location");
    expect(redirectFor(located, "done", [1, 2])).toBe(
      "/onboarding/questions/3",
    );
    expect(redirectFor(located, "done", [])).toBe("/onboarding/questions/1");
  });

  it("sends a person to the profile step when it is incomplete or questions are missing", () => {
    expect(redirectFor(located, "done", all)).toBe("/onboarding/profile");
    expect(redirectFor({ ...profiled, photoBlobKey: null }, "done", all)).toBe(
      "/onboarding/profile",
    );
    expect(redirectFor(located, "profile", [1, 2])).toBe(
      "/onboarding/questions/3",
    );
    expect(redirectFor(profiled, "profile", all)).toBeNull();
    expect(redirectFor(profiled, "questions", all, 7)).toBeNull();
  });

  it("allows going back to completed steps", () => {
    expect(redirectFor(aged, "age", [])).toBeNull();
    expect(redirectFor(located, "age", [])).toBeNull();
    expect(redirectFor(located, "location", [])).toBeNull();
    expect(redirectFor(located, "location", all)).toBeNull();
  });

  it("sends a person back from a question beyond the first missing one", () => {
    expect(redirectFor(located, "questions", [1, 2], 3)).toBeNull();
    expect(redirectFor(located, "questions", [1, 2], 5)).toBe(
      "/onboarding/questions/3",
    );
    expect(redirectFor(located, "questions", [1, 2, 4], 4)).toBe(
      "/onboarding/questions/3",
    );
  });

  it("allows revisiting earlier questions, including after all seven are saved", () => {
    expect(redirectFor(located, "questions", [1, 2], 1)).toBeNull();
    for (let position = 1; position <= 7; position++) {
      expect(redirectFor(located, "questions", all, position)).toBeNull();
    }
  });

  it("sends every inactive account to the closed page", () => {
    for (const status of ["ineligible", "deleted", "suspended"] as const) {
      expect(redirectFor({ ...located, status }, "done", all)).toBe(
        "/onboarding/closed",
      );
      expect(redirectFor({ ...fresh, status }, "age", [])).toBe(
        "/onboarding/closed",
      );
    }
  });
});
