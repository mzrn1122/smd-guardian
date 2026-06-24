import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/dashboard/sidebar";
import { BottomNav } from "@/components/dashboard/bottom-nav";
import { Topbar } from "@/components/dashboard/topbar";
import { DashboardBackdrop } from "@/components/dashboard/backdrop";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_complete, full_name, role")
    .eq("id", user.id)
    .single();

  // Admins belong in the hardware console, not the caregiver dashboard —
  // they have no medical-data access (see migration-admin-rbac.sql).
  if (profile?.role === "admin") redirect("/admin");

  // Gate: caregivers must complete onboarding first
  if (!profile?.onboarding_complete) redirect("/onboarding");

  return (
    <>
      <DashboardBackdrop />
      <div className="relative z-10 min-h-screen flex">
        <div className="hidden md:flex">
          <Sidebar
            email={user.email ?? "caregiver"}
            caregiverName={profile?.full_name ?? undefined}
          />
        </div>
        <div className="flex-1 flex flex-col min-w-0">
          <Topbar />
          <main className="flex-1 p-4 sm:p-6 md:p-8 pb-24 md:pb-8 max-w-[1600px] w-full mx-auto">
            {children}
          </main>
        </div>
        <BottomNav />
      </div>
    </>
  );
}


