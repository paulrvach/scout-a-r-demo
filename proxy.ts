import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { guestCookie } from "@/lib/scout-auth-config";
import { guestDemo, readGuestId } from "@/lib/scout-access";

export function proxy(request: NextRequest) {
  if (!guestDemo() || readGuestId(request.headers)) return NextResponse.next();

  const guestId = randomBytes(32).toString("base64url");
  request.cookies.set(guestCookie, guestId);
  const response = NextResponse.next({
    request: { headers: request.headers },
  });
  response.cookies.set(guestCookie, guestId, {
    httpOnly: true,
    secure: process.env.VERCEL === "1",
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/", "/research/:path*", "/api/chat", "/api/scout-token"],
};
