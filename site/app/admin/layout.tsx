import type { Metadata } from "next";
import type { ReactNode } from "react";

// Private administrator routes must not be indexed as public landing pages.
// This is not an authorization boundary; existing authentication remains intact.
export const metadata: Metadata = {
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
