import type { BodyDay, BodySettings, Fast, ProteinEntry } from "./types";
import type { WorkoutFull } from "@/components/DataProvider";

/** YYYY-MM-DD in the phone's own time zone. */
export const localDay = (d: Date = new Date()) => d.toLocaleDateString("sv-SE");

const DAY = 86_400_000;
const dayMs = (day: string) => new Date(`${day}T12:00:00`).getTime();

export const hoursBetween = (a: string, b: string | number) =>
  ((typeof b === "number" ? b : new Date(b).getTime()) - new Date(a).getTime()) / 3_600_000;

export const fastHours = (f: Fast, now = Date.now()) => hoursBetween(f.started_at, f.ended_at ?? now);

export function fmtDuration(h: number) {
  const m = Math.max(0, Math.floor(h * 60));
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

/** Rough stages, Zero-style. Approximate: bodies differ. */
export function fastStage(h: number) {
  if (h < 4) return "Digesting";
  if (h < 12) return "Blood sugar settling";
  if (h < 16) return "Fat burning ramps up";
  if (h < 24) return "Deeper fat burning";
  return "Long fast";
}

/** Weigh-ins with a 7-day trailing average. Daily weight swings on water and salt; the average is the signal. */
export function weightTrend(days: BodyDay[]) {
  const ins = days.filter((d) => d.weight_kg != null).map((d) => ({ day: d.day, kg: d.weight_kg as number }));
  return ins.map((d) => {
    const t = dayMs(d.day);
    const win = ins.filter((x) => dayMs(x.day) <= t && dayMs(x.day) > t - 7 * DAY);
    return { ...d, avg: win.reduce((a, b) => a + b.kg, 0) / win.length };
  });
}

export type Goal = {
  current: number | null;
  start: number | null;
  target: number | null;
  targetDate: string;
  needPerWeek: number | null; // kg/week still needed to hit the target on time
  pacePerWeek: number | null; // kg/week actually moving over the last ~14 days (negative = losing)
  status: "no-data" | "on-track" | "behind" | "too-fast" | "reached";
  proteinG: number | null;
};

export function goalStatus(days: BodyDay[], s: BodySettings | null): Goal {
  const trend = weightTrend(days);
  const last = trend[trend.length - 1];
  const current = last ? Math.round(last.avg * 10) / 10 : null;
  const start = s?.start_weight_kg ?? trend[0]?.kg ?? null;
  const target = s?.target_weight_kg ?? (start != null ? start - (s?.target_loss_kg ?? 6) : null);
  const targetDate = s?.target_date ?? "2027-03-01";
  const weeksLeft = Math.max(0.5, (dayMs(targetDate) - Date.now()) / (7 * DAY));
  const needPerWeek = current != null && target != null ? (current - target) / weeksLeft : null;

  let pacePerWeek: number | null = null;
  if (last) {
    const ref = [...trend].reverse().find((x) => dayMs(last.day) - dayMs(x.day) >= 10 * DAY);
    if (ref) pacePerWeek = ((last.avg - ref.avg) / ((dayMs(last.day) - dayMs(ref.day)) / DAY)) * 7;
  }

  let status: Goal["status"] = "no-data";
  if (current != null && target != null && current <= target) status = "reached";
  else if (pacePerWeek != null && needPerWeek != null) {
    // losing more than ~1% of body weight a week eats into strength
    if (current != null && -pacePerWeek > current * 0.01) status = "too-fast";
    else status = -pacePerWeek >= needPerWeek * 0.8 ? "on-track" : "behind";
  }
  const proteinBase = current ?? start;
  const proteinG = proteinBase ? Math.round((proteinBase * (s?.protein_g_per_kg ?? 1.8)) / 5) * 5 : null;
  return { current, start, target, targetDate, needPerWeek, pacePerWeek, status, proteinG };
}

/** Monday of the week a date falls in, as YYYY-MM-DD. */
function weekOf(ms: number) {
  const d = new Date(ms);
  const wd = (d.getDay() + 6) % 7;
  return localDay(new Date(ms - wd * DAY));
}

export type WeekRow = {
  week: string;
  fasts: number;
  fastsHit: number;
  fastHours: number;
  avgKg: number | null;
  deltaKg: number | null;
  sessions: number;
  avgPain: number | null;
  proteinDays: number;
};

/** Grams per day. */
export function proteinByDay(entries: ProteinEntry[]) {
  const m = new Map<string, number>();
  for (const e of entries) m.set(e.day, (m.get(e.day) ?? 0) + e.grams);
  return m;
}

export function weeklyRows(
  fasts: Fast[],
  days: BodyDay[],
  workouts: WorkoutFull[],
  count = 8,
  protein: ProteinEntry[] = [],
  proteinTarget: number | null = null,
): WeekRow[] {
  const grams = proteinByDay(protein);
  const hitDays = new Set<string>([
    ...days.filter((d) => d.protein_hit).map((d) => d.day),
    ...(proteinTarget ? [...grams].filter(([, g]) => g >= proteinTarget).map(([d]) => d) : []),
  ]);
  const thisWeek = weekOf(Date.now());
  const weeks = Array.from({ length: count }, (_, i) => weekOf(dayMs(thisWeek) - i * 7 * DAY));
  const rows = weeks.map((week) => {
    const f = fasts.filter((x) => x.ended_at && weekOf(new Date(x.started_at).getTime()) === week);
    const kg = days.filter((d) => d.weight_kg != null && weekOf(dayMs(d.day)) === week).map((d) => d.weight_kg as number);
    const w = workouts.filter((x) => x.status === "done" && x.completed_at && weekOf(new Date(x.completed_at).getTime()) === week);
    const pains = w.map((x) => x.reflection?.pain_during).filter((p): p is number => p != null);
    return {
      week,
      fasts: f.length,
      fastsHit: f.filter((x) => fastHours(x) >= x.goal_hours - 0.25).length,
      fastHours: f.reduce((a, x) => a + fastHours(x), 0),
      avgKg: kg.length ? kg.reduce((a, b) => a + b, 0) / kg.length : null,
      deltaKg: null as number | null,
      sessions: w.length,
      avgPain: pains.length ? pains.reduce((a, b) => a + b, 0) / pains.length : null,
      proteinDays: [...hitDays].filter((d) => weekOf(dayMs(d)) === week).length,
    };
  });
  rows.forEach((r, i) => {
    const prev = rows[i + 1];
    if (r.avgKg != null && prev?.avgKg != null) r.deltaKg = r.avgKg - prev.avgKg;
  });
  return rows;
}

/** Only says something once there's enough on both sides to compare. */
export function fastingInsight(rows: WeekRow[], threshold = 5) {
  const usable = rows.filter((r) => r.deltaKg != null);
  const hi = usable.filter((r) => r.fastsHit >= threshold);
  const lo = usable.filter((r) => r.fastsHit < threshold);
  if (hi.length < 2 || lo.length < 2) {
    const need = Math.max(0, 4 - usable.length);
    return need > 0
      ? `Needs ${need} more week${need === 1 ? "" : "s"} of weigh-ins before fasting and weight can be compared.`
      : `Needs at least 2 weeks with ${threshold}+ fasts and 2 with fewer to compare.`;
  }
  const mean = (xs: WeekRow[]) => xs.reduce((a, r) => a + (r.deltaKg as number), 0) / xs.length;
  const f = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(2)} kg`;
  return `Weeks with ${threshold}+ fasts on target: ${f(mean(hi))}/week (${hi.length} weeks). Other weeks: ${f(mean(lo))}/week (${lo.length} weeks).`;
}

export const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export const fromLocalInput = (v: string) => new Date(v).toISOString();
