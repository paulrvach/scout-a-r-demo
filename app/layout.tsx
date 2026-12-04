import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";
import ConvexClientProvider from "@/components/ConvexClientProvider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { WorkspaceFrame } from "@/components/workspace-frame";
import { guestDemo } from "@/lib/scout-access";

export const metadata: Metadata = {
  title: "Scout | A&R research",
  description: "A workspace for shaping artist scouting briefs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const guestAccess = guestDemo();
  return (
    <html lang="en" className={`dark ${GeistSans.variable}`}>
      <body className={`${GeistSans.className} antialiased`}>
        <ConvexClientProvider guestAccess={guestAccess}>
          <TooltipProvider delayDuration={300}>
            <WorkspaceFrame guestAccess={guestAccess}>
              {children}
            </WorkspaceFrame>
          </TooltipProvider>
        </ConvexClientProvider>
      </body>
    </html>
  );
}
