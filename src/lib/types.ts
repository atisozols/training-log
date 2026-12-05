export type Program = {
  id: string;
  name: string;
  goal: string | null;
  start_date: string | null;
  target_date: string | null;
  status: string;
  notes: string | null;
  principles: string | null;
};

export type Phase = {
  id: string;
  program_id: string;
  position: number;
  name: string;
  focus: string | null;
  progression_criteria: string | null;
  started_on: string | null;
  completed_on: string | null;
};

export type Exercise = {
  id: string;
  name: string;
  category: string | null;
  cues: string | null;
  status: "allowed" | "avoid" | "progressing" | string;
  status_note: string | null;
  load_type?: "weight" | "bodyweight" | "band" | "time" | string;
};

export type SetLog = {
  id: string;
  workout_exercise_id: string;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  duration_s: number | null;
  pain: number | null;
  band?: string | null;
};

export type WorkoutExercise = {
  id: string;
  workout_id: string;
  block: string;
  position: number;
  sets: number | null;
  reps: string | null;
  duration_s: number | null;
  rest_s: number | null;
  intensity: string | null;
  notes: string | null;
  completed_at: string | null;
  with_test?: boolean;
  exercise: Exercise;
  set_logs: SetLog[];
};

export type Reflection = {
  id: string;
  workout_id: string;
  pain_during: number | null;
  pain_during_where: string | null;
  pain_next_morning: number | null;
  squeeze_effort: number | null;
  squeeze_pain: number | null;
  energy: number | null;
  journal_prompt: string | null;
  journal: string | null;
  coach_notes: string | null;
  created_at: string;
};

export type Workout = {
  id: string;
  program_id: string | null;
  phase_id: string | null;
  session_number: number | null;
  title: string;
  status: "planned" | "done" | "skipped" | string;
  scheduled_date: string | null;
  started_at: string | null;
  completed_at: string | null;
  est_duration_min: number | null;
  rules: string | null;
  notes: string | null;
  is_favorite: boolean;
  rating: number | null;
  gym?: string | null;
};
export const GYMS = ["MyFitness", "Ozols"] as const;

export type Fast = {
  id: string;
  started_at: string;
  ended_at: string | null;
  goal_hours: number;
  feeling: number | null;
  note: string | null;
};
export type BodyDay = { day: string; weight_kg: number | null; protein_hit: boolean | null };
export type BodySettings = {
  start_weight_kg: number | null;
  target_weight_kg: number | null;
  target_loss_kg: number;
  target_date: string;
  fast_goal_hours: number;
  protein_g_per_kg: number;
};
export type ProteinEntry = { id: string; day: string; grams: number; logged_at: string };
