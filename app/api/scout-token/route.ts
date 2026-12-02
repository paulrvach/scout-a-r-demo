import { guestDemo, scoutConvexOptions } from "@/lib/scout-access";

export function GET(request: Request) {
  if (!guestDemo()) return new Response(null, { status: 404 });
  const { token } = scoutConvexOptions(request.headers);
  return Response.json(
    { token },
    {
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
