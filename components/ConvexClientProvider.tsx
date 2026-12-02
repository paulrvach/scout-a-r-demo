"use client";

import { ReactNode } from "react";
import {
  Authenticated,
  AuthLoading,
  ConvexProvider,
  ConvexProviderWithAuth,
  ConvexReactClient,
  Unauthenticated,
} from "convex/react";

const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

async function fetchAccessToken() {
  const response = await fetch("/api/scout-token", { cache: "no-store" });
  if (!response.ok) return null;
  const { token } = await response.json();
  return typeof token === "string" ? token : null;
}

function useScoutAuth() {
  return { isLoading: false, isAuthenticated: true, fetchAccessToken };
}

export default function ConvexClientProvider({
  children,
  protectedDemo,
}: {
  children: ReactNode;
  protectedDemo: boolean;
}) {
  if (protectedDemo) {
    return (
      <ConvexProviderWithAuth client={convex} useAuth={useScoutAuth}>
        <Authenticated>{children}</Authenticated>
        <AuthLoading>
          <p className="m-6" role="status">
            Connecting to Scout…
          </p>
        </AuthLoading>
        <Unauthenticated>
          <p className="m-6" role="alert">
            Could not connect to the Scout demo.
          </p>
        </Unauthenticated>
      </ConvexProviderWithAuth>
    );
  }
  return <ConvexProvider client={convex}>{children}</ConvexProvider>;
}
