"use client"

import { useEffect, useState } from "react"
import Lottie from "lottie-react"
import { readString } from "@/lib/student-work/card-content"
import { Caption, type ViewerProps } from "./parts"

/** A short animation: Lottie JSON, or a GIF or SVG shown as a picture. */
export default function MotionPicture({ content }: ViewerProps) {
  const url = readString(content.url)
  const isLottie = /\.(json|lottie)(\?|$)/i.test(url)
  const [data, setData] = useState<unknown>(null)
  useEffect(() => {
    if (!isLottie) return
    const stop = new AbortController()
    fetch(url, { signal: stop.signal }).then((reply) => reply.json()).then(setData).catch(() => undefined)
    return () => stop.abort()
  }, [isLottie, url])
  if (!url) return null
  return (
    <figure className="@container">
      {isLottie
        ? <div className="mx-auto min-h-64 max-w-2xl py-6">{data ? <Lottie animationData={data} loop={content.loop !== false} /> : null}</div>
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={url} alt={readString(content.alt) || readString(content.title)} loading="lazy" className="mx-auto max-h-[75dvh] w-full rounded-[2px] bg-surface object-contain" />}
      <Caption content={content} />
    </figure>
  )
}
