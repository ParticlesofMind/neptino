import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { PublicShell } from "@/components/layout/public-shell"
import { buttonVariants } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "What Neptino does today",
  description: "Plan a course, build its lessons on a phone or a computer, and share it with a link. And what is not ready yet.",
}

const MORE = [
  {
    title: "Cards for every kind of material",
    body: "Text, images, audio, video, slides, charts, maps, timelines, simulations, 3D places, whiteboards, code and quizzes. Arrange them in ready-made layouts.",
  },
  {
    title: "A draft to argue with",
    body: "Neptino drafts topics, objectives and tasks from your setup. Nothing is final until you say so.",
  },
  {
    title: "Preview and print",
    body: "See each lesson as your students will, or as its A4 pages, before your class does.",
  },
  {
    title: "Share by link or QR code",
    body: "Students open the link, sign in and are in your course. You see who has joined, and can close it at any time.",
  },
  {
    title: "Lessons students can do",
    body: "Students go through a lesson one task at a time, on a phone or a computer. Their answers save as they go.",
  },
  {
    title: "A tutor that asks",
    body: "It knows the lesson it sits in, and answers with a question or a hint. It is told never to do the student's work.",
  },
  {
    title: "Scenes, verse and debates",
    body: "Paste a play, a poem or a source, and turn it into something students step through, decide on and argue about.",
  },
  {
    title: "Their work, in one place",
    body: "Read what each student handed in, write a comment, or give it back to improve.",
  },
  {
    title: "Programs",
    body: "Put several courses in order, such as a school year or a certificate.",
  },
  {
    title: "Teach as a school",
    body: "Invite other teachers to your school and decide who can manage it.",
  },
]

const NOT_YET = [
  "The tutor is a first version. It can be wrong, and it has a daily limit.",
  "There are no grades, progress reports or messages between teachers and students.",
]

export default function FeaturesPage() {
  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-5 pt-14 sm:pt-20 lg:px-8 lg:pt-24">
        <h1 className="max-w-[18ch] text-balance text-[2.5rem] font-semibold leading-[1.08] tracking-[-0.02em] sm:text-5xl">
          What Neptino does today
        </h1>
        <p className="mt-5 max-w-[56ch] text-lg leading-relaxed text-muted-foreground">
          Neptino is where a teacher plans a course and builds its lessons. The pictures show the product itself, with a sample course.
        </p>
      </section>

      <section className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-14 lg:grid-cols-[1fr_1.7fr] lg:gap-14 lg:px-8 lg:py-20">
        <div>
          <h2 className="text-2xl font-semibold sm:text-3xl">Plan the course</h2>
          <p className="mt-3 max-w-[48ch] text-lg leading-relaxed text-muted-foreground">
            Start with a name. Then add the subject, schedule, curriculum and teaching approach, one step at a time and in any order. Changes save as you go.
          </p>
        </div>
        <Image
          src="/product/setup-desktop.webp"
          alt="The course setup on a computer: a list of steps, a form with the course title and description, and a preview of the course card."
          width={1600}
          height={1000}
          priority
          sizes="(min-width: 1024px) 60vw, 100vw"
          className="h-auto w-full rounded-xl border border-border shadow-lg"
        />
      </section>

      <section className="bg-surface">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 lg:grid-cols-[1.7fr_1fr] lg:gap-14 lg:px-8 lg:py-20">
          <Image
            src="/product/lesson-phone.webp"
            alt="A lesson on a phone: each task is listed with its cards, and a button to add another card."
            width={780}
            height={1688}
            sizes="300px"
            className="order-last mx-auto h-auto w-[min(300px,80%)] rounded-[2rem] border border-border shadow-lg lg:order-first"
          />
          <div>
            <h2 className="text-2xl font-semibold sm:text-3xl">Build the lesson, also on your phone</h2>
            <p className="mt-3 max-w-[48ch] text-lg leading-relaxed text-muted-foreground">
              Add, write, move and remove cards by tapping. On a computer you see the full pages and drag cards into place. It is the same lesson either way.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 lg:px-8 lg:py-20">
        <h2 className="text-2xl font-semibold sm:text-3xl">Also in Neptino</h2>
        <ul className="mt-8 grid gap-x-12 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {MORE.map((item) => (
            <li key={item.title}>
              <h3 className="text-lg font-semibold">{item.title}</h3>
              <p className="mt-1.5 max-w-[46ch] leading-relaxed text-muted-foreground">{item.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-16">
          <h2 className="text-2xl font-semibold sm:text-3xl">What is not ready yet</h2>
          <ul className="mt-5 max-w-[60ch] list-disc space-y-2 pl-5 text-lg leading-relaxed">
            {NOT_YET.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <Link href="/signup" className={buttonVariants({ size: "lg", className: "mt-8" })}>Create an account</Link>
        </div>
      </section>
    </PublicShell>
  )
}
