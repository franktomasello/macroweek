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

  // `ok: !error` is the designed contract, so a Supabase problem must be
  // CAPTURED, not thrown. createAdminClient() throws outright when
  // NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY are unset, which would make
  // this route 500 with no body and hide region/nodeVersion -- the two fields
  // the deploy step reads back.
  // Every realistic failure mode here presents as an identical ok:false --
  // the service_role grant being dropped, the pre-2027 secret-key rotation, or
  // the Supabase project pausing. With HTTP still 200, status-code monitoring
  // is blind, so the log line is the ONLY signal. Never swallow it silently.
  let ok = false;
  try {
    const supabase = createAdminClient();
    const { error } = await supabase
      .from("keep_alive")
      .upsert({ id: 1, pinged_at: new Date().toISOString() });
    ok = !error;
    if (error) {
      console.error("keep-alive upsert failed", {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
    }
  } catch (err) {
    // createAdminClient() throws outright when the Supabase env vars are unset.
    console.error(
      "keep-alive client construction failed",
      err instanceof Error ? err.message : String(err),
    );
    ok = false;
  }

  return Response.json({
    ok,
    nodeVersion: process.version,
    region: process.env.VERCEL_REGION ?? "unknown",
  });
}
