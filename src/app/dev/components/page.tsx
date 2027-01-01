import type { Metadata } from "next";
import { Showcase } from "./showcase";

// Deployed and linked from nowhere. No robots.txt rule: it would publish the
// address and stop crawlers from reading this.
export const metadata: Metadata = {
  title: "Component test page",
  robots: { index: false, follow: false },
};

export default function ComponentTestPage() {
  return <Showcase />;
}
