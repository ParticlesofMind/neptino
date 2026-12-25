"use client"

import { useState } from "react"
import { ExternalLink } from "lucide-react"
import { resolveCardRenderer, DEFAULT_CARD_REGISTRY } from "@/components/coursebuilder/create/cards/CardRegistry"
import { CardTypePreview } from "@/components/coursebuilder/create/cards/CardTypePreview"
import { CARD_TYPE_META } from "@/components/coursebuilder/create/cards/card-type-registry"
import {
  getAspectRatioPadding,
  resolveVideoEmbedUrl,
  type VideoAspectRatio,
} from "@/components/coursebuilder/create/sidebar/editors/video-utils"
import { ModelView, SceneView, SimulationView } from "@/components/lesson-cards"
import type { DroppedCard } from "@/components/coursebuilder/create/types"
import { Button } from "@/components/ui/button"
import { htmlToPlainText } from "@/lib/lesson-chat/card-material"
import { parsePairs, readNumber, readString } from "@/lib/student-work/card-content"
import { RichText } from "./rich-text"

type Content = Record<string, unknown>

const NOTE_CLASS = "text-[15px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]"
const TEXT_CLASS = "whitespace-pre-wrap text-[17px] leading-relaxed [overflow-wrap:anywhere]"

function records(value: unknown): Content[] {
  let list = value
  if (typeof list === "string") {
    try { list = JSON.parse(list) } catch { return [] }
  }
  return Array.isArray(list) ? list.filter((entry): entry is Content => typeof entry === "object" && entry !== null) : []
}

function SafeLink({ url, children }: { url: string; children: string }) {
  if (!/^https?:/i.test(url)) return null
  return (
    <a href={url} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-11 items-center gap-1.5 text-base font-medium text-primary underline-offset-4 hover:underline">
      {children} <ExternalLink aria-hidden className="h-4 w-4" />
    </a>
  )
}

function Caption({ content }: { content: Content }) {
  const caption = readString(content.caption)
  const attribution = readString(content.attribution)
  if (!caption && !attribution) return null
  return (
    <figcaption className="mt-2.5 space-y-1">
      {caption && <p className={NOTE_CLASS}>{caption}</p>}
      {attribution && <p className="text-[13px] leading-snug text-muted-foreground">{attribution}</p>}
    </figcaption>
  )
}

function Picture({ content }: { content: Content }) {
  const url = readString(content.url)
  if (!url) return null
  return (
    <figure>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={readString(content.alt) || readString(content.title)} loading="lazy" className="max-h-[70dvh] w-full rounded-xl bg-muted object-contain" />
      <Caption content={content} />
    </figure>
  )
}

function Film({ content }: { content: Content }) {
  const url = readString(content.url)
  const start = readNumber(content.startAtSeconds, 0)
  const embed = resolveVideoEmbedUrl(url, { startAtSeconds: start, autoplay: false, showControls: true })
  const captions = readString(content.captionsUrl)
  if (!url) return null
  return (
    <figure>
      <div className="relative overflow-hidden rounded-xl bg-black" style={{ paddingTop: getAspectRatioPadding((readString(content.aspectRatio) || "16:9") as VideoAspectRatio) }}>
        {embed ? (
          <iframe src={embed} title={readString(content.title) || "Video"} allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen loading="lazy" className="absolute inset-0 h-full w-full" />
        ) : (
          <video src={start > 0 ? `${url}#t=${start}` : url} controls playsInline preload="metadata" poster={readString(content.poster) || undefined} className="absolute inset-0 h-full w-full object-contain">
            {captions && <track kind="captions" src={captions} default />}
          </video>
        )}
      </div>
      <Caption content={content} />
    </figure>
  )
}

function Sound({ content }: { content: Content }) {
  const transcript = readString(content.transcript)
  return (
    <div className="space-y-3">
      {readString(content.url) && <audio controls preload="metadata" src={readString(content.url)} className="w-full" />}
      {transcript && (
        <details className="rounded-xl border border-border px-4">
          <summary className="flex min-h-12 cursor-pointer items-center font-sans text-base font-medium">Transcript</summary>
          <p className={`${TEXT_CLASS} pb-4`}>{transcript}</p>
        </details>
      )}
    </div>
  )
}

function Slides({ content }: { content: Content }) {
  const slides = records(content.slides)
  const [index, setIndex] = useState(0)
  const slide = slides[Math.min(index, slides.length - 1)]
  if (!slide) return null
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-background">
      <div className="min-h-56 px-5 py-6" aria-live="polite">
        <p className="mb-3 text-xl font-semibold leading-snug">{readString(slide.title)}</p>
        <p className={TEXT_CLASS}>{readString(slide.body)}</p>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-border p-3">
        <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>Back</Button>
        <span className="font-sans text-sm tabular-nums text-muted-foreground">{index + 1} of {slides.length}</span>
        <Button variant="outline" disabled={index >= slides.length - 1} onClick={() => setIndex(index + 1)}>Next</Button>
      </div>
    </div>
  )
}

function Flashcards({ content }: { content: Content }) {
  const pairs = parsePairs(content.pairs)
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const pair = pairs[index]
  if (!pair) return null
  const go = (next: number) => { setIndex(next); setFlipped(false) }
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setFlipped(!flipped)}
        className="flex min-h-56 w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-border bg-background px-5 py-8 text-center transition-colors hover:border-foreground/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="text-xl font-semibold leading-snug [overflow-wrap:anywhere]">{flipped ? pair.match : pair.term}</span>
        <span className="font-sans text-sm text-muted-foreground">{flipped ? "Show the front" : "Show the back"}</span>
      </button>
      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" disabled={index === 0} onClick={() => go(index - 1)}>Back</Button>
        <span className="font-sans text-sm tabular-nums text-muted-foreground">{index + 1} of {pairs.length}</span>
        <Button variant="outline" disabled={index === pairs.length - 1} onClick={() => go(index + 1)}>Next</Button>
      </div>
    </div>
  )
}

