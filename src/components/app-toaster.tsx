"use client";

import { Toaster } from "sonner";
import { useTheme } from "next-themes";

/**
 * Toaster wired to the *app* theme (next-themes), not the OS theme.
 *
 * Previously the toaster used `theme="system"` plus a `surface` className that
 * forced a dark card background. When the app was in night mode but the OS was
 * light, Sonner coloured the text for a light surface → dark text on a dark
 * card = invisible ("Session initialized" popup). Syncing to the resolved app
 * theme keeps text and background contrast correct in both modes.
 */
export function AppToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      position="top-right"
      theme={resolvedTheme === "light" ? "light" : "dark"}
      richColors
      closeButton
      // Cap the toast to the actual screen width so it can't overflow off the
      // right edge on phones (the "big square you can only read zoomed out").
      style={{ "--width": "min(360px, calc(100vw - 24px))" } as React.CSSProperties}
      toastOptions={{ className: "!rounded-lg !text-sm" }}
    />
  );
}
