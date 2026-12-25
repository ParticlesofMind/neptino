"use client"

import Link from "next/link"
import Image from "next/image"
import { useState, type ReactNode } from "react"
import { Menu, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { NavLink } from "@/components/layout/nav-link"
import { InstitutionSwitcher } from "@/components/layout/institution-switcher"
import type { InstitutionContext } from "@/lib/institutions/core"

export type DashboardNavItem = {
  href: string
  label: string
  /** When every item has one, phones get a tab bar along the bottom instead of a menu button. */
  icon?: ReactNode
}

type DashboardShellProps = {
  brandHref: string
  headerItems: DashboardNavItem[]
  institutionContext?: {
    current: InstitutionContext | null
    all: InstitutionContext[]
  }
  actions?: ReactNode
  children: ReactNode
}

export function DashboardShell({
  brandHref,
  headerItems,
  institutionContext,
  actions,
  children,
}: DashboardShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const hasTabBar = headerItems.length > 0 && headerItems.every((item) => item.icon)

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      {/* Top bar */}
      <header className="in-app:hidden sticky top-0 z-40 border-b border-border bg-background pt-[env(safe-area-inset-top,0px)]">
        <div className="grid h-14 w-full grid-cols-[auto_1fr_auto] items-center px-4 lg:px-6">
          <Link href={brandHref} className="flex items-center justify-self-start shrink-0 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/60">
            <Image
              src="/octopus-logo.png"
              alt="Neptino"
              width={26}
              height={26}
              className="rounded"
            />
          </Link>

          <nav aria-label="Main" className="hidden items-center justify-center gap-2 md:flex lg:gap-3">
            {headerItems.map((item) => (
              <NavLink key={item.href} href={item.href} label={item.label} variant="header" />
            ))}
          </nav>

          <div className="flex items-center justify-self-end gap-2">
            {institutionContext && (
              <InstitutionSwitcher current={institutionContext.current} contexts={institutionContext.all} />
            )}
            <div className={cn("items-center gap-2", hasTabBar ? "hidden md:flex" : "flex")}>{actions}</div>
            {/* Menu button, for areas without a tab bar */}
            {headerItems.length > 0 && !hasTabBar && (
              <button
                type="button"
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-foreground hover:bg-muted/50 transition-colors duration-150 md:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/60"
              >
                {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            )}
          </div>
        </div>

        {/* Mobile nav panel */}
        {mobileMenuOpen && (
          <div className="animate-fade-in border-t border-border bg-background md:hidden">
            <nav className="divide-y divide-border px-4">
              {headerItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center font-sans text-sm font-medium text-foreground hover:text-primary transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/60"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1 bg-surface">
        <div className="mx-auto w-full max-w-[1400px] px-4 py-6 lg:px-8">{children}</div>
      </main>

      {hasTabBar && (
        <nav
          aria-label="Main"
          className="in-app:hidden sticky bottom-0 z-40 flex border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)] md:hidden"
        >
          {headerItems.map((item) => (
            <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} variant="tab" />
          ))}
        </nav>
      )}
    </div>
  )
}
