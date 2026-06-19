"use client";

import { useEffect, useState } from "react";
import { ScanFace, X, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { FaceIdModal } from "@/components/auth/face-id-modal";

/**
 * Shown on first dashboard visit, ONCE per user.
 *
 * - Asks the user if they want to enroll Face ID for faster sign-in next time.
 * - If "Maybe later", we set a localStorage flag so we don't pester them again
 *   from this browser. They can still enable it later from Settings.
 * - If they enroll, we open the existing FaceIdModal in "enroll" mode.
 *
 * Behavior:
 * - Skipped automatically if the user already has a face_profiles row.
 * - Skipped if user dismissed it in this browser (localStorage key).
 */
export function FaceIdEnrollmentPrompt() {
    const [open, setOpen] = useState(false);
    const [enrolling, setEnrolling] = useState(false);
    const [checked, setChecked] = useState(false); // have we run the DB check yet?

    useEffect(() => {
        let cancelled = false;

        (async () => {
            // Don't ask if user previously dismissed in this browser
            if (typeof window !== "undefined") {
                if (localStorage.getItem("face-id-prompt-dismissed") === "1") {
                    setChecked(true);
                    return;
                }
            }

            const supabase = createClient();
            const {
                data: { user },
            } = await supabase.auth.getUser();

            if (!user) {
                setChecked(true);
                return;
            }

            // Already enrolled? Skip silently.
            const { data: profile } = await supabase
                .from("face_profiles")
                .select("user_id")
                .eq("user_id", user.id)
                .maybeSingle();

            if (cancelled) return;

            if (!profile) setOpen(true);
            setChecked(true);
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    const handleDismiss = () => {
        if (typeof window !== "undefined") {
            localStorage.setItem("face-id-prompt-dismissed", "1");
        }
        setOpen(false);
    };

    const handleEnroll = () => {
        setOpen(false);
        setEnrolling(true);
    };

    if (!checked) return null;

    return (
        <>
            {/* Prompt overlay */}
            {open && (
                <div
                    className="fixed inset-0 z-40 flex items-center justify-center p-4 animate-fade-up"
                    role="dialog"
                    aria-modal="true"
                >
                    <div
                        className="absolute inset-0 bg-background/80 backdrop-blur-md"
                        onClick={handleDismiss}
                    />

                    <div className="relative surface max-w-md w-full p-6">
                        <button
                            onClick={handleDismiss}
                            className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
                            aria-label="Close"
                        >
                            <X className="h-4 w-4" />
                        </button>

                        <div className="flex items-center gap-2 mb-4">
                            <Sparkles className="h-5 w-5 text-primary" />
                            <h2 className="font-display text-xl font-semibold">
                                Welcome to Guardian
                            </h2>
                        </div>

                        <div className="flex flex-col items-center text-center py-4">
                            <div className="h-20 w-20 rounded-full bg-primary/10 border border-primary/40 flex items-center justify-center mb-4 shadow-[0_0_32px_-4px_hsl(var(--guardian-cyan)/0.6)]">
                                <ScanFace className="h-10 w-10 text-primary" strokeWidth={1.8} />
                            </div>
                            <h3 className="font-display text-lg font-semibold mb-2">
                                Skip passwords next time
                            </h3>
                            <p className="text-sm text-muted-foreground leading-relaxed max-w-sm mb-2">
                                Set up Face ID and sign in with a glance. Takes about 5 seconds —
                                we capture three quick photos and store them encrypted, only
                                with your account.
                            </p>
                        </div>

                        <div className="flex flex-col gap-2 mt-2">
                            <Button onClick={handleEnroll} size="lg" className="font-display gap-2">
                                <ScanFace className="h-4 w-4" />
                                Set up Face ID
                            </Button>
                            <Button onClick={handleDismiss} variant="ghost" size="lg" className="font-display">
                                Maybe later
                            </Button>
                        </div>

                        <p className="text-[10px] terminal text-center text-muted-foreground mt-4">
                            You can enable this anytime from Settings → Security
                        </p>
                    </div>
                </div>
            )}

            {/* Enrollment flow */}
            <FaceIdModal
                open={enrolling}
                mode="enroll"
                onClose={() => setEnrolling(false)}
                onSuccess={() => {
                    setEnrolling(false);
                    // Make sure we never prompt again, even though they're now enrolled
                    if (typeof window !== "undefined") {
                        localStorage.setItem("face-id-prompt-dismissed", "1");
                    }
                }}
            />
        </>
    );
}