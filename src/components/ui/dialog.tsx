"use client"

import type { ReactNode } from "react"
import { Dialog as BaseDialog } from "@base-ui/react/dialog"
import { cn } from "@/lib/utils"

/** Modal that fills a phone screen and is a centred panel on anything larger. Inside a lesson in the app its buttons stay above the strip. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  size = "default",
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
  /** "wide" gives editors with two halves side by side the room they need. */
  size?: "default" | "wide"
}) {
  return (
    <BaseDialog.Root open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <BaseDialog.Popup className={cn("fixed inset-0 z-50 flex flex-col bg-background pb-[env(safe-area-inset-bottom,0px)] pt-[env(safe-area-inset-top,0px)] text-foreground outline-none transition-[opacity,scale] duration-200 ease-out data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[90dvh] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:pb-0 sm:pt-0 sm:shadow-2xl paper:max-sm:pb-28", size === "wide" ? "sm:w-[min(76rem,calc(100vw-3rem))]" : "sm:w-[min(44rem,calc(100vw-3rem))]")}>
          <BaseDialog.Title className="shrink-0 px-5 py-4 text-lg font-semibold">{title}</BaseDialog.Title>
          <div className="min-h-0 flex-1 overflow-y-auto px-5">{children}</div>
          {footer && <div className="flex shrink-0 justify-end gap-2 px-5 py-4">{footer}</div>}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}
