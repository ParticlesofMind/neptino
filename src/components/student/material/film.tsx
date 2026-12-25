"use client"

import { useEffect, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { Play, X } from "lucide-react"
import { extractYouTubeId, resolveVideoEmbedUrl, type VideoAspectRatio } from "@/components/coursebuilder/create/sidebar/editors/video-utils"
import { readNumber, readString } from "@/lib/student-work/card-content"
import { inApp, tellApp } from "@/lib/app/host"
import { Caption, type ViewerProps } from "./parts"

const RATIOS: Record<VideoAspectRatio, string> = { "16:9": "16 / 9", "4:3": "4 / 3", "1:1": "1", "9:16": "9 / 16" }

/** A film at the full width of the lesson. Nothing loads from YouTube or Vimeo before the student presses play. */
export function Film({ content }: ViewerProps) {
  const [playing, setPlaying] = useState(false)
  const url = readString(content.url).replace(/youtube\.com\/(?:embed|shorts|live)\//, "youtu.be/")
  if (!url) return null
  const title = readString(content.title) || "Video"
  const start = readNumber(content.startAtSeconds, 0)
  const youtube = extractYouTubeId(url)
  const embed = resolveVideoEmbedUrl(url, { startAtSeconds: start, autoplay: true, showControls: true })?.replace("www.youtube.com", "www.youtube-nocookie.com")
  const poster = readString(content.poster) || (youtube ? `https://i.ytimg.com/vi/${youtube}/hqdefault.jpg` : "")
  const captions = readString(content.captionsUrl)
  const aspectRatio = RATIOS[(readString(content.aspectRatio) || "16:9") as VideoAspectRatio] ?? RATIOS["16:9"]
  const onWholeScreen = inApp()
  const file = (
    <video src={start > 0 ? `${url}#t=${start}` : url} controls playsInline autoPlay={onWholeScreen} onEnded={() => setPlaying(false)} preload="metadata" poster={poster || undefined} aria-label={title} className="absolute inset-0 h-full w-full object-contain">
      {captions && <track kind="captions" src={captions} default />}
    </video>
  )
  const player = embed ? <iframe src={embed} title={title} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen className="absolute inset-0 h-full w-full" /> : file
  return (
    <figure className="@container">
      {playing && onWholeScreen && <WholeScreen isWide={!["1", "9 / 16"].includes(aspectRatio)} onClose={() => setPlaying(false)}>{player}</WholeScreen>}
      <div className="relative mx-auto max-h-[85dvh] overflow-hidden rounded-[2px] bg-black" style={{ aspectRatio }}>
        {!onWholeScreen && (!embed || playing) ? player : (
          <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 h-full w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {poster && <img src={poster} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-75 transition-[scale,opacity] duration-700 group-hover:scale-[1.02] group-hover:opacity-90" />}
            {!poster && !embed && <video src={`${url}#t=${start || 0.1}`} muted playsInline preload="metadata" aria-hidden tabIndex={-1} className="pointer-events-none absolute inset-0 h-full w-full object-cover" />}
            <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-black/30 text-white backdrop-blur-sm transition-transform duration-300 group-hover:scale-105 @2xl:h-20 @2xl:w-20">
              <Play aria-hidden className="ml-1 h-7 w-7 fill-current" />
            </span>
            <span className="sr-only">Play {title}</span>
          </button>
        )}
      </div>
      <Caption content={content} />
    </figure>
  )
}

/** In the iPhone app a film takes the whole phone, which turns on its side for it. */
function WholeScreen({ isWide, onClose, children }: { isWide: boolean; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!isWide) return
    tellApp({ type: "wide", on: true })
    return () => tellApp({ type: "wide", on: false })
  }, [isWide])
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Video" className="fixed inset-0 z-[100] animate-fade-in bg-black">
      {children}
      <button type="button" aria-label="Close the video" onClick={onClose} className="absolute left-[max(1rem,env(safe-area-inset-left,0px))] top-[max(1rem,env(safe-area-inset-top,0px))] flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white">
        <X aria-hidden className="h-5 w-5" />
      </button>
    </div>,
    document.body,
  )
}

export function Embed({ content }: ViewerProps) {
  const url = readString(content.url)
  if (!/^https:/i.test(url)) return null
  return (
    <figure className="@container">
      <iframe
        src={url}
        title={readString(content.title) || "Embedded page"}
        loading="lazy"
        allow="fullscreen"
        sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
        className="block h-[min(42rem,75dvh)] w-full rounded-[2px] bg-surface"
      />
      <Caption content={content} />
    </figure>
  )
}
