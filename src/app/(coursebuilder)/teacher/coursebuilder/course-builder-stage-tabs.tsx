import type { View } from "@/components/coursebuilder/builder-types"
import { VIEW_ICONS, VIEW_LABELS, VIEW_SEQUENCE } from "./page-section-registry"

interface StageTabsProps {
  view: View
  setView: (v: View) => void
}

/** Setup, Canvas, Preview, Launch as a tab bar along the bottom of a phone screen. */
export function CourseBuilderStageTabs({ view, setView }: StageTabsProps) {
  return (
    <nav
      aria-label="Course stages"
      className="in-app:hidden grid shrink-0 grid-cols-4 border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)] sm:hidden"
    >
      {VIEW_SEQUENCE.map((id) => {
        const Icon = VIEW_ICONS[id]
        const active = view === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => setView(id)}
            aria-current={active ? "page" : undefined}
            className={`flex h-14 cursor-pointer flex-col items-center justify-center gap-1 font-sans text-[11px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
              active ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <Icon aria-hidden className="h-[22px] w-[22px]" />
            {VIEW_LABELS[id]}
          </button>
        )
      })}
    </nav>
  )
}
