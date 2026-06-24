import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

/**
 * OAuth / magic-link callback. Exchanges the code for a session, ensures a
 * profile row exists for first-time (e.g. Google) users, then routes by
 * onboarding state and role.
 */
export async function GET(req: NextRequest) {
  const { searchParams, origin } = req.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (!code) {
    return NextResponse.redirect(`${origin}/?error=missing_code`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/?error=auth_failed`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(`${origin}/`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_complete, role")
    .eq("id", user.id)
    .maybeSingle();

  // First-time OAuth user with no profile row yet — create one (service role,
  // so it isn't blocked by RLS) and send them through onboarding.
  if (!profile) {
    const admin = createServiceClient();
    await admin.from("profiles").upsert(
      {
        id: user.id,
        full_name:
          user.user_metadata?.full_name ?? user.user_metadata?.name ?? null,
        role: "caregiver",
        onboarding_complete: false,
      },
      { onConflict: "id" },
    );
    return NextResponse.redirect(`${origin}/onboarding`);
  }

  if (profile.role === "admin") {
    return NextResponse.redirect(`${origin}/admin`);
  }
  return NextResponse.redirect(
    `${origin}${profile.onboarding_complete ? next ?? "/dashboard" : "/onboarding"}`,
  );
}
