"use client"

import { readString } from "@/lib/student-work/card-content"
import { SafeLink, type ViewerProps } from "./parts"
import { useInView } from "./use-in-view"

/** Someone's exact words, set large, arriving line by line. */
export function Quote({ content }: ViewerProps) {
  const { ref, seen } = useInView<HTMLDivElement>()
  const lines = readString(content.excerpt).split("\n")
  const isLong = lines.join(" ").length > 320
  const from = [readString(content.citationTitle), readString(content.locator), readString(content.year)].filter(Boolean).join(", ")
  const creator = readString(content.creator)
  const context = readString(content.context)
  return (
    <figure ref={ref} className="@container py-2">
      {readString(content.excerpt) && (
        <blockquote className={`max-w-[30em] font-normal [font-optical-sizing:auto] [text-wrap:pretty] ${isLong ? "text-[1.2em] leading-[1.45]" : "text-[1.6em] leading-[1.25] tracking-[-0.01em] pages:text-[1.45em]!"}`}>
          {lines.map((line, index) => (
            <span key={index} className="block min-h-[0.6em] pl-[1.2em] -indent-[1.2em] transition-[opacity,transform] duration-800 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" style={{ opacity: seen ? 1 : 0, transform: seen ? "none" : "translateY(0.4em)", transitionDelay: `${Math.min(index, 12) * 130}ms` }}>
              {line}
            </span>
          ))}
        </blockquote>
      )}
      <figcaption className="mt-5 grid gap-3 border-t border-border pt-3 pages:mt-4! @3xl:grid-cols-[1fr_1.4fr] @3xl:gap-10">
        <p className="font-sans text-[0.85em] leading-snug"><span>{creator}</span>{from && <span className="block pt-0.5 text-muted-foreground">{from}</span>}</p>
        <div>
          {context && <p className="max-w-[60ch] text-[0.95em] leading-relaxed text-muted-foreground">{context}</p>}
          <SafeLink url={readString(content.sourceUrl) || readString(content.url)}>Open the source</SafeLink>
        </div>
      </figcaption>
    </figure>
  )
}
