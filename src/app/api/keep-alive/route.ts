import { timingSafeEqual } from "node:crypto";

import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Constant-time bearer comparison. Length is compared first because
 * timingSafeEqual throws on unequal-length buffers — that length check is not
 * itself constant-time, but it only leaks the secret's length, not its bytes.
 */
function bearerMatches(header: string | null, secret: string): boolean {
  if (!header) return false;
  const received = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${secret}`);
  if (received.length !== expected.length) return false;
  return timingSafeEqual(received, expected);
}

export async function GET(req: Request) {
  // Fail CLOSED when the secret is absent. Interpolating an undefined
  // CRON_SECRET would compare against the literal string "Bearer undefined",
  // letting any caller who sends that header through to a secret-key Supabase
  // client that bypasses RLS. A missing secret is a misconfiguration, not an
  // open door.
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return new Response("Server misconfigured", { status: 500 });
  }

  if (!bearerMatches(req.headers.get("authorization"), cronSecret)) {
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
