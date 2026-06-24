import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { Topbar } from "@/components/dashboard/topbar";
import { DashboardBackdrop } from "@/components/dashboard/backdrop";

export const metadata = { title: "Guardian — Fleet Control" };

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  // Admin-only gate. Caregivers (and unroled users) are bounced to their
  // own dashboard — they never reach the hardware console.
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") redirect("/dashboard");

  return (
    <>
      <DashboardBackdrop />
      <div className="relative z-10 min-h-screen flex">
        <AdminSidebar
          email={user.email ?? "admin"}
          adminName={profile?.full_name ?? undefined}
        />
        <div className="flex-1 flex flex-col min-w-0">
          <Topbar />
          <main className="flex-1 p-4 sm:p-6 md:p-8 max-w-[1600px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
