"use client"

import type { ReactNode } from "react"
import { ChevronRight, Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import { CARD_TYPE_META } from "../cards/CardTypePreview"
import { CARD_TYPE_COLORS, TYPE_ICONS, TYPE_LABEL } from "../sidebar/files-browser-data"
import type { CardType } from "../types"

export const cardTypeLabel = (type: CardType) => TYPE_LABEL[type] ?? CARD_TYPE_META[type]?.label ?? type

/** One card as a full-width, finger-sized row. */
export function CardRow({
  type,
  title,
  detail,
  imageUrl,
  onClick,
  trailing,
  className,
}: {
  type: CardType
  title: string
  detail?: string
  imageUrl?: string
  onClick: () => void
  trailing?: ReactNode
  className?: string
}) {
  const Icon = TYPE_ICONS[type] ?? CARD_TYPE_META[type].icon
  const colors = CARD_TYPE_COLORS[type]
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left in-app:px-0 transition-colors active:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
        className,
      )}
    >
      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg", colors.bg, colors.text, !imageUrl && "in-app:w-6 in-app:bg-transparent in-app:text-foreground")}>
        {imageUrl
          // eslint-disable-next-line @next/next/no-img-element -- teacher-supplied URL from any host
          ? <img src={imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
          : <Icon size={18} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[15px] font-medium leading-snug text-foreground">{title}</span>
        <span className="line-clamp-2 text-[13px] leading-snug text-muted-foreground">{detail ?? cardTypeLabel(type)}</span>
      </span>
      {trailing === undefined ? <ChevronRight size={18} aria-hidden className="shrink-0 text-muted-foreground/60" /> : trailing}
    </button>
  )
}

export function AddRow({ label, name, onClick }: { label: string; name: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={name}
      className="flex min-h-12 w-full items-center gap-3 px-3 text-left in-app:px-0 font-sans text-[15px] font-medium text-primary transition-colors active:bg-primary/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/8 in-app:w-6 in-app:bg-transparent">
        <Plus size={18} aria-hidden />
      </span>
      {label}
    </button>
  )
}
