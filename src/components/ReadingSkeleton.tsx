export function ReadingSkeleton() {
  return (
    <div className="divide-y divide-stone-200/70 dark:divide-stone-800/70 animate-pulse" aria-hidden="true">
      {[0, 1, 2, 3].map((idx) => (
        <div key={idx} className="py-7 first:pt-2">
          <div className="flex items-center justify-between mb-5">
            <div className="h-6 w-12 rounded-full bg-stone-200/80 dark:bg-stone-800/80" />
            <div className="flex gap-2">
              <div className="h-8 w-8 rounded-lg bg-stone-200/70 dark:bg-stone-800/70" />
              <div className="h-8 w-8 rounded-lg bg-stone-200/70 dark:bg-stone-800/70" />
            </div>
          </div>
          <div className="space-y-3 flex flex-col items-end">
            <div className="h-7 w-4/5 rounded-lg bg-stone-200/80 dark:bg-stone-800/80" />
            <div className="h-7 w-3/5 rounded-lg bg-stone-200/70 dark:bg-stone-800/70" />
          </div>
          <div className="mt-5 space-y-2 max-w-xl">
            <div className="h-4 w-full rounded bg-stone-200/70 dark:bg-stone-800/70" />
            <div className="h-4 w-4/5 rounded bg-stone-200/60 dark:bg-stone-800/60" />
          </div>
        </div>
      ))}
    </div>
  )
}
