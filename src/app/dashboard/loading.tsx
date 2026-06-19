/**
 * Instant navigation feedback for every dashboard tab.
 *
 * Without this Suspense fallback, App Router blocks on the page's
 * server-side data fetching with no visual change — switching tabs
 * felt frozen. This renders immediately on navigation.
 *
 * Kept deliberately quiet: no card shadow, no shimmer sweep, just a
 * soft pulsing tint at low opacity. The skeleton shouldn't announce
 * itself — it should barely register, so the real content easing in
 * (animate-fade-up) reads as one smooth motion, not a hard swap from
 * heavy shadowed boxes to data.
 */
function Block({ className = "" }: { className?: string }) {
  return (
    <div className={`rounded-xl bg-muted/25 animate-pulse ${className}`} />
  );
}

export default function DashboardLoading() {
  return (
    <div className="space-y-4 opacity-60">
      {/* Hero */}
      <Block className="h-32" />

      {/* KPI strip */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Block className="h-20" />
        <Block className="h-20" />
        <Block className="h-20" />
        <Block className="h-20" />
      </div>

      {/* 2:1 main row */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <Block className="h-56" />
          <Block className="h-[28rem]" />
        </div>
        <div className="space-y-4">
          <Block className="h-56" />
          <Block className="h-48" />
        </div>
      </div>
    </div>
  );
}
