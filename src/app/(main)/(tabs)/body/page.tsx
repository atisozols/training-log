"use client";

import { useEffect, useMemo, useState } from "react";
import { Loading, useData } from "@/components/DataProvider";
import {
  fastHours,
  fastStage,
  fastingInsight,
  fmtDuration,
  fromLocalInput,
  goalStatus,
  localDay,
  toLocalInput,
  weeklyRows,
  weightTrend,
  type Goal,
} from "@/lib/body";
import type { BodySettings, Fast } from "@/lib/types";
import { CheckIcon } from "@/components/Icons";

const YELLOW = "#EDE65B";
const GREEN = "#6BD66B";
const inputCls =
  "min-h-11 w-full rounded-[10px] border border-line bg-card2 px-3 text-base text-white outline-none placeholder:text-[#808080] focus:border-white";

export default function BodyPage() {
  const { ready, fasts, bodyDays, bodySettings, nextWorkout } = useData();
  const goal = useMemo(() => goalStatus(bodyDays, bodySettings), [bodyDays, bodySettings]);
  if (!ready) return <Loading />;
  const today = localDay();
  const trainingToday = nextWorkout?.scheduled_date === today;

  return (
    <div className="flex flex-col gap-3.5">
      <header className="flex flex-col gap-1 pt-4">
        <div className="text-[13px] uppercase tracking-wider text-muted">
          {goal.target != null ? `Goal ${goal.target.toFixed(1)} kg by ${byDate(goal.targetDate)}` : "Lose 6 kg, keep the strength"}
        </div>
        <h1 className="font-display text-[32px] font-bold">Body</h1>
      </header>

      <FastCard fasts={fasts} defaultGoal={bodySettings?.fast_goal_hours ?? 16} trainingToday={trainingToday} />
      <WeightCard goal={goal} />
      <ProteinCard goal={goal} />
      <WeeksCard />
      <FastHistory fasts={fasts} />
      <SettingsCard settings={bodySettings} goal={goal} />
      <p className="px-1 pb-2 text-xs text-muted">Fasting stages are rough guides, not measurements.</p>
    </div>
  );
}

const byDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

/* ---------------- Fasting ---------------- */

function useNow(ms: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function Ring({ pct, color }: { pct: number; color: string }) {
  const r = 88;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" aria-hidden="true">
      <circle cx="100" cy="100" r={r} fill="none" stroke="#2e2e2e" strokeWidth="12" />
      <circle
        cx="100"
        cy="100"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - Math.min(1, pct))}
        style={{ transition: "stroke-dashoffset 600ms var(--ease-out)" }}
      />
    </svg>
  );
}

