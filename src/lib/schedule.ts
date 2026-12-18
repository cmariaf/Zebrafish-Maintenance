import { addMonths, daysBetween, type ISODate } from "./dates";

export type Outcome = "yes" | "few" | "no";
export type Stage = "adult" | "fry";
export type TankStatus = "active" | "sacrificed" | "retired";

export interface ScheduleRules {
  breedIntervalMonths: number;
  sacAgeMonths: number;
  fryMoveMonths: number;
  dueSoonDays: number;
}

export const DEFAULT_RULES: ScheduleRules = {
  breedIntervalMonths: 1,
  sacAgeMonths: 18,
  fryMoveMonths: 3,
  dueSoonDays: 7,
};

export interface TankScheduleInput {
  stage: Stage;
  status: TankStatus;
  birthDate: ISODate;
  lastBredOn: ISODate | null;
}

export type AlertKind = "breed" | "sac" | "move";
export type AlertLevel = "overdue" | "due_soon";
export type Health = "overdue" | "due_soon" | "ok" | "inactive";

export interface TankAlert {
  kind: AlertKind;
  level: AlertLevel;
  date: ISODate;
  /** Days from today to `date`; negative when overdue. */
  daysLeft: number;
}

export interface TankSchedule {
  sacDate: ISODate;
  nextBreedDate: ISODate | null;
  moveDate: ISODate | null;
  alerts: TankAlert[];
  health: Health;
}

function levelFor(date: ISODate, today: ISODate, dueSoonDays: number): AlertLevel | null {
  const daysLeft = daysBetween(today, date);
  if (daysLeft < 0) return "overdue";
  if (daysLeft <= dueSoonDays) return "due_soon";
  return null;
}

/**
 * Works out a tank's key dates and what needs doing, using the same rules as
 * the original spreadsheet:
 *   next breed = last breed + breedIntervalMonths
 *   sac        = birth + sacAgeMonths
 *   move       = birth + fryMoveMonths (fry tanks only)
 * A date counts as "due soon" within dueSoonDays, and "overdue" once it has passed.
 */
export function computeSchedule(
  tank: TankScheduleInput,
  rules: ScheduleRules,
  today: ISODate,
): TankSchedule {
  const sacDate = addMonths(tank.birthDate, rules.sacAgeMonths);
  const moveDate = tank.stage === "fry" ? addMonths(tank.birthDate, rules.fryMoveMonths) : null;
  const nextBreedDate =
    tank.stage === "adult" && tank.lastBredOn ? addMonths(tank.lastBredOn, rules.breedIntervalMonths) : null;

  if (tank.status !== "active") {
    return { sacDate, nextBreedDate: null, moveDate: null, alerts: [], health: "inactive" };
  }

  const candidates: [AlertKind, ISODate | null][] = [
    ["sac", sacDate],
    ["move", moveDate],
    ["breed", nextBreedDate],
  ];
  const alerts: TankAlert[] = [];
  for (const [kind, date] of candidates) {
    if (!date) continue;
    const level = levelFor(date, today, rules.dueSoonDays);
    if (level) alerts.push({ kind, level, date, daysLeft: daysBetween(today, date) });
  }
  alerts.sort((a, b) => a.daysLeft - b.daysLeft);

  const health: Health = alerts.some((a) => a.level === "overdue")
    ? "overdue"
    : alerts.length
      ? "due_soon"
      : "ok";
  return { sacDate, nextBreedDate, moveDate, alerts, health };
}

export const ALERT_TEXT: Record<AlertKind, { overdue: string; due_soon: string }> = {
  breed: { overdue: "Breeding overdue", due_soon: "Breeding due" },
  sac: { overdue: "Sac overdue", due_soon: "Sac due" },
  move: { overdue: "Move to adult side overdue", due_soon: "Move to adult side due" },
};

export const OUTCOME_LABEL: Record<Outcome, string> = { yes: "Yes", few: "Few", no: "No" };

export function parseOutcome(value: unknown): Outcome | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  if (v === "yes" || v === "y") return "yes";
  if (v === "few" || v === "some" || v === "little") return "few";
  if (v === "no" || v === "n" || v === "none") return "no";
  return null;
}
