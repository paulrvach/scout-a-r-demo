import type { NextRequest } from "next/server";
import { demoAccessRequired, hasDemoAccess } from "@/lib/scout-access";

export function proxy(request: NextRequest) {
  if (!hasDemoAccess(request.headers)) return demoAccessRequired();
}

export const config = {
  matcher: ["/((?!_next/static|favicon.ico).*)"],
};
