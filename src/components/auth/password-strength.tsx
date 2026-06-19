"use client";

import { Check, X, Shield, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

// Common breached passwords — top of haveibeenpwned-style lists
const COMMON_PASSWORDS = new Set([
    "password", "12345678", "qwerty12", "password1", "admin123",
    "letmein", "welcome", "monkey123", "abc12345", "iloveyou",
    "password123", "qwertyuiop", "111111111", "1q2w3e4r5t",
]);

// SQL injection / script injection signature patterns
const INJECTION_PATTERNS = [
    /'\s*or\s*'?\d+'?\s*=\s*'?\d+/i,
    /--\s/,
    /;\s*(drop|delete|update|insert|select)\s+/i,
    /<script[\s>]/i,
    /\bor\b\s+1\s*=\s*1/i,
    /\bunion\b\s+\bselect\b/i,
    /\bxp_cmdshell\b/i,
];

export type Rule = {
    id: string;
    label: string;
    passed: boolean;
    critical?: boolean;
};

export function validatePassword(pw: string): {
    rules: Rule[];
    score: number;
    allPassed: boolean;
    hasCritical: boolean;
} {
    const lower = pw.toLowerCase();
    const rules: Rule[] = [
        { id: "length", label: "At least 12 characters", passed: pw.length >= 12 },
        { id: "upper", label: "Contains uppercase letter (A-Z)", passed: /[A-Z]/.test(pw) },
        { id: "lower", label: "Contains lowercase letter (a-z)", passed: /[a-z]/.test(pw) },
        { id: "number", label: "Contains a number (0-9)", passed: /\d/.test(pw) },
        { id: "symbol", label: "Contains a symbol (!@#$%...)", passed: /[^A-Za-z0-9]/.test(pw) },
        {
            id: "common",
            label: "Not a commonly breached password",
            passed: pw.length > 0 && !COMMON_PASSWORDS.has(lower),
            critical: true,
        },
        {
            id: "injection",
            label: "No suspicious injection patterns",
            passed: pw.length === 0 || !INJECTION_PATTERNS.some((r) => r.test(pw)),
            critical: true,
        },
        {
            id: "repeat",
            label: "No 3+ repeating characters (aaa, 111)",
            passed: pw.length === 0 || !/(.)\1{2,}/.test(pw),
        },
    ];

    const passedCount = rules.filter((r) => r.passed).length;
    const score = Math.round((passedCount / rules.length) * 100);
    const allPassed = rules.every((r) => r.passed);
    const hasCritical = rules.some((r) => r.critical && !r.passed && pw.length > 0);

    return { rules, score, allPassed, hasCritical };
}

export function PasswordStrength({ password }: { password: string }) {
    const { rules, score, hasCritical } = validatePassword(password);
    const isEmpty = password.length === 0;

    const strengthLabel =
        score < 40 ? "Weak" : score < 70 ? "Fair" : score < 100 ? "Strong" : "Excellent";

    const strengthColor =
        score < 40
            ? "bg-destructive"
            : score < 70
                ? "bg-yellow-500"
                : score < 100
                    ? "bg-primary/70"
                    : "bg-primary";

    return (
        <div className="space-y-3 mt-2 animate-fade-up">
            {/* Strength bar */}
            <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                    <span className="text-[10px] terminal uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Shield className="h-3 w-3" />
                        Password Strength
                    </span>
                    {!isEmpty && (
                        <span
                            className={cn(
                                "text-[10px] terminal uppercase tracking-wider font-bold",
                                score < 40 && "text-destructive",
                                score >= 40 && score < 70 && "text-yellow-500",
                                score >= 70 && score < 100 && "text-primary/80",
                                score === 100 && "text-primary",
                            )}
                        >
                            {strengthLabel}
                        </span>
                    )}
                </div>
                <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                        className={cn(
                            "h-full rounded-full transition-all duration-500 ease-out",
                            strengthColor,
                            score === 100 && "shadow-[0_0_8px_hsl(var(--guardian-cyan))]",
                        )}
                        style={{ width: `${score}%` }}
                    />
                </div>
            </div>

            {/* Critical warning */}
            {hasCritical && !isEmpty && (
                <div className="flex items-start gap-2 p-2.5 rounded-md bg-destructive/10 border border-destructive/30">
                    <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0 mt-0.5" />
                    <p className="text-[11px] text-destructive leading-relaxed">
                        Security warning detected. Please revise your password.
                    </p>
                </div>
            )}

            {/* Rule checklist */}
            <ul className="space-y-1.5">
                {rules.map((rule) => (
                    <li
                        key={rule.id}
                        className={cn(
                            "flex items-center gap-2 text-[11px] transition-all duration-300",
                            rule.passed ? "text-primary" : "text-muted-foreground",
                        )}
                    >
                        <span
                            className={cn(
                                "h-4 w-4 rounded-full flex items-center justify-center shrink-0 transition-all duration-300",
                                rule.passed
                                    ? "bg-primary/15 text-primary scale-100"
                                    : "bg-muted text-muted-foreground/50 scale-90",
                            )}
                        >
                            {rule.passed ? (
                                <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                            ) : (
                                <X className="h-2.5 w-2.5" strokeWidth={2.5} />
                            )}
                        </span>
                        <span className={cn(rule.passed && "line-through opacity-70")}>
                            {rule.label}
                        </span>
                        {rule.critical && !rule.passed && password.length > 0 && (
                            <span className="text-[9px] uppercase tracking-wider text-destructive/80 ml-auto">
                                Critical
                            </span>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
}
