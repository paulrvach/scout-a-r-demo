import {
  demoAccessRequired,
  hasDemoAccess,
  protectedDemo,
  scoutConvexOptions,
} from "@/lib/scout-access";

export function GET(request: Request) {
  if (!protectedDemo()) return new Response(null, { status: 404 });
  if (!hasDemoAccess(request.headers)) return demoAccessRequired();
  return Response.json(scoutConvexOptions(request.headers), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
