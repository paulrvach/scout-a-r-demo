import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";
import ConvexClientProvider from "@/components/ConvexClientProvider";
import { WorkspaceFrame } from "@/components/workspace-frame";
import { protectedDemo } from "@/lib/scout-access";

export const metadata: Metadata = {
  title: "Scout | A&R research",
  description: "A workspace for shaping artist scouting briefs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${GeistSans.variable}`}>
      <body className={`${GeistSans.className} antialiased`}>
        <ConvexClientProvider protectedDemo={protectedDemo()}>
          <WorkspaceFrame>{children}</WorkspaceFrame>
        </ConvexClientProvider>
      </body>
    </html>
  );
}
