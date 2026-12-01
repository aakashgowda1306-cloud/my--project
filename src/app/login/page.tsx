import { redirect } from "next/navigation";
import { Brand } from "@/components/Brand";
import { DemoLogin, SupabaseLogin } from "@/components/LoginForms";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseMode } from "@/lib/env";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/dashboard" } = await searchParams;
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center"><Brand /></div>
        <div className="card p-8">
          <h1 className="text-2xl font-semibold">Welcome to GK Academy</h1>
          <p className="mb-6 mt-1 text-sm text-muted">Sign in to continue your daily learning.</p>
          {isSupabaseMode() ? <SupabaseLogin next={next} /> : <DemoLogin next={next} />}
        </div>
      </div>
    </main>
  );
}
