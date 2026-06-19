import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

const MATCH_THRESHOLD = 0.5;

/**
 * Compute Euclidean distance between two 128-D face descriptors.
 */
function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

/**
 * POST /api/auth/face-id
 * Body: { descriptor: number[] }  (128 floats)
 *
 * Compares against all enrolled face_profiles, returns the best match
 * if distance < MATCH_THRESHOLD, otherwise 401.
 *
 * Uses service role to bypass RLS (we need to read all profiles to find a match).
 */
export async function POST(req: NextRequest) {
  const { descriptor } = await req.json();
  if (!Array.isArray(descriptor) || descriptor.length !== 128) {
    return NextResponse.json({ error: "Invalid descriptor" }, { status: 400 });
  }

  const supabase = createServiceClient();

  // Pull all enrolled face profiles + linked email.
  // The nested `profiles!inner(email)` join can come back as an object or a
  // single-element array depending on the relationship, so we type both.
  type FaceProfileRow = {
    user_id: string;
    descriptor: number[];
    profiles: { email: string } | { email: string }[] | null;
  };

  const { data: profiles, error } = await supabase
    .from("face_profiles")
    .select("user_id, descriptor, profiles!inner(email)")
    .returns<FaceProfileRow[]>();

  if (error || !profiles || profiles.length === 0) {
    return NextResponse.json(
      { error: "No enrolled faces found" },
      { status: 404 },
    );
  }

  // Find closest match. Track the distance separately so the loop's update
  // guard doesn't self-reference the nullable `bestMatch` (which would make
  // TS collapse its post-loop type and break narrowing below).
  let bestMatch: { user_id: string; email: string } | null = null;
  let bestDistance = Infinity;
  for (const p of profiles) {
    const dist = euclideanDistance(descriptor, p.descriptor);
    if (dist < bestDistance) {
      bestDistance = dist;
      const profile = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
      bestMatch = { user_id: p.user_id, email: profile?.email ?? "" };
    }
  }

  if (!bestMatch || bestDistance > MATCH_THRESHOLD) {
    return NextResponse.json(
      {
        error: "Face not recognized",
        distance: Number.isFinite(bestDistance) ? bestDistance : undefined,
      },
      { status: 401 },
    );
  }

  // Generate a magic link / OTP for the matched user so they get a real session.
  // generateLink is admin-only — service role can call it.
  const { data: linkData, error: linkErr } = await supabase.auth.admin.generateLink({
    type: "magiclink",
    email: bestMatch.email,
  });

  if (linkErr) {
    return NextResponse.json(
      { error: "Match found but session creation failed: " + linkErr.message },
      { status: 500 },
    );
  }

  return NextResponse.json({
    email: bestMatch.email,
    distance: bestDistance,
    magicLink: linkData?.properties?.action_link ?? null,
  });
}
