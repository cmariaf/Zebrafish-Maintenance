import { describe, expect, it } from "vitest";
import { DEFAULT_RULES, computeSchedule, parseOutcome } from "@/lib/schedule";

const today = "2026-12-18";

describe("computeSchedule", () => {
  it("matches the spreadsheet formulas", () => {
    const s = computeSchedule({ stage: "adult", status: "active", birthDate: "2026-01-06", lastBredOn: "2026-12-02" }, DEFAULT_RULES, today);
    expect(s.nextBreedDate).toBe("2027-01-02"); // =EDATE(C,1)
    expect(s.sacDate).toBe("2027-07-06"); // =EDATE(B,18)
    expect(s.moveDate).toBeNull();
    expect(s.health).toBe("ok");
  });

  it("flags overdue breeding", () => {
    const s = computeSchedule({ stage: "adult", status: "active", birthDate: "2026-01-22", lastBredOn: "2026-11-05" }, DEFAULT_RULES, today);
    expect(s.nextBreedDate).toBe("2026-12-05");
    expect(s.alerts).toEqual([{ kind: "breed", level: "overdue", date: "2026-12-05", daysLeft: -13 }]);
    expect(s.health).toBe("overdue");
  });

  it("flags breeding due soon within the window, including today", () => {
    const s = computeSchedule({ stage: "adult", status: "active", birthDate: "2026-01-01", lastBredOn: "2026-11-18" }, DEFAULT_RULES, today);
    expect(s.alerts[0]).toMatchObject({ kind: "breed", level: "due_soon", daysLeft: 0 });
    const later = computeSchedule({ stage: "adult", status: "active", birthDate: "2026-01-01", lastBredOn: "2026-11-26" }, DEFAULT_RULES, today);
    expect(later.nextBreedDate).toBe("2026-12-26"); // 8 days away: outside the 7-day window
    expect(later.alerts).toEqual([]);
  });

  it("flags sac date for old fish, most urgent first", () => {
    const s = computeSchedule({ stage: "adult", status: "active", birthDate: "2025-06-01", lastBredOn: "2026-11-01" }, DEFAULT_RULES, today);
    expect(s.sacDate).toBe("2026-12-01");
    expect(s.alerts.map((a) => [a.kind, a.level, a.daysLeft])).toEqual([
      ["sac", "overdue", -17],
      ["breed", "overdue", -17],
    ]);
  });

  it("uses a move date for fry and never asks to breed them", () => {
    const s = computeSchedule({ stage: "fry", status: "active", birthDate: "2026-10-07", lastBredOn: "2026-11-01" }, DEFAULT_RULES, today);
    expect(s.moveDate).toBe("2027-01-07");
    expect(s.nextBreedDate).toBeNull();
    expect(s.alerts).toEqual([]);
    const due = computeSchedule({ stage: "fry", status: "active", birthDate: "2026-09-20", lastBredOn: null }, DEFAULT_RULES, today);
    expect(due.alerts).toEqual([{ kind: "move", level: "due_soon", date: "2026-12-20", daysLeft: 2 }]);
  });

  it("does not alert for adults that were never bred", () => {
    const s = computeSchedule({ stage: "adult", status: "active", birthDate: "2026-07-08", lastBredOn: null }, DEFAULT_RULES, today);
    expect(s.nextBreedDate).toBeNull();
    expect(s.health).toBe("ok");
  });

  it("ignores inactive tanks", () => {
    const s = computeSchedule({ stage: "adult", status: "sacrificed", birthDate: "2020-01-01", lastBredOn: "2021-01-01" }, DEFAULT_RULES, today);
    expect(s.alerts).toEqual([]);
    expect(s.health).toBe("inactive");
  });

  it("follows custom lab rules", () => {
    const rules = { breedIntervalMonths: 2, sacAgeMonths: 24, fryMoveMonths: 2, dueSoonDays: 0 };
    const s = computeSchedule({ stage: "adult", status: "active", birthDate: "2026-01-06", lastBredOn: "2026-12-02" }, rules, today);
    expect(s.nextBreedDate).toBe("2027-02-02");
    expect(s.sacDate).toBe("2028-01-06");
  });
});

describe("parseOutcome", () => {
  it("understands the spreadsheet values", () => {
    expect(parseOutcome("Yes")).toBe("yes");
    expect(parseOutcome(" few ")).toBe("few");
    expect(parseOutcome("NO")).toBe("no");
    expect(parseOutcome("maybe")).toBeNull();
    expect(parseOutcome(null)).toBeNull();
  });
});
