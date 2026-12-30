export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  return Response.json({
    nodeVersion: process.version,
    region: process.env.VERCEL_REGION ?? "unknown",
  });
}
