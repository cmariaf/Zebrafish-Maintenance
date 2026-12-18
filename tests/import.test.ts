import { describe, expect, it } from "vitest";
import { cellToDate, parseSheet, type Cell } from "@/lib/services/import";

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const header = [null, "Adult", "Last Day Bred", "Next Breed Date", "Sac", "Gave Eggs From Last Breed", "Fry", "Move Date"];

// Same shape as the lab's original sheet (made-up values).
const rows: Cell[][] = [
  [null, null, null],
  [null, "AB", null, null, null, null, null, null, null, "a note in column J"],
  header,
  [1, d("2026-01-06"), d("2026-12-02"), d("2027-01-02"), d("2027-07-06"), "Yes", d("2026-10-07"), d("2027-01-07")],
  [2, d("2026-01-06"), d("2026-12-02"), d("2027-01-02"), d("2027-07-06"), "No", null, null],
  [null, d("2026-04-30"), d("2026-12-09"), null, null, "Yes", null, null],
  ["big", d("2026-07-09"), null, null, null, null, null, null],
  [null, null, null],
  [null, "Sox-10", null],
  header,
  [1, 45966, 46365, null, null, "Few", null, null], // Excel serial numbers
  [2, d("2025-11-05"), d("2026-10-13"), null, null, "Maybe", null, null],
];

describe("parseSheet", () => {
  const plan = parseSheet(rows);

  it("finds each fish line with its tanks", () => {
    expect(plan.lines.map((l) => [l.name, l.tanks.length])).toEqual([
      ["AB", 4],
      ["Sox-10", 2],
    ]);
  });

  it("reads labels, dates, egg results and fry", () => {
    expect(plan.lines[0].tanks[0]).toEqual({
      row: 4,
      label: "1",
      birthDate: "2026-01-06",
      lastBredOn: "2026-12-02",
      outcome: "yes",
      fryDate: "2026-10-07",
    });
    expect(plan.lines[0].tanks[2].label).toBe("");
    expect(plan.lines[0].tanks[3]).toMatchObject({ label: "big", lastBredOn: null, outcome: null });
  });

  it("converts Excel serial dates", () => {
    expect(plan.lines[1].tanks[0]).toMatchObject({ birthDate: "2025-11-05", lastBredOn: "2026-12-09", outcome: "few" });
  });

  it("warns about values it does not understand", () => {
    expect(plan.warnings).toEqual(['Row 12: egg result "Maybe" was not understood and left blank.']);
  });

  it("skips tanks above the first line name", () => {
    const p = parseSheet([[1, d("2026-01-01")]]);
    expect(p.lines).toEqual([]);
    expect(p.warnings[0]).toMatch(/no fish line/);
  });
});

describe("cellToDate", () => {
  it("accepts dates, serials and text", () => {
    expect(cellToDate(d("2026-05-22"))).toBe("2026-05-22");
    expect(cellToDate(46164)).toBe("2026-05-22");
    expect(cellToDate("2026-05-22")).toBe("2026-05-22");
    expect(cellToDate("5/22/2026")).toBe("2026-05-22");
    expect(cellToDate("big")).toBeNull();
    expect(cellToDate(null)).toBeNull();
  });
});
