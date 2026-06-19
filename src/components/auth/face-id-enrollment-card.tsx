"use client";

import { useState, useEffect } from "react";
import { ScanFace, Trash2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FaceIdModal } from "@/components/auth/face-id-modal";

export function FaceIdEnrollmentCard() {
    const [enrolled, setEnrolled] = useState<boolean | null>(null);
    const [enrolledAt, setEnrolledAt] = useState<string | null>(null);
    const [modalOpen, setModalOpen] = useState(false);

    useEffect(() => {
        void checkEnrollment();
    }, []);

    async function checkEnrollment() {
        const supabase = createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const { data } = await supabase
            .from("face_profiles")
            .select("enrolled_at")
            .eq("user_id", user.id)
            .maybeSingle();

        setEnrolled(!!data);
        setEnrolledAt(data?.enrolled_at ?? null);
    }

    async function handleDelete() {
        if (!confirm("Delete your Face ID profile? You'll need to re-enroll to use Face ID again.")) {
            return;
        }
        const supabase = createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const { error } = await supabase
            .from("face_profiles")
            .delete()
            .eq("user_id", user.id);

        if (error) return toast.error("Failed to delete: " + error.message);
        toast.success("Face ID profile removed");
        setEnrolled(false);
        setEnrolledAt(null);
    }

    return (
        <>
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 normal-case tracking-normal font-display text-base text-foreground">
                        <ScanFace className="h-4 w-4 text-primary" /> Face ID
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {enrolled === null ? (
                        <p className="text-xs text-muted-foreground">Loading…</p>
                    ) : enrolled ? (
                        <div className="space-y-4">
                            <div className="flex items-center gap-3 p-3 rounded-lg bg-primary/5 border border-primary/20">
                                <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
                                <div className="flex-1">
                                    <p className="text-sm font-medium">Face ID Active</p>
                                    {enrolledAt && (
                                        <p className="terminal text-[11px] text-muted-foreground">
                                            Enrolled {new Date(enrolledAt).toLocaleDateString()}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="flex-1"
                                    onClick={() => setModalOpen(true)}
                                >
                                    Re-enroll
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleDelete}
                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30 gap-1"
                                >
                                    <Trash2 className="h-3 w-3" /> Delete
                                </Button>
                            </div>
                            <p className="text-[10px] terminal text-muted-foreground leading-relaxed">
                                Your face data is stored as a 128-dimensional embedding (not an image)
                                and is encrypted at rest. You may delete it at any time under PDPA.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <p className="text-sm text-muted-foreground">
                                Enable Face ID for faster, password-less sign-in.
                            </p>
                            <Button
                                onClick={() => setModalOpen(true)}
                                className="w-full gap-2"
                                size="lg"
                            >
                                <ScanFace className="h-4 w-4" />
                                Enroll My Face
                            </Button>
                            <p className="text-[10px] terminal text-muted-foreground leading-relaxed">
                                We&apos;ll capture 3 samples to build your encrypted face profile.
                                No images are stored — only a mathematical representation.
                            </p>
                        </div>
                    )}
                </CardContent>
            </Card>

            <FaceIdModal
                open={modalOpen}
                mode="enroll"
                onClose={() => setModalOpen(false)}
                onSuccess={() => void checkEnrollment()}
            />
        </>
    );
}
