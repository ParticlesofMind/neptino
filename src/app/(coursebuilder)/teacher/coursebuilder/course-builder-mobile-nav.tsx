"use client"

import { useState } from "react"
import { ChevronRight, List } from "lucide-react"
import { Sheet } from "@/components/ui/sheet"
import { SectionList, type SectionListProps } from "./section-list"
import { ALL_SECTION_IDS, getSectionLabel } from "./page-section-registry"

const BAR_BUTTON_CLASS =
  "flex h-11 min-w-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 font-sans text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-primary"

/** Phone navigation for setup: the full list in a sheet, plus a shortcut to the next section. */
export function CourseBuilderMobileNav(props: SectionListProps) {
  const [open, setOpen] = useState(false)
  const followingId = ALL_SECTION_IDS[ALL_SECTION_IDS.indexOf(props.activeSection) + 1]
  // Deleting the course is never the suggested next step.
  const nextId = followingId === "advanced" ? undefined : followingId

  return (
    <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-2 md:hidden">
      <button type="button" onClick={() => setOpen(true)} className={`${BAR_BUTTON_CLASS} shrink-0 text-foreground`}>
        <List aria-hidden className="h-5 w-5" />
        All sections
      </button>

      {nextId && !props.setupSectionsLocked && (
        <button type="button" onClick={() => props.setActiveSection(nextId)} className={`${BAR_BUTTON_CLASS} text-primary`}>
          <span className="truncate">Next: {getSectionLabel(nextId)}</span>
          <ChevronRight aria-hidden className="h-4 w-4 shrink-0" />
        </button>
      )}

      <Sheet open={open} onOpenChange={setOpen} title="Course setup">
        <div className="px-3 pb-2">
          <SectionList
            {...props}
            setActiveSection={(id) => {
              props.setActiveSection(id)
              setOpen(false)
            }}
          />
        </div>
      </Sheet>
    </div>
  )
}
