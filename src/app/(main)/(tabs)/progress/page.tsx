"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Loading, useData } from "@/components/DataProvider";
import { buildProgress, deltaLabel, FIXED_CORE, type ProgressSeries } from "@/lib/progress";
import { painTone } from "@/lib/game";
import { ChevronIcon } from "@/components/Icons";

const LINE = "#EDE65B"; // single series per chart: one hue (yellow), text stays in text inks

function Sparkline({ s }: { s: ProgressSeries }) {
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

function Row({ s }: { s: ProgressSeries }) {
  const [open, setOpen] = useState(false);
  const last = s.points[s.points.length - 1];
  const delta = deltaLabel(s);
  const up = s.points.length > 1 && last.value > s.points[0].value;
  return (
    <div className="rounded-2xl border border-line bg-card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[15px] font-medium">
            {s.name}
            {s.gym && <span className="text-muted"> · {s.gym}</span>}
          </span>
          <span className="font-display text-lg font-semibold">{last.label}</span>
          <span className={`text-xs ${up ? "text-green" : "text-muted"}`}>{delta}</span>
        </div>
        <Sparkline s={s} />
        <ChevronIcon size={18} className={`shrink-0 text-muted transition-transform ${open ? "rotate-90" : ""}`} />
      </button>
      <div className="expander" data-open={open} aria-hidden={!open} inert={!open}>
        <div>
          <table className="w-full border-t border-line text-sm">
            <caption className="sr-only">{s.name} by session</caption>
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                <th className="px-4 py-2 font-medium">Date</th>
                <th className="py-2 font-medium">Top set</th>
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
        Cable pins differ between gyms, so those show one row per gym.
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
