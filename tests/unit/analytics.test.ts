import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { toPublicProps } = await import("~/server/services/analytics");

describe("toPublicProps", () => {
  it("strips private props before mirroring to third parties", () => {
    expect(
      toPublicProps({
        choices: ["platonic"],
        zip: "11216",
        body: "hi",
        turn: 3,
        outcome: "match",
      }),
    ).toEqual({ turn: 3, outcome: "match" });
  });
});
