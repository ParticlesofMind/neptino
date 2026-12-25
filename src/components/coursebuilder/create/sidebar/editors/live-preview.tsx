"use client"

import type { ReactNode } from "react"

/** The card as students get it, working, with its name on top to edit. */
export function LivePreview({ title, placeholder, onTitleChange, children }: {
  title: string
  placeholder: string
  onTitleChange: (title: string) => void
  children: ReactNode
}) {
  return (
    <div className="h-full overflow-y-auto bg-background px-4 py-5 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-2xl space-y-4">
        <input
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
          placeholder={placeholder}
          aria-label="Card name"
          className="w-full rounded-lg bg-transparent py-1 text-2xl font-semibold outline-none placeholder:text-muted-foreground/70 focus-visible:ring-[3px] focus-visible:ring-primary/20"
        />
        {children}
      </div>
    </div>
  )
}
