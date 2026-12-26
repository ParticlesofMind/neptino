import Image from "next/image"
import Link from "next/link"
import type { ReactNode } from "react"

/**
 * The way into Neptino: black, the mark, the name, and one thing to do. The iPhone app's first screen
 * looks the same, so this stays black whatever the reader's scheme. Its colours are in `.doorway` in globals.css.
 */
export function AuthShell({ title, lead, wide = false, footer, children }: {
  title: string
  lead?: ReactNode
  wide?: boolean
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <main className="doorway flex min-h-dvh flex-col items-center bg-background px-6 font-sans text-foreground">
      <div className={`my-auto w-full py-12 in-app:py-6 ${wide ? "max-w-[26rem]" : "max-w-[23rem]"}`}>
        <Link href="/" className="in-app:hidden mx-auto mb-10 flex w-fit flex-col items-center gap-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-primary">
          <Image src="/octopus-logo.png" alt="" width={104} height={104} priority className="size-26" />
          <span className="text-3xl font-bold tracking-tight">Neptino</span>
        </Link>
        <div className="mb-7 text-center">
          <h1 className="text-xl font-semibold">{title}</h1>
          {lead && <p className="mt-1.5 text-base text-muted-foreground">{lead}</p>}
        </div>
        {children}
        {footer && <div className="mt-8 text-center text-base text-muted-foreground">{footer}</div>}
      </div>
    </main>
  )
}

/** A link in the running text of these pages. */
export const AUTH_LINK =
  "rounded-sm text-link hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