function DocumentText({ content }: { content: Content }) {
  return (
    <div className="space-y-4">
      {readString(content.excerpt) && <p className={TEXT_CLASS}>{readString(content.excerpt)}</p>}
      {records(content.sections).map((section, index) => (
        <section key={index}>
          {readString(section.heading) && <h4 className="mb-1.5 text-lg">{readString(section.heading)}</h4>}
          <p className={TEXT_CLASS}>{readString(section.body)}</p>
        </section>
      ))}
      <SafeLink url={readString(content.url)}>Open the document</SafeLink>
    </div>
  )
}

function Source({ content }: { content: Content }) {
  const from = [readString(content.creator), readString(content.year), readString(content.citationTitle), readString(content.locator)].filter(Boolean).join(", ")
  return (
    <div className="space-y-3">
      {readString(content.excerpt) && <blockquote className={`${TEXT_CLASS} border-l-2 border-primary pl-4`}>{readString(content.excerpt)}</blockquote>}
      {from && <p className={NOTE_CLASS}>{from}</p>}
      {readString(content.context) && <p className={NOTE_CLASS}>{readString(content.context)}</p>}
      <SafeLink url={readString(content.sourceUrl) || readString(content.url)}>Open the source</SafeLink>
    </div>
  )
}

function Sources({ content }: { content: Content }) {
  return (
    <ul className="space-y-3">
      {records(content.entries).map((entry, index) => (
        <li key={index} className="text-base leading-relaxed">
          <span className="font-medium">{readString(entry.title)}</span>
          <span className="text-muted-foreground"> {[readString(entry.creator), readString(entry.year)].filter(Boolean).join(", ")}</span>
          <span className="block"><SafeLink url={readString(entry.url)}>Open the source</SafeLink></span>
        </li>
      ))}
    </ul>
  )
}

function Table({ content }: { content: Content }) {
  const columns = Array.isArray(content.columns) ? content.columns.map(String) : []
  const rows = Array.isArray(content.rows) ? content.rows.filter(Array.isArray) : []
  return (
    <div className="overflow-x-auto rounded-xl border border-border" tabIndex={0} role="region" aria-label={readString(content.title) || "Table"}>
      <table className="w-full border-collapse text-left text-base">
        <thead className="bg-muted font-sans text-sm">
          <tr>{columns.map((column, index) => <th key={index} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">{column}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-t border-border">
              {columns.map((_, cell) => <td key={cell} className="px-4 py-3">{String((row as unknown[])[cell] ?? "")}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Timeline({ content }: { content: Content }) {
  return (
    <ol className="ml-1.5 border-l-2 border-border">
      {records(content.events).map((event, index) => (
        <li key={index} className="relative pb-6 pl-6 last:pb-0">
          <span aria-hidden className="absolute -left-[7px] top-1.5 h-3 w-3 rounded-full border-2 border-background bg-primary" />
          <p className="font-sans text-sm font-semibold text-primary">{readString(event.date)}</p>
          <p className="mt-0.5 text-[17px] font-semibold leading-snug">{readString(event.label)}</p>
          {readString(event.description) && <p className="mt-1 text-base leading-relaxed text-muted-foreground">{readString(event.description)}</p>}
        </li>
      ))}
    </ol>
  )
}

function Snippet({ content }: { content: Content }) {
  return (
    <figure>
      <pre tabIndex={0} className="overflow-x-auto rounded-xl bg-muted p-4 font-mono text-sm leading-relaxed">{readString(content.code)}</pre>
      <Caption content={content} />
    </figure>
  )
}

/** Cards that draw themselves, reused as the teacher sees them. */
function Drawn({ card }: { card: DroppedCard }) {
  if (card.cardType === "map" || card.cardType === "diagram") {
    const Renderer = resolveCardRenderer(DEFAULT_CARD_REGISTRY, card.cardType, "preview")
    // eslint-disable-next-line react-hooks/static-components -- registry entries are static component references.
    if (Renderer) return <Renderer card={card} mode="preview" />
  }
  return <CardTypePreview cardType={card.cardType} content={card.content} hideTitle />
}

export const materialTitle = (card: DroppedCard) => readString(card.content.title).trim() || CARD_TYPE_META[card.cardType]?.label || ""

/** A text card only has the heading its teacher gave it, and not when the text opens with the same words. */
export function showsTitle({ cardType, content }: DroppedCard) {
  if (cardType !== "text") return true
  const title = readString(content.title).trim()
  return title !== "" && title !== CARD_TYPE_META.text?.label && !htmlToPlainText(readString(content.text)).startsWith(title)
}

/** Something to read, watch or explore, sized for reading on any screen. */
export function Material({ card }: { card: DroppedCard }) {
  const { content } = card
  switch (card.cardType) {
    case "text": return <RichText html={readString(content.text)} />
    case "image": return <Picture content={content} />
    case "video": return <Film content={content} />
    case "audio": return <Sound content={content} />
    case "slides": return <Slides content={content} />
    case "flashcards": return <Flashcards content={content} />
    case "document": return <DocumentText content={content} />
    case "source-excerpt":
    case "citation": return <Source content={content} />
    case "bibliography": return <Sources content={content} />
    case "table": return <Table content={content} />
    case "timeline": return <Timeline content={content} />
    case "code-snippet": return <Snippet content={content} />
    case "rich-sim": return <SimulationView content={content} />
    case "village-3d": return <SceneView content={content} />
    case "model-3d": return <ModelView content={content} />
    default: return <Drawn card={card} />
  }
}
