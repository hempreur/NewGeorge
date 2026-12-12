import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Administration", template: "%s – Administration New George's" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-noir">{children}</div>;
}
