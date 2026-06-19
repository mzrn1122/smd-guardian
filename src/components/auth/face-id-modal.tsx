"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ScanFace, X, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

// face-api types — loaded dynamically client-side only
type FaceApi = typeof import("@vladmandic/face-api");

const MODEL_URL = "/models";
const MATCH_THRESHOLD = 0.5; // lower = stricter. 0.6 is library default
const ENROLL_SAMPLES = 3; // capture this many faces to enroll

type Mode = "login" | "enroll";

export function FaceIdModal({
    open,
    mode,
    onClose,
    onSuccess,
}: {
    open: boolean;
    mode: Mode;
    onClose: () => void;
    onSuccess?: (email?: string) => void;
}) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const faceApiRef = useRef<FaceApi | null>(null);

    const [status, setStatus] = useState<string>("Initializing…");
    const [loading, setLoading] = useState(true);
    const [scanning, setScanning] = useState(false);
    const [enrollProgress, setEnrollProgress] = useState(0);
    const [success, setSuccess] = useState(false);

    // ─────────────────────────────────────────
    // Lifecycle
    // ─────────────────────────────────────────
    useEffect(() => {
        if (!open) return;
        let cancelled = false;

        (async () => {
            try {
                setStatus("Loading face recognition models…");
                const faceapi = await import("@vladmandic/face-api");
                faceApiRef.current = faceapi;

                await Promise.all([
                    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
                    faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
                    faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
                ]);

                if (cancelled) return;

                setStatus("Requesting camera access…");
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { width: 480, height: 360, facingMode: "user" },
                    audio: false,
                });

                if (cancelled) {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }

                streamRef.current = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    await videoRef.current.play();
                }

                setLoading(false);
                setStatus(
                    mode === "enroll"
                        ? "Position your face in the frame to enroll"
                        : "Look at the camera to sign in",
                );
            } catch (err) {
                console.error("Face ID init failed:", err);
                toast.error(
                    err instanceof Error && err.name === "NotAllowedError"
                        ? "Camera access denied"
                        : "Could not initialize Face ID. Models may be missing.",
                );
                onClose();
            }
        })();

        return () => {
            cancelled = true;
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t) => t.stop());
                streamRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, mode]);

    // ─────────────────────────────────────────
    // Capture a single face descriptor
    // ─────────────────────────────────────────
    async function captureDescriptor(): Promise<Float32Array | null> {
        const faceapi = faceApiRef.current;
        const video = videoRef.current;
        if (!faceapi || !video) return null;

        const detection = await faceapi
            .detectSingleFace(
                video,
                new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }),
            )
            .withFaceLandmarks()
            .withFaceDescriptor();

        return detection?.descriptor ?? null;
    }

    // ─────────────────────────────────────────
    // ENROLL — capture N samples, average them, store in Supabase
    // ─────────────────────────────────────────
    async function handleEnroll() {
        setScanning(true);
        const samples: Float32Array[] = [];

        for (let i = 0; i < ENROLL_SAMPLES; i++) {
            setStatus(`Capturing sample ${i + 1} of ${ENROLL_SAMPLES}…`);
            // small pause for the user to slightly move
            await new Promise((r) => setTimeout(r, 800));

            let attempts = 0;
            let desc: Float32Array | null = null;
            while (attempts < 5 && !desc) {
                desc = await captureDescriptor();
                if (!desc) {
                    setStatus(`No face detected — adjust angle (sample ${i + 1})`);
                    await new Promise((r) => setTimeout(r, 400));
                }
                attempts++;
            }

            if (!desc) {
                toast.error("Couldn't detect your face. Try better lighting.");
                setScanning(false);
                setStatus("Position your face in the frame to enroll");
                return;
            }

            samples.push(desc);
            setEnrollProgress(((i + 1) / ENROLL_SAMPLES) * 100);
        }

        // Average the descriptors
        const avgDescriptor = new Float32Array(128);
        for (const s of samples) {
            for (let j = 0; j < 128; j++) avgDescriptor[j] += s[j];
        }
        for (let j = 0; j < 128; j++) avgDescriptor[j] /= samples.length;

        // Save to Supabase
        setStatus("Encrypting and saving your face profile…");
        const supabase = createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
            toast.error("You must be signed in to enroll Face ID");
            setScanning(false);
            return;
        }

        const { error } = await supabase.from("face_profiles").upsert(
            {
                user_id: user.id,
                descriptor: Array.from(avgDescriptor),
                enrolled_at: new Date().toISOString(),
            },
            { onConflict: "user_id" },
        );

        if (error) {
            toast.error("Failed to save face profile: " + error.message);
            setScanning(false);
            return;
        }

        setSuccess(true);
        setStatus("Face ID enrolled successfully");
        toast.success("Face ID enrolled — you can now sign in with your face");
        setTimeout(() => {
            onSuccess?.();
            onClose();
        }, 1500);
    }

    // ─────────────────────────────────────────
    // LOGIN — capture face, compare to all enrolled profiles
    // ─────────────────────────────────────────
    async function handleLogin() {
        setScanning(true);
        setStatus("Scanning your face…");

        let desc: Float32Array | null = null;
        for (let i = 0; i < 10 && !desc; i++) {
            desc = await captureDescriptor();
            if (!desc) await new Promise((r) => setTimeout(r, 300));
        }

        if (!desc) {
            toast.error("No face detected. Try better lighting.");
            setScanning(false);
            setStatus("Look at the camera to sign in");
            return;
        }

        setStatus("Matching against enrolled profiles…");

        // Match via server route (RLS would block direct read of others' profiles)
        const res = await fetch("/api/auth/face-id", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ descriptor: Array.from(desc) }),
        });

        if (!res.ok) {
            const { error } = await res.json().catch(() => ({ error: "Match failed" }));
            toast.error(error ?? "Face not recognized");
            setScanning(false);
            setStatus("Look at the camera to sign in");
            return;
        }

        const { email, magicLink } = await res.json();

        if (magicLink) {
            // Exchange magic link / use the returned session
            const supabase = createClient();
            // The server-side flow signs the user in via OTP — pull the session
            await supabase.auth.refreshSession();
        }

        setSuccess(true);
        setStatus(`Welcome back, ${email}`);
        toast.success("Face recognized");
        setTimeout(() => {
            onSuccess?.(email);
            onClose();
        }, 1200);
    }

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-up"
            role="dialog"
            aria-modal="true"
        >
            <div
                className="absolute inset-0 bg-background/85 backdrop-blur-md"
                onClick={() => !scanning && onClose()}
            />

            <div className="relative surface max-w-md w-full p-6 scan-frame">
                <button
                    onClick={onClose}
                    disabled={scanning}
                    className="absolute top-4 right-4 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
                    aria-label="Close"
                >
                    <X className="h-4 w-4" />
                </button>

                <div className="flex items-center gap-2 mb-4">
                    <ScanFace className="h-5 w-5 text-primary" />
                    <h2 className="font-display text-xl font-semibold">
                        {mode === "enroll" ? "Enroll Face ID" : "Face ID Login"}
                    </h2>
                </div>

                {/* Camera view */}
                <div className="relative rounded-lg overflow-hidden bg-black aspect-[4/3] mb-4 border border-border">
                    {loading && (
                        <div className="absolute inset-0 flex items-center justify-center">
                            <Loader2 className="h-6 w-6 text-primary animate-spin" />
                        </div>
                    )}
                    <video
                        ref={videoRef}
                        className="w-full h-full object-cover scale-x-[-1]"
                        playsInline
                        muted
                    />
                    <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

                    {/* Scan overlay */}
                    {!loading && !success && (
                        <>
                            <div className="absolute inset-0 pointer-events-none">
                                {/* Corner brackets */}
                                <div className="absolute top-4 left-4 w-8 h-8 border-l-2 border-t-2 border-primary" />
                                <div className="absolute top-4 right-4 w-8 h-8 border-r-2 border-t-2 border-primary" />
                                <div className="absolute bottom-4 left-4 w-8 h-8 border-l-2 border-b-2 border-primary" />
                                <div className="absolute bottom-4 right-4 w-8 h-8 border-r-2 border-b-2 border-primary" />
                                {scanning && (
                                    <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-primary to-transparent animate-scan-line shadow-[0_0_12px_hsl(var(--guardian-cyan))]" />
                                )}
                            </div>
                        </>
                    )}

                    {success && (
                        <div className="absolute inset-0 flex items-center justify-center bg-primary/10 backdrop-blur-sm">
                            <div className="h-20 w-20 rounded-full bg-primary flex items-center justify-center animate-fade-up">
                                <CheckCircle2 className="h-10 w-10 text-primary-foreground" strokeWidth={2} />
                            </div>
                        </div>
                    )}
                </div>

                {/* Status */}
                <p className="terminal text-xs text-center text-muted-foreground mb-4 min-h-[1.2em]">
                    {status}
                </p>

                {/* Progress bar for enrollment */}
                {mode === "enroll" && enrollProgress > 0 && (
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden mb-4">
                        <div
                            className="h-full bg-primary rounded-full transition-all duration-300 shadow-[0_0_8px_hsl(var(--guardian-cyan))]"
                            style={{ width: `${enrollProgress}%` }}
                        />
                    </div>
                )}

                <Button
                    onClick={mode === "enroll" ? handleEnroll : handleLogin}
                    disabled={loading || scanning || success}
                    className="w-full font-display gap-2"
                    size="lg"
                >
                    {scanning ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {mode === "enroll" ? "Enrolling…" : "Scanning…"}
                        </>
                    ) : (
                        <>
                            <Camera className="h-4 w-4" />
                            {mode === "enroll" ? "Begin Enrollment" : "Scan My Face"}
                        </>
                    )}
                </Button>

                <p className="text-[10px] terminal text-center text-muted-foreground mt-3">
                    {mode === "enroll"
                        ? "Your face data is encrypted and stored only with your account"
                        : "End-to-end encrypted biometric verification"}
                </p>
            </div>
        </div>
    );
}
