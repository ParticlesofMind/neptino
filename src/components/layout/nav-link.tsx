"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { type ReactNode } from "react"

type NavLinkProps = {
  href: string
  label: string
  icon?: ReactNode
  variant: "header" | "sidebar" | "tab"
}

function isActivePath(pathname: string, href: string) {
  if (pathname === href) {
    return true
  }

  // A dashboard's home would otherwise count as open on every page under it.
  if (href.lastIndexOf("/") > 0 && pathname.startsWith(`${href}/`)) {
    return true
  }

  return false
}

export function NavLink({ href, label, icon, variant }: NavLinkProps) {
  const pathname = usePathname()
  const active = isActivePath(pathname, href)

  if (variant === "tab") {
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`flex h-14 flex-1 flex-col items-center justify-center gap-1 font-sans text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&>svg]:h-[22px] [&>svg]:w-[22px] ${
          active ? "text-primary" : "text-muted-foreground"
        }`}
      >
        {icon}
        {label}
      </Link>
    )
  }

  if (variant === "header") {
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`rounded-md px-2.5 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/60 ${
          active
            ? "text-foreground bg-muted/60"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
        }`}
      >
        {label}
      </Link>
    )
  }

  return (
    <Link
      href={href}
      className={
        active
          ? "flex items-center gap-3 rounded-lg border border-primary/20 bg-accent px-3 py-2 text-primary"
          : "flex items-center gap-3 rounded-lg border border-transparent px-3 py-2 text-muted-foreground transition-all hover:border-primary/20 hover:bg-accent hover:text-primary"
      }
    >
      {icon}
      {label}
    </Link>
  )
}
