import { createClient } from "@supabase/supabase-js";

// Daily ping from Vercel Cron so the free Supabase project never hits the 7-day inactivity pause.
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  // RLS returns no rows to an anonymous caller; the request itself is the activity.
  const { error } = await supabase.from("programs").select("id", { head: true, count: "exact" });
  return Response.json({ ok: !error, at: new Date().toISOString(), error: error?.message ?? null });
}
