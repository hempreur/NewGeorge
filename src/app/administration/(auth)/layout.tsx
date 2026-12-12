import { AzulejoPattern } from "@/components/site/Azulejo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center px-5 py-12">
      <AzulejoPattern className="pointer-events-none fixed inset-0" opacity={0.05} size={110} />
      <div className="relative w-full max-w-lg border border-or/30 bg-anthracite/80 p-7 backdrop-blur sm:p-10">
        <p className="mb-8 text-center font-display text-2xl tracking-[0.15em] text-metal">NEW GEORGE&apos;S</p>
        {children}
      </div>
    </div>
  );
}