function FastCard({ fasts, defaultGoal, trainingToday }: { fasts: Fast[]; defaultGoal: number; trainingToday: boolean }) {
  const { actions } = useData();
  const open = fasts.find((f) => !f.ended_at) ?? null;
  const now = useNow(open ? 1000 : 60000);
  const [goalH, setGoalH] = useState(defaultGoal);
  const [earlier, setEarlier] = useState(false);
  const [startInput, setStartInput] = useState("");
  const lastEnded = fasts.find((f) => f.ended_at) ?? null;
  const askFeeling =
    !open && lastEnded && lastEnded.feeling == null && now - new Date(lastEnded.ended_at!).getTime() < 18 * 3_600_000;

  if (open) {
    const h = fastHours(open, now);
    const pct = h / open.goal_hours;
    const reached = pct >= 1;
    const endsAt = new Date(new Date(open.started_at).getTime() + open.goal_hours * 3_600_000);
    const secs = Math.floor((now - new Date(open.started_at).getTime()) / 1000);
    const hms = `${Math.floor(secs / 3600)}:${String(Math.floor((secs % 3600) / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
    return (
      <section className="flex flex-col items-center gap-3 rounded-3xl border border-line bg-card p-5">
        <div className="self-start text-[13px] font-semibold text-muted">Fasting · goal {open.goal_hours} h</div>
        <div className="relative h-56 w-56">
          <Ring pct={pct} color={reached ? GREEN : YELLOW} />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
            <div className="font-display text-[34px] font-bold tabular-nums leading-none">{hms}</div>
            <div className="text-sm text-muted">{fastStage(h)}</div>
            <div className="text-xs text-muted">
              {reached ? "Goal reached" : `Goal at ${endsAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`}
            </div>
          </div>
        </div>
        {trainingToday && (
          <p className="w-full rounded-xl bg-card2 px-3 py-2 text-[13px] text-muted">
            Training today: break the fast within about 2 hours after the session, with protein.
          </p>
        )}
        <button
          type="button"
          onClick={() => actions.endFast(open.id)}
          className={`press min-h-12 w-full rounded-full text-[15px] font-semibold text-ink ${reached ? "bg-green" : "bg-white"}`}
        >
          {reached ? "End fast" : `End early (${fmtDuration(h)})`}
        </button>
        <label className="flex w-full min-w-0 flex-col gap-1 text-xs text-muted">
          Started at
          <input
            type="datetime-local"
            defaultValue={toLocalInput(open.started_at)}
            max={toLocalInput(new Date().toISOString())}
            onBlur={(e) => e.target.value && actions.updateFast(open.id, { started_at: fromLocalInput(e.target.value) })}
            className={inputCls}
          />
        </label>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-line bg-card p-5">
      {askFeeling && lastEnded && (
        <div className="flex flex-col gap-2 rounded-2xl bg-card2 p-3">
          <div className="text-sm">
            Last fast: <span className="font-semibold">{fmtDuration(fastHours(lastEnded))}</span>. How did it feel?
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => actions.updateFast(lastEnded.id, { feeling: v })}
                className="press min-h-11 rounded-[10px] border border-line text-sm"
                aria-label={`Feeling ${v} of 5`}
              >
                {["Rough", "Meh", "OK", "Good", "Great"][v - 1]}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-xl font-semibold">Start a fast</h2>
        <span className="text-xs text-muted">{lastEnded ? `last one ended ${ago(lastEnded.ended_at!, now)}` : ""}</span>
      </div>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Fast length">
        {[14, 16, 18].map((g) => (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={goalH === g}
            onClick={() => setGoalH(g)}
            className={`press min-h-11 rounded-full text-sm font-semibold ${
              goalH === g ? "bg-white text-ink" : "border border-line text-white"
            }`}
          >
            {g}:{24 - g}
          </button>
        ))}
      </div>
      {earlier && (
        <label className="flex min-w-0 flex-col gap-1 text-xs text-muted">
          Last bite was at
          <input
            type="datetime-local"
            value={startInput}
            max={toLocalInput(new Date().toISOString())}
            onChange={(e) => setStartInput(e.target.value)}
            className={inputCls}
          />
        </label>
      )}
      <button
        type="button"
        onClick={() => actions.startFast(goalH, earlier && startInput ? fromLocalInput(startInput) : undefined)}
        className="press min-h-12 rounded-full bg-yellow text-[15px] font-semibold text-ink"
      >
        {earlier && startInput ? "Start from that time" : "Start fast now"}
      </button>
      {!earlier && (
        <button
          type="button"
          onClick={() => {
            setEarlier(true);
            setStartInput(toLocalInput(new Date(Date.now() - 2 * 3_600_000).toISOString()));
          }}
          className="min-h-11 text-sm text-muted underline underline-offset-4"
        >
          Already stopped eating earlier?
        </button>
      )}
    </section>
  );
}

function ago(iso: string, now: number) {
  const h = (now - new Date(iso).getTime()) / 3_600_000;
  return h < 1 ? "just now" : h < 24 ? `${Math.floor(h)} h ago` : `${Math.floor(h / 24)} d ago`;
}

function FastHistory({ fasts }: { fasts: Fast[] }) {
  const { actions } = useData();
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const allEnded = fasts.filter((f) => f.ended_at);
  const ended = allEnded.slice(0, all ? 30 : 5);
  if (!ended.length) return null;
  return (
    <section className="flex flex-col gap-1 rounded-3xl border border-line bg-card p-5">
      <h2 className="mb-1 font-display text-xl font-semibold">Recent fasts</h2>
      {ended.map((f) => {
        const h = fastHours(f);
        const hit = h >= f.goal_hours - 0.25;
        const isOpen = open === f.id;
        return (
          <div key={f.id} className="border-t border-line first:border-t-0">
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : f.id)}
              aria-expanded={isOpen}
              className="flex min-h-11 w-full items-center gap-3 py-1 text-left text-sm"
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${hit ? "bg-green text-ink" : "border border-[#3a3a3a]"}`}
              >
                {hit && <CheckIcon size={12} />}
                <span className="sr-only">{hit ? "Goal reached" : "Short of goal"}</span>
              </span>
              <span className="flex-1 text-muted">
                {new Date(f.started_at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}
              </span>
              <span className="font-semibold tabular-nums">{fmtDuration(h)}</span>
              <span className="w-10 text-right text-xs text-muted">/ {f.goal_hours} h</span>
            </button>
            {isOpen && (
              <div className="grid grid-cols-2 gap-2 pb-3">
                <label className="flex min-w-0 flex-col gap-1 text-xs text-muted">
                  Start
                  <input
                    type="datetime-local"
                    defaultValue={toLocalInput(f.started_at)}
                    onBlur={(e) => e.target.value && actions.updateFast(f.id, { started_at: fromLocalInput(e.target.value) })}
                    className={inputCls}
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1 text-xs text-muted">
                  End
                  <input
                    type="datetime-local"
                    defaultValue={toLocalInput(f.ended_at!)}
                    onBlur={(e) => e.target.value && actions.updateFast(f.id, { ended_at: fromLocalInput(e.target.value) })}
                    className={inputCls}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Delete this fast?")) actions.deleteFast(f.id);
                  }}
                  className="col-span-2 min-h-11 text-sm text-pink"
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        );
      })}
      {allEnded.length > 5 && (
        <button type="button" onClick={() => setAll((a) => !a)} className="min-h-11 text-sm text-muted">
          {all ? "Show fewer" : `Show all ${Math.min(allEnded.length, 30)}`}
        </button>
      )}
    </section>
  );
}

