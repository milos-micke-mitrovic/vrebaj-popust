import { describe, expect, it } from "vitest";
import { holidayYear } from "./holiday";

describe("holidayYear", () => {
  it("greets the coming year in December and the current one in January", () => {
    expect(holidayYear(new Date("2026-12-30T12:00:00Z"))).toBe(2027);
    expect(holidayYear(new Date("2027-01-07T12:00:00Z"))).toBe(2027);
  });

  it("switches on and off at midnight in Belgrade", () => {
    expect(holidayYear(new Date("2026-12-14T22:59:00Z"))).toBeNull();
    expect(holidayYear(new Date("2026-12-14T23:01:00Z"))).toBe(2027);
    expect(holidayYear(new Date("2027-01-14T22:59:00Z"))).toBe(2027);
    expect(holidayYear(new Date("2027-01-14T23:01:00Z"))).toBeNull();
    expect(holidayYear(new Date("2027-07-01T12:00:00Z"))).toBeNull();
  });
});
