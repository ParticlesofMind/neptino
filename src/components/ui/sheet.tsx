"use client"

import type { ReactNode } from "react"
import { Drawer } from "@base-ui/react/drawer"

/** Panel that rises from the bottom of the screen and can be swiped away. For phones and small tablets. */
export function Sheet({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
}) {
  return (
    <Drawer.Root open={open} onOpenChange={(next) => onOpenChange(next)} swipeDirection="down">
      <Drawer.Portal>
        <Drawer.Backdrop className="fixed inset-0 z-50 bg-black opacity-[calc(0.35*(1-var(--drawer-swipe-progress)))] transition-opacity duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0" />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
          <Drawer.Popup className="-mb-12 max-h-[calc(85dvh+3rem)] w-full max-w-xl touch-auto overflow-y-auto overscroll-contain rounded-t-2xl bg-background pb-[calc(1rem+env(safe-area-inset-bottom,0px)+3rem)] text-foreground outline-none transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] [transform:translateY(var(--drawer-swipe-movement-y))] data-ending-style:[transform:translateY(calc(100%-3rem+2px))] data-starting-style:[transform:translateY(calc(100%-3rem+2px))] data-swiping:select-none data-swiping:duration-0">
            <div className="sticky top-0 z-10 bg-background px-5 pb-3 pt-2.5">
              <div aria-hidden className="mx-auto mb-3 h-1 w-9 rounded-full bg-foreground/15" />
              <div className="flex items-center justify-between">
                <Drawer.Title className="text-lg font-semibold">{title}</Drawer.Title>
                <Drawer.Close className="-mr-2 flex h-11 items-center rounded-lg px-3 font-sans text-[15px] font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary">
                  Done
                </Drawer.Close>
              </div>
            </div>
            <Drawer.Content>{children}</Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
