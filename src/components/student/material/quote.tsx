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
    <figure ref={ref} className="@container ink stage px-5 py-10 @2xl:px-12 @2xl:py-16 pages:px-7! pages:py-6!">
      {readString(content.excerpt) && (
        <blockquote className={`font-voice font-normal tracking-[-0.012em] [font-optical-sizing:auto] [text-wrap:pretty] ${isLong ? "text-[clamp(1.375rem,3.4cqi,2rem)] leading-[1.42] pages:text-lg!" : "text-[clamp(1.75rem,5.4cqi,3.5rem)] leading-[1.18] pages:text-2xl! pages:leading-snug!"}`}>
          {lines.map((line, index) => (
            <span key={index} className="block min-h-[0.6em] pl-[1.2em] -indent-[1.2em] transition-[opacity,transform] duration-800 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" style={{ opacity: seen ? 1 : 0, transform: seen ? "none" : "translateY(0.4em)", transitionDelay: `${Math.min(index, 12) * 130}ms` }}>
              {line}
            </span>
          ))}
        </blockquote>
      )}
      <figcaption className="mt-8 grid gap-4 border-t border-border pt-5 pages:mt-4! pages:gap-2! pages:pt-3! @3xl:grid-cols-[1fr_1.4fr] @3xl:gap-10">
        <p className="text-base leading-snug"><span className="font-semibold">{creator}</span>{from && <span className="block pt-0.5 text-muted-foreground">{from}</span>}</p>
        <div>
          {context && <p className="max-w-[60ch] text-base leading-relaxed text-muted-foreground">{context}</p>}
          <SafeLink url={readString(content.sourceUrl) || readString(content.url)}>Open the source</SafeLink>
        </div>
      </figcaption>
    </figure>
  )
}
