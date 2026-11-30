import { mongoDb } from "@/lib/mongodb";
import { runReleaseWorker } from "@/lib/releases/runtime";
import { productionRuntime, sameSecret } from "@/lib/releases/triggers";

export const maxDuration = 60;

export async function GET(request: Request) {
  if (
    !productionRuntime() ||
    !process.env.CRON_SECRET ||
    !sameSecret(request.headers.get("authorization"), `Bearer ${process.env.CRON_SECRET}`)
  ) {
    return new Response(null, { status: 404 });
  }
  try {
    const result = await runReleaseWorker(mongoDb);
    if (result.status !== "no_promotion") console.info("Release email worker", result);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    console.error("Release email worker could not complete");
    return new Response(null, { status: 503 });
  }
}
