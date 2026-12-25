import type { ReactNode } from "react"

/** The scrolling column for a section that has no preview beside it. */
export function SectionBody({ loading = false, children }: { loading?: boolean; children?: ReactNode }) {
  return (
    <div className="no-scrollbar min-w-0 lg:-mx-1 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-1 lg:pb-8">
      <div className="max-w-2xl">
        {loading ? <div role="status" aria-label="Loading" className="h-40 rounded-2xl bg-muted motion-safe:animate-pulse" /> : children}
      </div>
    </div>
  )
}
