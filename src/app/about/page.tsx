import type { Metadata } from "next"
import Link from "next/link"
import { PublicShell } from "@/components/layout/public-shell"
import { buttonVariants } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "Why Neptino exists",
  description: "AI has been brought into schools the wrong way round. Neptino starts with the teacher's course.",
}

export default function AboutPage() {
  return (
    <PublicShell>
      <article className="mx-auto max-w-3xl px-5 py-14 sm:py-20 lg:py-24">
        <h1 className="text-balance text-[2.5rem] font-semibold leading-[1.08] tracking-[-0.02em] sm:text-5xl">
          AI came into schools the wrong way round
        </h1>
        <div className="mt-8 space-y-6 text-lg leading-relaxed">
          <p>
            Students were given a tool that will do their homework, or decide what they learn next. Both leave out the two things that matter: the student&apos;s own thinking, and the teacher who knows the class.
          </p>
          <p>
            Neptino starts with the course. A teacher sets out what it is about, how its lessons follow each other, and what students should work with on each page. That is the context an AI needs to be of any use.
          </p>
          <p>
            Inside that context, the AI has a small job. It should know where the student is, ask a good question, and leave the work to them.
          </p>
        </div>

        <h2 className="mt-14 text-2xl font-semibold sm:text-3xl">Where we are</h2>
        <div className="mt-4 space-y-6 text-lg leading-relaxed">
          <p>
            Teachers can build a course today, and students can join it and do its lessons, on a computer and on a phone. The tutor is in its first version: it asks and hints inside each lesson, and it will make mistakes. Grades and progress reports don&apos;t exist yet, and we would rather say so.
          </p>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/signup" className={buttonVariants({ size: "lg" })}>Create an account</Link>
          <Link href="/features" className={buttonVariants({ variant: "outline", size: "lg" })}>See what it does</Link>
        </div>
      </article>
    </PublicShell>
  )
}
