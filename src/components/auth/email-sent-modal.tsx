"use client";

import { Mail, CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function EmailSentModal({
  email,
  open,
  onClose,
}: {
  email: string;
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-up"
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-background/80 backdrop-blur-md"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative surface max-w-md w-full p-8 scan-frame">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Animated icon */}
        <div className="flex justify-center mb-6">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-primary/20 animate-pulse-glow" />
            <div className="relative h-20 w-20 rounded-full border-2 border-primary bg-card flex items-center justify-center shadow-[0_0_32px_-4px_hsl(var(--guardian-cyan))]">
              <Mail className="h-9 w-9 text-primary" strokeWidth={1.5} />
            </div>
            <div className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-primary border-2 border-background flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4 text-primary-foreground" strokeWidth={3} />
            </div>
          </div>
        </div>

        <h2 className="font-display text-2xl font-bold text-center mb-2">
          Verification Email Sent
        </h2>

        <p className="text-sm text-center text-muted-foreground leading-relaxed mb-1">
          We&apos;ve sent a verification link to
        </p>
        <p className="terminal text-sm text-center text-primary font-semibold mb-6 break-all">
          {email}
        </p>

        <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 mb-6">
          <ol className="space-y-2 text-[12px] text-muted-foreground">
            <li className="flex gap-2">
              <span className="terminal text-primary font-bold shrink-0">01</span>
              Open your inbox and find the email from Guardian
            </li>
            <li className="flex gap-2">
              <span className="terminal text-primary font-bold shrink-0">02</span>
              Click the verification link inside
            </li>
            <li className="flex gap-2">
              <span className="terminal text-primary font-bold shrink-0">03</span>
              Return here and sign in with your new credentials
            </li>
          </ol>
        </div>

        <Button onClick={onClose} className="w-full font-display" size="lg">
          Got It
        </Button>

        <p className="text-[11px] text-center text-muted-foreground mt-4">
          Didn&apos;t receive it? Check spam, or wait 60 seconds and try again.
        </p>
      </div>
    </div>
  );
}
