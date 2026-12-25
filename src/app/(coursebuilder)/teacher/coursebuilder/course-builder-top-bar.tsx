"use client"

import { useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { ChevronLeft } from "lucide-react"
import type { View } from "@/components/coursebuilder/builder-types"
import { useCourseSaveStatus } from "@/components/coursebuilder/course-save-status"
import { inApp, tellApp } from "@/lib/app/host"
import { isView, VIEW_LABELS, VIEW_SEQUENCE } from "./page-section-registry"
import { SaveIndicator } from "./save-indicator"

interface CourseBuilderTopBarProps {
  view: View
  setView: (v: View) => void
  courseTitle?: string
  courseId?: string | null
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(target.closest("input, textarea, select, [contenteditable='true']"))
}

export function CourseBuilderTopBar({ view, setView, courseTitle, courseId }: CourseBuilderTopBarProps) {
  // Cmd/Ctrl + 1 to 4 jumps between stages.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return
      if (isEditableTarget(event.target)) return

      const target = VIEW_SEQUENCE[Number(event.key) - 1]
      if (!target) return

      event.preventDefault()
      setView(target)
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [setView])

  const save = useCourseSaveStatus((status) => status.state)
  useEffect(() => {
    tellApp({ type: "builder", stage: view, title: courseTitle ?? "", courseId: courseId ?? null, save: save === "idle" ? "" : save === "error" ? "failed" : save })
  }, [courseId, courseTitle, save, view])
  useEffect(() => {
    if (!inApp()) return
    window.neptino = { ...window.neptino, setStage: (stage) => { if (isView(stage)) setView(stage) } }
    return () => { delete window.neptino?.setStage }
  }, [setView])

  return (
    <header className="in-app:hidden shrink-0 border-b border-border bg-background pt-[env(safe-area-inset-top,0px)]">
      <div className="grid h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-2 sm:h-14 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:px-4">
        <div className="flex min-w-0 items-center gap-1">
          <Link
            href="/teacher/courses"
            aria-label="Back to courses"
            className="flex h-11 shrink-0 items-center rounded-lg pr-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ChevronLeft aria-hidden className="h-6 w-6" />
            <Image src="/octopus-logo.png" alt="" width={26} height={26} priority className="hidden h-[26px] w-[26px] sm:block" />
          </Link>
          <p className="min-w-0 truncate px-1 font-sans text-[15px] font-semibold text-foreground">
            {courseTitle || "New course"}
          </p>
        </div>

        <nav aria-label="Course stages" className="hidden rounded-lg bg-muted p-0.5 sm:flex">
          {VIEW_SEQUENCE.map((id, index) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              aria-current={view === id ? "page" : undefined}
              title={`${VIEW_LABELS[id]} (Cmd/Ctrl + ${index + 1})`}
              className={`h-8 cursor-pointer rounded-md px-3 font-sans text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary lg:px-5 pointer-coarse:h-10 ${
                view === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {VIEW_LABELS[id]}
            </button>
          ))}
        </nav>

        <div className="flex justify-end pr-2">
          <SaveIndicator />
        </div>
      </div>
    </header>
  )
}
