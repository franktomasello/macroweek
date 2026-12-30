import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("keep_alive")
    .upsert({ id: 1, pinged_at: new Date().toISOString() });

  return Response.json({
    ok: !error,
    nodeVersion: process.version,
    region: process.env.VERCEL_REGION ?? "unknown",
  });
}
