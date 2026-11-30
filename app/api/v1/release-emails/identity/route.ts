import { productionRuntime, sameSecret } from "@/lib/releases/triggers";

export function GET(request: Request) {
  if (
    !productionRuntime() ||
    !process.env.CRON_SECRET ||
    !sameSecret(request.headers.get("authorization"), `Bearer ${process.env.CRON_SECRET}`)
  ) {
    return new Response(null, { status: 404 });
  }
  return Response.json(
    {
      deploymentId: process.env.VERCEL_DEPLOYMENT_ID,
      projectId: process.env.VERCEL_PROJECT_ID,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
