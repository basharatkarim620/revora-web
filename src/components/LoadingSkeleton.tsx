export function CardSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="revora-card overflow-hidden animate-pulse">
          <div className="h-36 bg-elevated" />
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="h-3 w-20 bg-elevated rounded" />
              <div className="h-4 w-14 bg-elevated rounded" />
            </div>
            <div className="h-4 w-3/4 bg-elevated rounded" />
            <div className="grid grid-cols-3 gap-2 pt-2">
              <div className="h-8 bg-elevated rounded" />
              <div className="h-8 bg-elevated rounded" />
              <div className="h-8 bg-elevated rounded" />
            </div>
            <div className="h-9 w-full bg-elevated rounded-control" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PageLoader() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
        <span className="w-4 h-4 rounded-full border-2 border-line border-t-accent animate-spin" />
        Loading…
      </div>
    </div>
  );
}
