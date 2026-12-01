import { Brand } from "@/components/Brand";
import { NavLinks } from "@/components/NavLinks";
import { requireUser } from "@/lib/auth";
import { isSupabaseMode } from "@/lib/env";
import { signOutAction } from "./actions";

// Every page in this group is per-student and auth-gated, so never prerender it.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-screen">
      {!isSupabaseMode() && (
        <div className="bg-gold/15 px-4 py-1.5 text-center text-xs text-amber-900">
          Demo mode — progress is saved to a local file. Configure Supabase to enable real accounts.
        </div>
      )}
      <header className="border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3">
          <Brand href="/dashboard" />
          <NavLinks />
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-muted sm:inline">{user.displayName}</span>
            <form action={signOutAction}>
              <button className="btn btn-ghost py-1.5">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
