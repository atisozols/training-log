"use client";

import { useParams } from "next/navigation";
import { Loading, useData } from "@/components/DataProvider";
import { ReflectForm } from "./ReflectForm";

// Rotates by session so the same question doesn't come back every time.
const PROMPTS = [
  "What felt stronger today than a week ago?",
  "Which exercise did you want to skip, and why?",
  "Where in your body did you feel the work most today?",
  "What's one thing you'd do differently next session?",
  "What gave you energy today, in or outside the gym?",
  "If today had a one-word title, what would it be?",
  "What did you notice about your right side today, good or bad?",
];
const promptFor = (n: number | null) => PROMPTS[(n ?? 0) % PROMPTS.length];

export default function ReflectPage() {
  const { id } = useParams<{ id: string }>();
  const { ready, getWorkout } = useData();
  const workout = getWorkout(id);
  if (!workout) {
    return (
      <main className="mx-auto max-w-md px-5 pt-safe">
        {ready ? <p className="pt-10 text-muted">Session not found.</p> : <Loading />}
      </main>
    );
  }
  const minutes =
    workout.started_at && workout.completed_at
      ? Math.round((new Date(workout.completed_at).getTime() - new Date(workout.started_at).getTime()) / 60000)
      : null;
  return (
    <ReflectForm
      key={workout.id}
      workout={workout}
      reflection={workout.reflection}
      minutes={minutes}
      exerciseNames={workout.items.map((i) => i.exercise.name)}
      hasTest={workout.items.some((i) => i.with_test)}
      prompt={workout.reflection?.journal_prompt ?? promptFor(workout.session_number)}
    />
  );
}
