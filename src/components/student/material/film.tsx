"use client"

import { useState } from "react"
import { Play } from "lucide-react"
import { extractYouTubeId, resolveVideoEmbedUrl, type VideoAspectRatio } from "@/components/coursebuilder/create/sidebar/editors/video-utils"
import { readNumber, readString } from "@/lib/student-work/card-content"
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
  return (
    <figure className="@container ink">
      <div className="relative mx-auto max-h-[85dvh] overflow-hidden bg-black" style={{ aspectRatio }}>
        {!embed ? (
          <video src={start > 0 ? `${url}#t=${start}` : url} controls playsInline preload="metadata" poster={poster || undefined} aria-label={title} className="absolute inset-0 h-full w-full object-contain">
            {captions && <track kind="captions" src={captions} default />}
          </video>
        ) : playing ? (
          <iframe src={embed} title={title} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen className="absolute inset-0 h-full w-full" />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 h-full w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {poster && <img src={poster} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-75 transition-[scale,opacity] duration-700 group-hover:scale-[1.02] group-hover:opacity-90" />}
            <span className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#0e1116] transition-transform duration-300 group-hover:scale-105 @2xl:h-24 @2xl:w-24">
              <Play aria-hidden className="ml-1 h-8 w-8 fill-current" />
            </span>
            <span className="sr-only">Play {title}</span>
          </button>
        )}
      </div>
      <Caption content={content} />
    </figure>
  )
}

export function Embed({ content }: ViewerProps) {
  const url = readString(content.url)
  if (!/^https:/i.test(url)) return null
  return (
    <figure className="@container bg-surface">
      <iframe
        src={url}
        title={readString(content.title) || "Embedded page"}
        loading="lazy"
        allow="fullscreen"
        sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
        className="block h-[min(42rem,75dvh)] w-full bg-background"
      />
      <Caption content={content} />
    </figure>
  )
}
