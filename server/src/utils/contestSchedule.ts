import { ContestType } from "@prisma/client";
import { CONTEST_SCHEDULE, IST_OFFSET_MINS } from "../configs/contestConfig.js";

// ─── contestSchedule ─────────────────────────────────────────────────────
//
// Pure date maths for "when is the next occurrence of this contest type".
// The schedule is defined in IST (see contestConfig.ts) and India has no
// daylight saving, so IST is a fixed +05:30 offset from UTC — no timezone
// database needed. Every function takes `from` explicitly instead of
// reading the clock, which is what makes this module testable.

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const IST_OFFSET_MS = IST_OFFSET_MINS * MINUTE_MS;

interface IstParts {
  year: number;
  month: number; // 0-11
  day: number;
  weekday: number; // 0 = Sunday
}

/** The calendar date (and weekday) of an instant, as seen on an IST wall clock. */
function istParts(instant: Date): IstParts {
  const shifted = new Date(instant.getTime() + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
  };
}

/** The UTC instant at which an IST wall clock reads year-month-day hour:minute. */
function istWallClock(year: number, month: number, day: number, hour: number, minute: number): Date {
  return new Date(Date.UTC(year, month, day, hour, minute) - IST_OFFSET_MS);
}

/** Rounds `from` forward to the next occurrence of this contest type (always strictly after `from`). */
export function getNextOccurrence(type: ContestType, from: Date): Date {
  switch (type) {
    case "DAILY": {
      const { hour, minute } = CONTEST_SCHEDULE.DAILY;
      const today = istParts(from);
      const candidate = istWallClock(today.year, today.month, today.day, hour, minute);
      return candidate > from ? candidate : new Date(candidate.getTime() + DAY_MS);
    }
    case "WEEKLY": {
      const { weekday, hour, minute } = CONTEST_SCHEDULE.WEEKLY;
      const today = istParts(from);
      const daysAhead = (weekday - today.weekday + 7) % 7;
      const candidate = istWallClock(today.year, today.month, today.day + daysAhead, hour, minute);
      return candidate > from ? candidate : new Date(candidate.getTime() + 7 * DAY_MS);
    }
    case "BIWEEKLY": {
      const { hour, minute, anchorIstDate } = CONTEST_SCHEDULE.BIWEEKLY;
      const [anchorYear, anchorMonth, anchorDay] = anchorIstDate.split("-").map(Number);
      const anchor = istWallClock(anchorYear, anchorMonth - 1, anchorDay, hour, minute);
      const periodMs = 14 * DAY_MS;
      const periodsElapsed = Math.floor((from.getTime() - anchor.getTime()) / periodMs);
      return new Date(anchor.getTime() + (periodsElapsed + 1) * periodMs);
    }
    case "MONTHLY": {
      const { weekday, hour, minute } = CONTEST_SCHEDULE.MONTHLY;
      const firstMatchingDay = (year: number, month: number): Date => {
        // Weekday of the 1st, then the offset to the first `weekday` of the month.
        const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
        const day = 1 + ((weekday - firstWeekday + 7) % 7);
        return istWallClock(year, month, day, hour, minute);
      };
      const today = istParts(from);
      const thisMonth = firstMatchingDay(today.year, today.month);
      return thisMonth > from ? thisMonth : firstMatchingDay(today.year, today.month + 1);
    }
  }
}

/** `daily-2026-10-13` — the IST calendar date of the start, so the slug matches what users see. */
export function slugFor(type: ContestType, startTime: Date): string {
  const { year, month, day } = istParts(startTime);
  const mm = String(month + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${type.toLowerCase()}-${year}-${mm}-${dd}`;
}

export function titleFor(type: ContestType, startTime: Date, sequenceNumber: number): string {
  const typeLabel = type.charAt(0) + type.slice(1).toLowerCase();
  if (type === "DAILY") {
    return `Daily Challenge #${sequenceNumber}`;
  }
  if (type === "MONTHLY") {
    const monthLabel = startTime.toLocaleString("en-US", { month: "long", timeZone: "Asia/Kolkata" });
    return `Monthly Championship — ${monthLabel}`;
  }
  return `${typeLabel} Contest ${sequenceNumber}`;
}
