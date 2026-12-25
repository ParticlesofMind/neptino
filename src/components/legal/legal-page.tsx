import type { ReactNode } from "react"
import { PublicShell } from "@/components/layout/public-shell"
import { LEGAL_FACTS, LEGAL_REVIEWED, TERMS_VERSION } from "@/lib/legal/config"

export function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <PublicShell>
      <article className="mx-auto w-full max-w-2xl px-5 py-12 lg:py-16">
        {!LEGAL_REVIEWED && (
          <p className="mb-8 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
            This is a draft. A lawyer has not reviewed it yet, and details marked “to be added before launch” are missing.
          </p>
        )}
        <h1 className="text-3xl font-bold tracking-tight text-foreground">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Version {TERMS_VERSION}</p>
        <p className="mt-6 leading-relaxed text-foreground">{intro}</p>
        {children}
      </article>
    </PublicShell>
  )
}

export function LegalSection({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-10 scroll-mt-20 space-y-3 leading-relaxed text-foreground [&_a]:text-primary [&_a]:underline [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
      <h2 className="text-xl font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  )
}

export function Fact({ name, label }: { name: keyof typeof LEGAL_FACTS; label: string }) {
  const value = LEGAL_FACTS[name]
  return value ? <>{value}</> : <mark className="rounded bg-accent px-1 text-foreground">[{label}: to be added before launch]</mark>
}
