"use client"

import Link from "next/link"
import { useEffect, type ReactNode } from "react"
import { tellApp } from "@/lib/app/host"
import { Button, buttonVariants } from "@/components/ui/button"

export function PageSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6">
      <div className="h-7 w-2/3 rounded-lg bg-muted" />
      <div className="h-24 rounded-2xl bg-muted" />
      <div className="h-24 rounded-2xl bg-muted" />
    </div>
  )
}

export function PageMessage({ title, children, onRetry, home = true }: { title: string; children: ReactNode; onRetry?: () => void; home?: boolean }) {
  // The iPhone app keeps its own screen up until the page has something to show.
  useEffect(() => tellApp({ type: "closed" }), [])
  return (
    <div className="mx-auto w-full max-w-md px-4 py-16 text-center">
      <h1 className="text-xl">{title}</h1>
      <p className="mt-2 text-base leading-relaxed text-muted-foreground">{children}</p>
      <div className="mt-6 flex justify-center gap-2">
        {onRetry && <Button onClick={onRetry}>Try again</Button>}
        {home && <Link href="/student" className={buttonVariants({ variant: "outline", className: "in-app:hidden" })}>My courses</Link>}
      </div>
    </div>
  )
}

export const LoadFailed = ({ onRetry }: { onRetry: () => void }) => (
  <PageMessage title="This page didn't load" onRetry={onRetry}>Check your connection and try again.</PageMessage>
)

export const CourseClosed = () => (
  <PageMessage title="This course isn't open to you">
    Your teacher may have closed it for now, or you haven&apos;t joined it. Work you already saved is kept.
  </PageMessage>
)
