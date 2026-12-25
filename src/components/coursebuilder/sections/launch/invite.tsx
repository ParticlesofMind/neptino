"use client"

import { useState } from "react"
import { Check, Copy, Share2 } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function Invite({ link, canJoin, approval }: { link: string; canJoin: boolean; approval: boolean }) {
  const [copied, setCopied] = useState(false)
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function"

  async function copy() {
    await navigator.clipboard.writeText(link)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  if (!canJoin) {
    return <p className="rounded-2xl bg-surface p-5 text-base in-app:rounded-none in-app:bg-transparent in-app:p-0 leading-relaxed">Set the course to Open to get a link and a QR code for your students.</p>
  }
  return (
    <section aria-labelledby="launch-invite" className="rounded-2xl bg-surface p-5 in-app:rounded-none in-app:bg-transparent in-app:p-0">
      <h3 id="launch-invite" className="text-lg">Invite students</h3>
      <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">They sign in or make an account, and {approval ? "ask to join when they open the link." : "join as soon as they open the link."}</p>
      <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="w-fit self-center rounded-xl bg-white p-3 in-app:max-sm:self-start in-app:rounded-none in-app:p-0"><QRCodeSVG value={link} size={176} marginSize={1} className="in-app:-m-1.5" title="QR code to join this course" /></div>
        <div className="min-w-0 flex-1 space-y-3">
          <Input aria-label="Link to join" readOnly value={link} onFocus={(event) => event.target.select()} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void copy()}>
              {copied ? <Check aria-hidden className="h-4 w-4" /> : <Copy aria-hidden className="h-4 w-4" />}
              {copied ? "Copied" : "Copy link"}
            </Button>
            {canShare && (
              <Button variant="outline" onClick={() => void navigator.share({ url: link }).catch(() => undefined)}>
                <Share2 aria-hidden className="h-4 w-4" /> Share
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
