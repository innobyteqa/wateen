import { DaypartSection } from "@prisma/client";

export interface DaypartWindowConfig {
  breakfastStart: string;
  breakfastEnd: string;
  lunchStart: string;
  lunchEnd: string;
  eveningTeaStart: string;
  eveningTeaEnd: string;
  dinnerStart: string;
  dinnerEnd: string;
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = (hhmm || "00:00").split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return Math.max(0, Math.min(1439, h * 60 + m));
}

export function isMinutesInWindow(
  currentMins: number,
  startStr: string,
  endStr: string
): boolean {
  const start = parseTimeToMinutes(startStr);
  const end = parseTimeToMinutes(endStr);
  if (start === end) return true;
  if (start < end) {
    return currentMins >= start && currentMins < end;
  }
  // Overnight wrap (e.g. 19:00 to 05:00)
  return currentMins >= start || currentMins < end;
}

export function resolveDaypartForDate(
  date: Date,
  config?: Partial<DaypartWindowConfig> | null
): DaypartSection {
  const mins = date.getHours() * 60 + date.getMinutes();

  const cfg: DaypartWindowConfig = {
    breakfastStart: config?.breakfastStart || "05:00",
    breakfastEnd: config?.breakfastEnd || "11:30",
    lunchStart: config?.lunchStart || "11:30",
    lunchEnd: config?.lunchEnd || "15:30",
    eveningTeaStart: config?.eveningTeaStart || "15:30",
    eveningTeaEnd: config?.eveningTeaEnd || "19:00",
    dinnerStart: config?.dinnerStart || "19:00",
    dinnerEnd: config?.dinnerEnd || "05:00",
  };

  if (isMinutesInWindow(mins, cfg.breakfastStart, cfg.breakfastEnd)) {
    return DaypartSection.BREAKFAST;
  }
  if (isMinutesInWindow(mins, cfg.lunchStart, cfg.lunchEnd)) {
    return DaypartSection.LUNCH;
  }
  if (isMinutesInWindow(mins, cfg.eveningTeaStart, cfg.eveningTeaEnd)) {
    return DaypartSection.EVENING_TEA;
  }
  return DaypartSection.DINNER;
}
