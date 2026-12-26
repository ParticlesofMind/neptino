"use client"

import { useEffect, useState } from "react"
import { CHAPTERS, type Entry } from "./catalogue"
import { BookWork, OnPage, OnPhone, SHEET } from "./frames"

/** Cards that need width more than height get a page turned sideways, as in lesson-pages. */
const SIDEWAYS = new Set<string>(["scene", "map", "model-3d", "village-3d", "rich-sim"])

const RULES = [
  "Folio. Everything a student reads is set in one serif, on warm paper, with the same ink by day and by night. Labels and controls are in a small sans.",
  "No boxes. A card is separated from the next by space alone. A card's name is a small running label; the instruction, in italic, leads; then the material; then the caption and the credit.",
  `A page is A4: ${SHEET.width} px wide, and a card gets ${SHEET.inner} px of it, at 17 px. A phone gets its whole width, 390 px on an iPhone, at 18 px.`,
  "A picture, film, chart or map fills the width of its card. Its height follows from its shape, up to 40 rem on a page; a taller picture is shown whole, smaller, on the quiet ground.",
  "Controls are drawn in a line: a ring, a rule, an underline. The one you have chosen fills with ink. Picture controls sit inside the picture, bottom right, and are 44 px under a finger.",
]

export function CardBook() {
  const [view, setView] = useState<"both" | "page" | "phone">("both")
  const [current, setCurrent] = useState("")
  useEffect(() => {
    const seen = new IntersectionObserver((entries) => {
      const top = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (top) setCurrent(top.target.id)
    }, { rootMargin: "-10% 0px -70% 0px" })
    document.querySelectorAll("[data-entry]").forEach((element) => seen.observe(element))
    return () => seen.disconnect()
  }, [])

  return (
    <BookWork>
      <div className="flex min-h-dvh bg-surface text-foreground">
        <nav aria-label="The cards" className="sticky top-0 hidden h-dvh w-60 shrink-0 overflow-y-auto border-r border-border bg-background px-4 py-6 font-sans lg:block">
          <p className="px-2 text-base font-semibold">The cards</p>
          <p className="mt-0.5 px-2 text-sm text-muted-foreground">Neptino, one card at a time</p>
          {CHAPTERS.map((chapter) => (
            <div key={chapter.title} className="mt-5">
              <p className="px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{chapter.title}</p>
              <ul className="mt-1">
                {chapter.entries.map((entry) => (
                  <li key={entry.slug}>
                    <a href={`#${entry.slug}`} className={`block rounded-md px-2 py-1 text-[15px] leading-snug hover:bg-muted ${current === entry.slug ? "bg-muted font-semibold" : ""}`}>{entry.name}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <main className="min-w-0 flex-1 px-5 py-8 lg:px-10">
          <header className="max-w-[72ch]">
            <h1 className="text-[2.5rem] font-bold leading-[1.05] tracking-[-0.03em]">Every card, as a student sees it</h1>
            <p className="mt-3 text-lg leading-relaxed text-muted-foreground">Each card from the Shakespeare in Love course, drawn by the same code that draws a lesson: on the left as it sits on a page on a computer, on the right as it flows on an iPhone. Everything works. Answer, zoom, play, and say what must change.</p>
            <section aria-label="How the cards size themselves" className="mt-6 rounded-lg border border-border bg-background p-5">
              <h2 className="font-sans text-sm font-semibold uppercase tracking-wide text-muted-foreground">The sizing rules, as they stand</h2>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed">{RULES.map((rule) => <li key={rule}>{rule}</li>)}</ol>
            </section>
            <div role="group" aria-label="Show" className="mt-6 inline-flex rounded-lg border border-border bg-background p-1 font-sans text-sm">
              {([["both", "Page and phone"], ["page", "Page only"], ["phone", "Phone only"]] as const).map(([key, label]) => (
                <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} className={`min-h-9 cursor-pointer rounded-md px-3 ${view === key ? "bg-foreground text-background" : "hover:bg-muted"}`}>{label}</button>
              ))}
            </div>
          </header>

          {CHAPTERS.map((chapter) => (
            <section key={chapter.title} aria-labelledby={`chapter-${chapter.title}`} className="mt-16">
              <h2 id={`chapter-${chapter.title}`} className="text-3xl font-bold tracking-[-0.02em]">{chapter.title}</h2>
              <p className="mt-1 max-w-[62ch] text-base leading-relaxed text-muted-foreground">{chapter.lead}</p>
              {chapter.entries.map((entry) => <Shown key={entry.slug} entry={entry} view={view} />)}
            </section>
          ))}
        </main>
      </div>
    </BookWork>
  )
}

function Shown({ entry, view }: { entry: Entry; view: "both" | "page" | "phone" }) {
  const sideways = SIDEWAYS.has(entry.card.cardType)
  return (
    <article id={entry.slug} data-entry aria-labelledby={`${entry.slug}-name`} className="mt-10 scroll-mt-6 border-t border-border pt-6">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <h3 id={`${entry.slug}-name`} className="text-2xl font-bold tracking-[-0.02em]">{entry.name}</h3>
        <a href={`#${entry.slug}`} className="font-sans text-sm text-muted-foreground hover:underline">#{entry.slug}</a>
        {entry.lesson > 0 && <span className="font-sans text-sm text-muted-foreground">Lesson {entry.lesson}</span>}
      </div>
      <p className="mt-1 max-w-[62ch] text-base leading-relaxed">{entry.purpose}</p>
      <p className="mt-1 max-w-[62ch] font-sans text-sm text-muted-foreground">The teacher sets: {entry.fields}.</p>
      <div className="mt-5 flex flex-wrap items-start gap-8">
        {view !== "phone" && (
          <figure className="max-w-full overflow-x-auto">
            <figcaption className="mb-2 font-sans text-sm text-muted-foreground">On a page{sideways ? ", turned sideways" : ""}</figcaption>
            <OnPage card={entry.card} sideways={sideways} />
          </figure>
        )}
        {view !== "page" && (
          <figure>
            <figcaption className="mb-2 font-sans text-sm text-muted-foreground">On a phone</figcaption>
            <OnPhone card={entry.card} />
          </figure>
        )}
      </div>
    </article>
  )
}
