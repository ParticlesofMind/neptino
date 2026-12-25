import type { Metadata } from "next"
import Link from "next/link"
import { PublicShell } from "@/components/layout/public-shell"
import { buttonVariants } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "Neptino: the teacher builds the lesson, the AI works inside it",
  description: "A course builder for teachers, and the tutor we are building to guide students inside each lesson.",
}

const WORKS_TODAY = [
  {
    title: "Plan the course",
    body: "Set the subject, schedule, curriculum and teaching approach one step at a time. Changes save as you go.",
  },
  {
    title: "Draft with AI, then edit",
    body: "Connect an AI model and it drafts a curriculum from your setup. You change what you like, or write your own.",
  },
  {
    title: "Build the lesson pages",
    body: "Put text, images, video, maps, timelines, whiteboards and code editors on the page your class will work from.",
  },
  {
    title: "Invite by link",
    body: "Share a link or QR code and see who has joined.",
  },
]

const BEING_BUILT = [
  {
    title: "The tutor",
    body: "It reads the course, the lesson and the page, then guides with questions instead of answers.",
  },
  {
    title: "The student side",
    body: "Opening a joined course, working through its lessons and keeping the work.",
  },
]

export default function Home() {
  return (
    <PublicShell>
      <section className="mx-auto grid w-full max-w-7xl items-center gap-12 px-5 py-14 sm:py-20 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:px-8 lg:py-24">
        <div>
          <h1 className="max-w-[15ch] text-balance text-[2.5rem] font-semibold leading-[1.08] tracking-[-0.02em] text-foreground sm:text-5xl lg:text-[3.5rem]">
            You build the lesson. The AI works inside it.
          </h1>
          <p className="mt-6 max-w-[52ch] text-lg leading-relaxed text-muted-foreground">
            Neptino is a course builder for teachers. You choose the goals, the material and the tasks.
            We are building a tutor that knows all three, and asks the next question instead of handing over the answer.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/signup" className={buttonVariants({ size: "lg" })}>Create an account</Link>
            <a href="#today" className={buttonVariants({ variant: "outline", size: "lg" })}>See what works today</a>
          </div>
        </div>
        <TutorInContext />
      </section>

      <section className="bg-surface">
        <div className="mx-auto grid max-w-7xl gap-6 px-5 py-16 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:px-8 lg:py-24">
          <h2 className="max-w-[18ch] text-balance text-3xl font-semibold leading-tight tracking-[-0.01em] sm:text-4xl">
            An AI that does the homework teaches nothing.
          </h2>
          <div className="max-w-[60ch] space-y-5 text-lg leading-relaxed">
            <p>
              Most AI reaches students as an empty text box. It knows nothing about the class, so it does the one thing it can: the work.
            </p>
            <p>
              Neptino starts from the other end. The course comes first, written by the person who teaches it, and the AI helps within it.
            </p>
          </div>
        </div>
      </section>

      <section id="today" className="scroll-mt-16">
        <div className="mx-auto grid max-w-7xl gap-14 px-5 py-16 lg:grid-cols-[1.6fr_1fr] lg:gap-20 lg:px-8 lg:py-24">
          <div>
            <h2 className="text-2xl font-semibold sm:text-3xl">What teachers can do today</h2>
            <FeatureList items={WORKS_TODAY} className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2" />
          </div>
          <div>
            <h2 className="text-2xl font-semibold sm:text-3xl">What we are building</h2>
            <FeatureList items={BEING_BUILT} className="mt-8 grid gap-y-8" />
          </div>
        </div>
      </section>

      <section className="bg-[#123a63] text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-5 py-14 sm:flex-row sm:items-center sm:justify-between lg:px-8 lg:py-16">
          <h2 className="text-balance text-2xl font-semibold sm:text-3xl">Start with one course you already teach.</h2>
          <Link
            href="/signup"
            className={buttonVariants({
              variant: "outline",
              size: "lg",
              className: "shrink-0 border-white bg-white text-[#123a63] hover:border-white hover:bg-white/90 focus-visible:outline-white",
            })}
          >
            Create an account
          </Link>
        </div>
      </section>
    </PublicShell>
  )
}

function FeatureList({ items, className }: { items: Array<{ title: string; body: string }>; className: string }) {
  return (
    <ul className={className}>
      {items.map((item) => (
        <li key={item.title}>
          <h3 className="text-lg font-semibold">{item.title}</h3>
          <p className="mt-1.5 max-w-[46ch] leading-relaxed text-muted-foreground">{item.body}</p>
        </li>
      ))}
    </ul>
  )
}

/** The idea in one picture: a question sits inside a page, a lesson and a course. */
function TutorInContext() {
  return (
    <figure>
      <div className="rounded-[1.75rem] bg-[#123a63] p-3 text-white sm:p-5">
        <ContextLabel level="Course" name="Coastal ecology" />
        <div className="rounded-[1.25rem] bg-[#1f5288] p-3 sm:p-5">
          <ContextLabel level="Lesson" name="Life between the tides" />
          <div className="rounded-2xl bg-white p-4 text-foreground sm:p-6">
            <p className="text-sm text-muted-foreground">On this page: a tide table and a photo of the shore</p>
            <div className="mt-5 space-y-3 text-[15px] leading-relaxed">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-muted px-4 py-2.5">
                <span className="sr-only">Student: </span>
                Why are there no barnacles at the top? Just tell me.
              </p>
              <p className="w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-accent px-4 py-2.5 text-accent-foreground">
                <span className="sr-only">Tutor: </span>
                Look at the tide table. How many hours is the top of the rock under water, and what would a barnacle miss the rest of the day?
              </p>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-muted-foreground">
        An example of the tutor we are building. It is not ready for students yet.
      </figcaption>
    </figure>
  )
}

function ContextLabel({ level, name }: { level: string; name: string }) {
  return (
    <p className="mb-3 flex items-baseline gap-2 px-1 text-[15px]">
      <span className="text-white/80">{level}</span>
      <span className="font-semibold">{name}</span>
    </p>
  )
}
