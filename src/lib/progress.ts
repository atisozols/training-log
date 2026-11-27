import type { WorkoutFull } from "@/components/DataProvider";

export type ProgressPoint = {
  workoutId: string;
  date: string;
  value: number;
  label: string;
  pain: number | null;
};

export type ProgressSeries = {
  key: string;
  name: string;
  gym: string | null;
  block: string;
  unit: string;
  points: ProgressPoint[];
};

const SKIP = new Set(["Bike (easy)"]);
const FIXED = ["Adductor squeeze", "Hip thrust", "Cable hip abduction"];

function num(v: string | null | undefined) {
  if (!v) return null;
  const m = String(v).match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

/** One point per exercise per finished session: the top set, in that exercise's own unit. */
export function buildProgress(done: WorkoutFull[]): ProgressSeries[] {
  const map = new Map<string, ProgressSeries & { _bw: { added: number; reps: number }[] }>();
  const chronological = [...done].sort((a, b) => (a.completed_at ?? "").localeCompare(b.completed_at ?? ""));

  for (const w of chronological) {
    for (const it of w.items) {
      const logs = it.set_logs.filter((s) => s.reps != null || s.duration_s != null || s.weight_kg != null || s.band);
      if (!logs.length || SKIP.has(it.exercise.name)) continue;
      const lt = it.exercise.load_type ?? "weight";
      const timeBased = !it.reps && !!it.duration_s;
      const pain = logs.reduce<number | null>((m, s) => (s.pain == null ? m : Math.max(m ?? 0, s.pain)), null);
      const key = lt === "stack" ? `${it.exercise.name}|${w.gym ?? "?"}` : it.exercise.name;
      let point: Omit<ProgressPoint, "workoutId" | "date" | "pain"> | null = null;
      let unit = "";
      let bw: { added: number; reps: number } | null = null;

      if (timeBased || lt === "time") {
        const v = Math.max(...logs.map((s) => s.duration_s ?? 0));
        if (!v) continue;
        point = { value: v, label: `${v} s` };
        unit = "s";
      } else if (lt === "stack") {
        const sets = logs.map((s) => ({ pin: num(s.band), reps: s.reps ?? 0 })).filter((s) => s.pin != null);
        if (!sets.length) continue;
        const top = Math.max(...sets.map((s) => s.pin!));
        const reps = Math.max(...sets.filter((s) => s.pin === top).map((s) => s.reps));
        point = { value: top, label: `pin ${top} × ${reps}` };
        unit = "pin";
      } else if (lt === "bodyweight") {
        const added = Math.max(0, ...logs.map((s) => s.weight_kg ?? 0));
        const reps = Math.max(0, ...logs.filter((s) => (s.weight_kg ?? 0) === added).map((s) => s.reps ?? 0));
        bw = { added, reps };
        point = { value: 0, label: added > 0 ? `+${added} kg × ${reps}` : `BW × ${reps}` };
        unit = "bw";
      } else if (lt === "band") {
        const reps = Math.max(0, ...logs.map((s) => s.reps ?? 0));
        const band = logs.find((s) => s.band)?.band ?? "band";
        point = { value: reps, label: `${band} × ${reps}` };
        unit = "reps";
      } else {
        const withKg = logs.filter((s) => s.weight_kg != null);
        if (!withKg.length) continue;
        const top = Math.max(...withKg.map((s) => Number(s.weight_kg)));
        const reps = Math.max(0, ...withKg.filter((s) => Number(s.weight_kg) === top).map((s) => s.reps ?? 0));
        point = { value: top, label: `${top} kg × ${reps}` };
        unit = "kg";
      }

      if (!map.has(key)) {
        map.set(key, {
          key,
          name: it.exercise.name,
          gym: lt === "stack" ? w.gym ?? null : null,
          block: it.block,
          unit,
          points: [],
          _bw: [],
        });
      }
      const s = map.get(key)!;
      s.points.push({ ...point!, workoutId: w.id, date: w.completed_at ?? "", pain });
      if (bw) s._bw.push(bw);
    }
  }

  // Bodyweight lifts: chart added kg once any is used, otherwise reps
  for (const s of map.values()) {
    if (s.unit !== "bw") continue;
    const anyAdded = s._bw.some((b) => b.added > 0);
    s.points.forEach((p, i) => (p.value = anyAdded ? s._bw[i].added : s._bw[i].reps));
    s.unit = anyAdded ? "+kg" : "reps";
  }

  const rank = (s: ProgressSeries) => {
    const f = FIXED.findIndex((n) => s.name.startsWith(n));
    return f >= 0 ? f : 10 + (s.block === "strength" ? 0 : s.block === "upper" ? 1 : 2);
  };
  return [...map.values()]
    .map(({ _bw, ...s }) => s)
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

export function deltaLabel(s: ProgressSeries) {
  const first = s.points[0];
  const last = s.points[s.points.length - 1];
  if (!first || !last || s.points.length < 2) return "First session";
  const d = Math.round((last.value - first.value) * 10) / 10;
  if (d === 0) return "Holding steady";
  const u = s.unit === "s" ? " s" : s.unit === "kg" || s.unit === "+kg" ? " kg" : s.unit === "pin" ? " pins" : " reps";
  return `${d > 0 ? "+" : ""}${d}${u} since ${new Date(first.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
}

export const FIXED_CORE = FIXED;
