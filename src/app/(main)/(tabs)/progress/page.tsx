"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Loading, useData } from "@/components/DataProvider";
import { buildProgress, deltaLabel, FIXED_CORE, gymGroups, type ProgressSeries } from "@/lib/progress";
import { painTone } from "@/lib/game";
import { ChevronIcon } from "@/components/Icons";

const LINE = "#EDE65B"; // single-series charts: one hue (yellow); text stays in text inks
// Gym lines: fixed colour per gym (entity, not rank). Pair validated on #111111 (CVD ΔE 13.2, normal 21.3).
const GYM_COLOR: Record<string, string> = { MyFitness: "#5E8EF2", Ozols: "#D2629F", Other: "#A6A6A6" };

function Sparkline({ s }: { s: ProgressSeries }) {
  const groups = gymGroups(s);
  if (groups && groups.length > 0) return <GymSparkline s={s} groups={groups} />;
  const W = 120;
  const H = 40;
  const P = 6;
  const vals = s.points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const xy = s.points.map((p, i) => {
    const x = s.points.length === 1 ? W / 2 : P + (i * (W - 2 * P)) / (s.points.length - 1);
    const y = max === min ? H / 2 : H - P - ((p.value - min) / span) * (H - 2 * P);
    return [x, y] as const;
  });
  const last = xy[xy.length - 1];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      role="img"
      aria-label={`${s.name}: ${s.points.map((p) => p.label).join(", ")}`}
      className="shrink-0"
    >
      <line x1={0} x2={W} y1={H - 1} y2={H - 1} stroke="#2e2e2e" strokeWidth={1} />
      {xy.length > 1 && (
        <polyline
          points={xy.map(([x, y]) => `${x},${y}`).join(" ")}
          fill="none"
          stroke={LINE}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      <circle cx={last[0]} cy={last[1]} r={4} fill={LINE} stroke="#111111" strokeWidth={2} />
    </svg>
  );
}

/** Two gyms on one chart. Pins differ per gym, so each line is indexed to its own first session (= 100%). */
function GymSparkline({ s, groups }: { s: ProgressSeries; groups: { gym: string; points: ProgressSeries["points"] }[] }) {
  const W = 120;
  const H = 40;
  const P = 6;
  const order = s.points.map((p) => p.workoutId); // shared time axis: session order
  const xOf = (id: string) =>
    order.length === 1 ? W / 2 : P + (order.indexOf(id) * (W - 2 * P)) / (order.length - 1);
  const indexed = groups.map((g) => ({
    gym: g.gym,
    pts: g.points.map((p) => ({ id: p.workoutId, v: (p.value / g.points[0].value) * 100 })),
  }));
  const all = indexed.flatMap((g) => g.pts.map((p) => p.v));
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;
  const yOf = (v: number) => (max === min ? H / 2 : H - P - ((v - min) / span) * (H - 2 * P));
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      role="img"
      aria-label={`${s.name}: ${groups.map((g) => `${g.gym} ${g.points.map((p) => p.label).join(", ")}`).join("; ")}`}
      className="shrink-0"
    >
      <line x1={0} x2={W} y1={H - 1} y2={H - 1} stroke="#2e2e2e" strokeWidth={1} />
      {indexed.map((g) => {
        const c = GYM_COLOR[g.gym] ?? GYM_COLOR.Other;
        const pts = g.pts.map((p) => [xOf(p.id), yOf(p.v)] as const);
        const last = pts[pts.length - 1];
        return (
          <g key={g.gym}>
            {pts.length > 1 && (
              <polyline
                points={pts.map(([x, y]) => `${x},${y}`).join(" ")}
                fill="none"
                stroke={c}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            <circle cx={last[0]} cy={last[1]} r={4} fill={c} stroke="#111111" strokeWidth={2} />
          </g>
        );
      })}
    </svg>
  );
}

function Row({ s }: { s: ProgressSeries }) {
  const [open, setOpen] = useState(false);
  const last = s.points[s.points.length - 1];
  const delta = deltaLabel(s);
  const groups = gymGroups(s);
  const up = groups
    ? groups.some((g) => g.points.length > 1 && g.points[g.points.length - 1].value > g.points[0].value)
    : s.points.length > 1 && last.value > s.points[0].value;
  return (
    <div className="rounded-2xl border border-line bg-card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full flex-col gap-1 px-4 py-3 text-left"
      >
        <span className="flex w-full items-start gap-2">
          <span className="flex-1 text-[15px] font-medium leading-snug">{s.name}</span>
          <ChevronIcon size={18} className={`mt-0.5 shrink-0 text-muted transition-transform ${open ? "rotate-90" : ""}`} />
        </span>
        <span className="flex w-full items-end gap-3">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          {groups ? (
            <span className="flex flex-col gap-0.5">
              {groups.map((g) => (
                <span key={g.gym} className="flex items-center gap-1.5 text-sm">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: GYM_COLOR[g.gym] ?? GYM_COLOR.Other }} />
                  <span className="text-muted">{g.gym}</span>
                  <span className="whitespace-nowrap font-semibold">{g.points[g.points.length - 1].label}</span>
                </span>
              ))}
            </span>
          ) : (
            <span className="font-display text-lg font-semibold">{last.label}</span>
          )}
          <span className={`text-xs ${up ? "text-green" : "text-muted"}`}>{delta}</span>
        </span>
        <Sparkline s={s} />
        </span>
      </button>
      <div className="expander" data-open={open} aria-hidden={!open} inert={!open}>
        <div>
          <table className="w-full border-t border-line text-sm">
            <caption className="sr-only">{s.name} by session</caption>
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                <th className="px-4 py-2 font-medium">Date</th>
                <th className="py-2 font-medium">Top set</th>
                {groups && <th className="py-2 font-medium">Gym</th>}
                <th className="px-4 py-2 text-right font-medium">Pain</th>
              </tr>
            </thead>
            <tbody>
              {[...s.points].reverse().map((p) => (
                <tr key={p.workoutId} className="border-t border-line/60">
                  <td className="px-4 py-2 text-muted">
                    <Link href={`/session/${p.workoutId}`} className="text-muted underline-offset-2 hover:underline">
                      {new Date(p.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    </Link>
                  </td>
                  <td className="py-2">{p.label}</td>
                  {groups && <td className="py-2 text-muted">{p.gym}</td>}
                  <td className="px-4 py-2 text-right">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${painTone(p.pain)}`}>
                      {p.pain ?? "–"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function ProgressPage() {
  const { ready, done } = useData();
  const series = useMemo(() => buildProgress(done), [done]);
  if (!ready) return <Loading />;

  const core = series.filter((s) => FIXED_CORE.some((n) => s.name.startsWith(n)));
  const rest = series.filter((s) => !core.includes(s));
  const rising = series.filter((s) => s.points.length > 1 && s.points[s.points.length - 1].value > s.points[0].value).length;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1 pt-4">
        <div className="text-[13px] uppercase tracking-wider text-muted">
          {done.length} sessions · {rising} of {series.length} lifts up
        </div>
        <h1 className="font-display text-[32px] font-bold">Progress</h1>
        <p className="text-sm text-muted">Top set per session. Tap an exercise for every session.</p>
      </header>

      {series.length === 0 && (
        <p className="rounded-2xl border border-line bg-card p-4 text-sm text-muted">Finish a session to see progress here.</p>
      )}

      {core.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Fixed core</h2>
          {core.map((s) => (
            <Row key={s.key} s={s} />
          ))}
        </section>
      )}

      {rest.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Everything else</h2>
          {rest.map((s) => (
            <Row key={s.key} s={s} />
          ))}
        </section>
      )}

      <p className="text-xs text-muted">
        Machines with pins show one line per gym. Pins aren't comparable between gyms, so each line starts at
        its own first session and shows the change from there.
      </p>

      <Link
        href="/library"
        className="flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3 text-[15px] font-medium"
      >
        Exercise library
        <ChevronIcon size={18} className="text-muted" />
      </Link>
    </div>
  );
}