/* ---------------- Weight ---------------- */

function WeightCard({ goal }: { goal: Goal }) {
  const { bodyDays, actions } = useData();
  const today = localDay();
  const todayRow = bodyDays.find((d) => d.day === today);
  const [val, setVal] = useState(todayRow?.weight_kg?.toString() ?? "");
  const [saved, setSaved] = useState(false);
  const commit = () => {
    const n = Number(val.replace(",", "."));
    const kg = val.trim() === "" ? null : Number.isFinite(n) && n > 30 && n < 250 ? Math.round(n * 10) / 10 : undefined;
    if (kg === undefined || kg === (todayRow?.weight_kg ?? null)) return;
    actions.saveWeight(today, kg);
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  };
  const statusText: Record<Goal["status"], string> = {
    "no-data": "Weigh in each morning. The trend appears after about 10 days.",
    "on-track": "On track",
    behind: `Behind the pace for ${byDate(goal.targetDate)}`,
    "too-fast": "Dropping fast: eat a bit more so strength keeps climbing",
    reached: "Target reached",
  };

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-line bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[13px] font-semibold text-muted">7-day average</div>
          <div className="font-display text-[34px] font-bold leading-tight tabular-nums">
            {goal.current != null ? `${goal.current.toFixed(1)}` : "—"}
            <span className="text-lg font-semibold text-muted"> kg</span>
          </div>
          <div className={`text-xs ${goal.status === "on-track" || goal.status === "reached" ? "text-green" : "text-muted"}`}>
            {statusText[goal.status]}
            {goal.pacePerWeek != null && goal.status !== "no-data"
              ? ` · ${goal.pacePerWeek > 0 ? "+" : ""}${goal.pacePerWeek.toFixed(2)} kg/week`
              : ""}
          </div>
        </div>
        <label className="flex w-28 flex-col gap-1 text-xs text-muted">
          Today
          <input
            inputMode="decimal"
            value={val}
            placeholder="kg"
            onChange={(e) => setVal(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            className={`${inputCls} text-center font-semibold`}
            aria-label="Today's weight in kg"
          />
          <span className={`text-center text-green transition-opacity ${saved ? "opacity-100" : "opacity-0"}`}>Saved</span>
        </label>
      </div>
      <WeightChart goal={goal} />
      {goal.needPerWeek != null && goal.status !== "reached" && (
        <p className="text-xs text-muted">
          Needs {goal.needPerWeek.toFixed(2)} kg/week to reach {goal.target?.toFixed(1)} kg by {byDate(goal.targetDate)}. Up to about{" "}
          {((goal.current ?? 80) * 0.01).toFixed(1)} kg/week still lets strength climb.
        </p>
      )}
    </section>
  );
}

function WeightChart({ goal }: { goal: Goal }) {
  const { bodyDays } = useData();
  const pts = weightTrend(bodyDays).slice(-60);
  if (pts.length < 2) return null;
  const W = 320;
  const H = 120;
  const P = 8;
  const vals = [...pts.flatMap((p) => [p.kg, p.avg]), ...(goal.target != null ? [goal.target] : [])];
  const min = Math.min(...vals) - 0.3;
  const max = Math.max(...vals) + 0.3;
  const t0 = new Date(pts[0].day).getTime();
  const t1 = new Date(pts[pts.length - 1].day).getTime();
  const x = (day: string) => P + ((new Date(day).getTime() - t0) / Math.max(1, t1 - t0)) * (W - 2 * P);
  const y = (v: number) => H - P - ((v - min) / (max - min)) * (H - 2 * P);
  const last = pts[pts.length - 1];
  return (
    <figure className="flex flex-col gap-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Weight, last ${pts.length} weigh-ins. Latest 7-day average ${last.avg.toFixed(1)} kg.`}>
        {goal.target != null && goal.target > min && (
          <>
            <line x1={0} x2={W} y1={y(goal.target)} y2={y(goal.target)} stroke="#5a5a5a" strokeDasharray="4 4" />
            <text x={W - 2} y={y(goal.target) - 4} textAnchor="end" fontSize="10" fill="#a6a6a6">
              target {goal.target.toFixed(1)}
            </text>
          </>
        )}
        {pts.map((p) => (
          <circle key={p.day} cx={x(p.day)} cy={y(p.kg)} r={2.5} fill="#a6a6a6" opacity={0.6} />
        ))}
        <polyline
          points={pts.map((p) => `${x(p.day)},${y(p.avg)}`).join(" ")}
          fill="none"
          stroke={YELLOW}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle cx={x(last.day)} cy={y(last.avg)} r={4} fill={YELLOW} stroke="#111111" strokeWidth={2} />
      </svg>
      <div className="flex justify-between text-[11px] tabular-nums text-muted">
        <span>{new Date(`${pts[0].day}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
        <span>{new Date(`${last.day}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
      </div>
      <figcaption className="flex items-center gap-3 text-[11px] text-muted">
        <span className="flex items-center gap-1">
          <span className="h-0.5 w-3 rounded bg-yellow" /> 7-day average
        </span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-muted" /> weigh-ins
        </span>
      </figcaption>
    </figure>
  );
}

/* ---------------- Protein ---------------- */

function ProteinCard({ goal }: { goal: Goal }) {
  const { protein, actions } = useData();
  const today = localDay();
  const entries = protein.filter((p) => p.day === today);
  const total = entries.reduce((a, p) => a + p.grams, 0);
  const target = goal.proteinG;
  const reached = target != null && total >= target;
  const [custom, setCustom] = useState("");
  const addCustom = () => {
    const g = Number(custom.replace(",", "."));
    if (Number.isFinite(g) && g > 0 && g <= 300) actions.addProtein(today, Math.round(g));
    setCustom("");
  };
  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-line bg-card p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-xl font-semibold">Protein today</h2>
        <span className={`text-sm tabular-nums ${reached ? "font-semibold text-green" : "text-muted"}`}>
          <span className={reached ? "" : "font-semibold text-white"}>{Math.round(total)}</span>
          {target ? ` / ${target} g` : " g"}
        </span>
      </div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-label="Protein today"
        aria-valuemin={0}
        aria-valuemax={target ?? 100}
        aria-valuenow={Math.round(total)}
      >
        <div
          className={`h-full rounded-full ${reached ? "bg-green" : "bg-yellow"}`}
          style={{ width: `${target ? Math.min(100, (total / target) * 100) : 0}%`, transition: "width 400ms var(--ease-out)" }}
        />
      </div>
      <div className="text-xs text-muted">
        {!target
          ? "The target appears after your first weigh-in."
          : reached
            ? "Goal reached. Keeps the muscle while the fat goes."
            : `${Math.round(target - total)} g to go. Keeps the muscle while the fat goes.`}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[10, 20, 30, 40].map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => actions.addProtein(today, g)}
            className="press min-h-11 rounded-full border border-line text-sm font-semibold"
            aria-label={`Add ${g} grams of protein`}
          >
            +{g}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          addCustom();
        }}
      >
        <input
          inputMode="numeric"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="Other amount, g"
          aria-label="Protein in grams"
          enterKeyHint="done"
          className={`${inputCls} flex-1`}
        />
        <button
          type="submit"
          disabled={!custom.trim()}
          className="press min-h-11 rounded-full bg-white px-5 text-sm font-semibold text-ink disabled:opacity-40"
        >
          Add
        </button>
      </form>
      {entries.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {entries.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => actions.deleteProtein(p.id)}
              aria-label={`Remove ${p.grams} g added at ${new Date(p.logged_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`}
              className="press flex min-h-9 items-center gap-1.5 rounded-full bg-card2 pl-3 pr-2.5 text-[13px] tabular-nums"
            >
              {p.grams} g
              <span className="text-muted" aria-hidden="true">
                ×
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/* ---------------- Fasting × weight × training ---------------- */

function WeeksCard() {
  const { fasts, bodyDays, workouts, protein, bodySettings } = useData();
  const proteinTarget = useMemo(() => goalStatus(bodyDays, bodySettings).proteinG, [bodyDays, bodySettings]);
  const rows = useMemo(
    () => weeklyRows(fasts, bodyDays, workouts, 8, protein, proteinTarget),
    [fasts, bodyDays, workouts, protein, proteinTarget],
  );
  const shown = rows.filter((r, i) => i === 0 || r.fasts || r.avgKg != null || r.sessions).slice(0, 6);
  return (
    <section className="flex flex-col gap-2 rounded-3xl border border-line bg-card p-5">
      <h2 className="font-display text-xl font-semibold">Week by week</h2>
      <p className="text-xs text-muted">{fastingInsight(rows)}</p>
      <table className="w-full text-sm">
        <thead className="text-left text-[11px] uppercase tracking-wide text-muted">
          <tr>
            <th className="py-1.5 font-medium">Week</th>
            <th className="py-1.5 text-right font-medium">Fasts</th>
            <th className="py-1.5 text-right font-medium">Avg kg</th>
            <th className="py-1.5 text-right font-medium">Δ</th>
            <th className="py-1.5 text-right font-medium">Gym</th>
            <th className="py-1.5 text-right font-medium">Prot.</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r, i) => (
            <tr key={r.week} className="border-t border-line tabular-nums">
              <td className="py-2 text-muted">
                {i === 0 ? "This wk" : new Date(`${r.week}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              </td>
              <td className="py-2 text-right">
                {r.fasts ? (
                  <>
                    {r.fastsHit}
                    <span className="text-muted">/{r.fasts}</span>
                  </>
                ) : (
                  <span className="text-muted">—</span>
                )}
              </td>
              <td className="py-2 text-right">{r.avgKg != null ? r.avgKg.toFixed(1) : "—"}</td>
              <td className={`py-2 text-right ${r.deltaKg != null && r.deltaKg < 0 ? "text-green" : "text-muted"}`}>
                {r.deltaKg != null ? `${r.deltaKg > 0 ? "+" : ""}${r.deltaKg.toFixed(1)}` : "—"}
              </td>
              <td className="py-2 text-right">{r.sessions}</td>
              <td className="py-2 text-right">{r.proteinDays}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[11px] text-muted">Fasts = on target / finished. Gym = sessions. Prot. = days the protein goal was reached.</p>
    </section>
  );
}

/* ---------------- Settings ---------------- */

function SettingsCard({ settings, goal }: { settings: BodySettings | null; goal: Goal }) {
  const { actions } = useData();
  const [open, setOpen] = useState(false);
  if (!settings) return null;
  const field = (key: keyof BodySettings, label: string, value: string | number | null, mode: "decimal" | "date") => (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-muted">
      {label}
      <input
        type={mode === "date" ? "date" : "text"}
        inputMode={mode === "decimal" ? "decimal" : undefined}
        defaultValue={value ?? ""}
        onBlur={(e) => {
          const raw = e.target.value.trim().replace(",", ".");
          if (mode === "date") return raw && actions.saveBodySettings({ [key]: raw } as Partial<BodySettings>);
          const n = raw === "" ? null : Number(raw);
          if (n === null || Number.isFinite(n)) actions.saveBodySettings({ [key]: n } as Partial<BodySettings>);
        }}
        className={inputCls}
      />
    </label>
  );
  return (
    <section className="rounded-3xl border border-line bg-card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-12 w-full items-center justify-between px-5 text-left text-sm font-semibold"
      >
        Goal & settings
        <span className="text-muted">{open ? "Hide" : "Edit"}</span>
      </button>
      {open && (
        <div className="grid grid-cols-2 gap-2.5 px-5 pb-5">
          {field("start_weight_kg", "Start weight (kg)", settings.start_weight_kg, "decimal")}
          {field("target_weight_kg", "Target (kg)", settings.target_weight_kg ?? goal.target?.toFixed(1) ?? null, "decimal")}
          {field("target_date", "By", settings.target_date, "date")}
          {field("fast_goal_hours", "Default fast (h)", settings.fast_goal_hours, "decimal")}
          {field("protein_g_per_kg", "Protein (g per kg)", settings.protein_g_per_kg, "decimal")}
        </div>
      )}
    </section>
  );
}
