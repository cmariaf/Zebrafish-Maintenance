import { describe, expect, it } from "vitest";
import { addDays, addMonths, daysBetween, formatAge, isISODate, relativeDays, todayIn } from "@/lib/dates";

describe("addMonths (same as Excel EDATE)", () => {
  it("adds months keeping the day", () => {
    expect(addMonths("2026-12-02", 1)).toBe("2027-01-02");
    expect(addMonths("2026-01-06", 18)).toBe("2027-07-06");
    expect(addMonths("2026-10-07", 3)).toBe("2027-01-07");
  });
  it("clamps to the end of shorter months", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-08-31", 18)).toBe("2028-02-29");
  });
  it("is not affected by daylight saving changes", () => {
    expect(addMonths("2026-03-08", 1)).toBe("2026-04-08");
    expect(addMonths("2026-10-25", 1)).toBe("2026-11-25");
  });
});

describe("other date helpers", () => {
  it("validates ISO dates", () => {
    expect(isISODate("2026-02-28")).toBe(true);
    expect(isISODate("2026-02-30")).toBe(false);
    expect(isISODate("2026-2-3")).toBe(false);
    expect(isISODate(20260101)).toBe(false);
  });
  it("counts days", () => {
    expect(daysBetween("2026-12-18", "2026-12-25")).toBe(7);
    expect(daysBetween("2026-12-25", "2026-12-18")).toBe(-7);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("describes relative days", () => {
    expect(relativeDays("2026-12-18", "2026-12-18")).toBe("today");
    expect(relativeDays("2026-12-19", "2026-12-18")).toBe("tomorrow");
    expect(relativeDays("2026-12-15", "2026-12-18")).toBe("3 days ago");
    expect(relativeDays("2027-03-18", "2026-12-18")).toBe("in 3 months");
  });
  it("formats ages", () => {
    expect(formatAge("2026-12-08", "2026-12-18")).toBe("10 days");
    expect(formatAge("2026-01-06", "2026-12-18")).toBe("11 mo");
    expect(formatAge("2025-08-23", "2026-12-18")).toBe("1 yr 3 mo");
  });
  it("gets today's date in a time zone", () => {
    const instant = new Date("2026-12-18T03:00:00Z");
    expect(todayIn("UTC", instant)).toBe("2026-12-18");
    expect(todayIn("America/New_York", instant)).toBe("2026-12-17");
    expect(todayIn("Not/A_Zone", instant)).toBe("2026-12-18");
  });
});
