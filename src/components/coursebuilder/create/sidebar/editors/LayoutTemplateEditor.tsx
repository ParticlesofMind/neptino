"use client"

import { DndContext, useDndMonitor, useDraggable, useDroppable } from "@dnd-kit/core"
import { X } from "lucide-react"
import { useCallback, useMemo, useState } from "react"

import { CARD_TYPE_META } from "../../cards/card-type-registry"
import { CardTypePreview } from "../../cards/CardTypePreview"
import { LAYOUT_DEFS, type LayoutKind, type SlotSpec } from "../../cards/card-types/LayoutCard"
import type { CardType } from "../../types"
import { getSampleCardContent } from "../../utils/cardDefaults"

interface LayoutTemplateEditorProps {
  cardType: CardType
  content: Record<string, unknown>
  onChange: (key: string, value: unknown) => void
}

type LayoutEditorSlotDraftEntry = CardType | { cardType: CardType; title?: string }

interface LayoutEditorDragData {
  type: "layout-editor-item"
  cardType: CardType
}

function isLayoutCardType(cardType: unknown): cardType is CardType {
  return typeof cardType === "string" && cardType.startsWith("layout-")
}

function extractLayoutKind(cardType: CardType): LayoutKind {
  const kind = cardType.replace("layout-", "") as LayoutKind
  return kind in LAYOUT_DEFS ? kind : "split"
}

function slotAcceptsText(slot: SlotSpec): string {
  if (!slot.accepts.length) return "Any"
  if (slot.accepts.length > 6) return "Any"
  return slot.accepts.map((type) => CARD_TYPE_META[type].label).join(" / ")
}

function readSlotDraftCardType(entry: LayoutEditorSlotDraftEntry): CardType {
  return typeof entry === "string" ? entry : entry.cardType
}

function readSlotDraftFromContent(content: Record<string, unknown>): Record<string, LayoutEditorSlotDraftEntry[]> {
  const rawDraft = content.slotDraft
  if (rawDraft && typeof rawDraft === "object") {
    return rawDraft as Record<string, LayoutEditorSlotDraftEntry[]>
  }

  const rawSlots = content.slots
  if (!rawSlots || typeof rawSlots !== "object") return {}

  return Object.fromEntries(
    Object.entries(rawSlots as Record<string, unknown>).map(([slotKey, entries]) => [
      slotKey,
      Array.isArray(entries)
        ? entries.flatMap((entry): LayoutEditorSlotDraftEntry[] => {
          if (!entry || typeof entry !== "object") return []
          const card = entry as { cardType?: unknown; content?: Record<string, unknown> }
          if (typeof card.cardType !== "string") return []
          const title = typeof card.content?.title === "string" ? card.content.title : undefined
          return [{ cardType: card.cardType as CardType, title }]
        })
        : [],
    ]),
  )
}

function isDropAllowed(slot: SlotSpec, droppedType: CardType): boolean {
  if ((slot.constraint ?? "soft") === "soft") return true
  if (!slot.accepts.length) return true
  return slot.accepts.includes(droppedType)
}

function PaletteItem({ cardType }: { cardType: CardType }) {
  const meta = CARD_TYPE_META[cardType]
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `layout-editor-palette:${cardType}`,
    data: {
      type: "layout-editor-item",
      cardType,
    } as LayoutEditorDragData,
  })

  return (
    <button
      ref={setNodeRef}
      type="button"
      className={[
        "flex items-center gap-2 rounded-md border border-neutral-200 bg-white px-2 py-1.5 text-left text-[13px] text-neutral-700 transition-all",
        isDragging ? "opacity-55" : "hover:border-neutral-300 hover:bg-neutral-50",
      ].join(" ")}
      {...attributes}
      {...listeners}
    >
      <span className="flex h-5 w-5 items-center justify-center rounded border border-neutral-200 bg-neutral-50">
        <meta.icon size={11} className="text-neutral-600" />
      </span>
      <span className="truncate">{meta.label}</span>
    </button>
  )
}

function SlotDropzone({
  layoutCardType,
  slot,
  slotKey,
  items,
  options,
  onAdd,
  onRemove,
}: {
  layoutCardType: CardType
  slot: SlotSpec
  slotKey: string
  items: LayoutEditorSlotDraftEntry[]
  /** Card types this slot takes, for adding by tap. */
  options: CardType[]
  onAdd: (slotKey: string, type: CardType) => void
  onRemove: (slotKey: string, index: number) => void
}) {
  const { isOver, setNodeRef } = useDroppable({
    id: `layout-editor-slot:${layoutCardType}:${slotKey}`,
    data: { slotKey },
  })

  return (
    <div
      ref={setNodeRef}
      style={{
        gridArea: slot.gridArea,
        minHeight: slot.minHeight,
      }}
      className={[
        "rounded-lg border border-dashed p-2 transition-all",
        isOver
          ? "border-primary/50 bg-primary/5"
          : "border-neutral-200 bg-white",
      ].join(" ")}
    >
      <div className="mb-1">
        <p className="text-[13px] font-medium text-neutral-700">{slot.label}</p>
        <p className="text-[13px] text-muted-foreground">{slot.role} • {slot.sizeClass ?? "Auto"}</p>
        <p className="text-[13px] text-muted-foreground">{slotAcceptsText(slot)}</p>
      </div>

      {items.length === 0 ? (
        <div className="rounded-md border border-dashed border-neutral-200 bg-neutral-50 px-2 py-2 max-lg:hidden pointer-coarse:hidden">
          <p className="text-[13px] text-muted-foreground">Drop component</p>
        </div>
      ) : (
        <div className="space-y-1">
          {items.map((item, index) => {
            const itemType = readSlotDraftCardType(item)
            const meta = CARD_TYPE_META[itemType]
            const itemTitle = typeof item === "string" ? meta.label : item.title ?? meta.label
            const previewContent = getSampleCardContent(itemType, itemTitle)
            return (
              <div
                key={`${slotKey}:${itemType}:${index}`}
                className="overflow-hidden rounded-md border border-neutral-200 bg-white"
              >
                <div className="flex items-center justify-between border-b border-neutral-100 px-2 py-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="flex h-4 w-4 items-center justify-center rounded border border-neutral-200 bg-neutral-50">
                      <meta.icon size={10} className="shrink-0 text-neutral-600" />
                    </span>
                    <span className="truncate text-[13px] text-neutral-700">{itemTitle}</span>
                  </div>
                  <button
                    type="button"
                    className="flex items-center justify-center rounded p-0.5 text-muted-foreground pointer-coarse:h-10 pointer-coarse:w-10 hover:bg-neutral-100 hover:text-neutral-600"
                    onClick={() => onRemove(slotKey, index)}
                    aria-label="Remove slot item"
                  >
                    <X size={10} />
                  </button>
                </div>
                <div className="max-h-44 overflow-auto p-2">
                  <CardTypePreview cardType={itemType} content={previewContent} hideTitle />
                </div>
              </div>
            )
          })}
        </div>
      )}
      {(slot.maxCards == null || items.length < slot.maxCards) && (
        <select
          value=""
          aria-label={`Add a component to ${slot.label}`}
          onChange={(event) => onAdd(slotKey, event.target.value as CardType)}
          className="mt-1.5 h-11 w-full rounded-lg border border-border bg-background px-3 text-base text-primary outline-none focus-visible:border-primary lg:pointer-fine:hidden"
        >
          <option value="" disabled>Add a component</option>
          {options.map((type) => <option key={type} value={type}>{CARD_TYPE_META[type].label}</option>)}
        </select>
      )}
    </div>
  )
}

function LayoutTemplateEditorContent({ cardType, content, onChange }: LayoutTemplateEditorProps) {
  const kind = isLayoutCardType(cardType) ? extractLayoutKind(cardType) : "split"
  const def = LAYOUT_DEFS[kind]
  const [message, setMessage] = useState<string>("")

  const slotDraft = useMemo(() => {
    return readSlotDraftFromContent(content)
  }, [content])

  const paletteTypes = useMemo(() => {
    return (Object.keys(CARD_TYPE_META) as CardType[])
      .filter((type) => !type.startsWith("layout-"))
  }, [])

  const removeFromSlot = useCallback((slotKey: string, index: number) => {
    const existing = slotDraft[slotKey] ?? []
    const nextItems = existing.filter((_, i) => i !== index)
    const nextDraft = { ...slotDraft, [slotKey]: nextItems }
    onChange("slotDraft", nextDraft)
  }, [onChange, slotDraft])

  const addToSlot = useCallback((slotKey: string, type: CardType) => {
    const slot = def.slots[Number(slotKey)]
    if (!slot) return

    if (!isDropAllowed(slot, type)) {
      setMessage(slot.incompatibleHint ?? "This slot does not accept the selected component.")
      return
    }

    const existing = slotDraft[slotKey] ?? []
    if (slot.maxCards != null && existing.length >= slot.maxCards) {
      setMessage("This slot is full.")
      return
    }

    onChange("slotDraft", { ...slotDraft, [slotKey]: [...existing, type] })
    setMessage("")
  }, [def, onChange, slotDraft])

  useDndMonitor({
    onDragEnd: (event) => {
      const activeData = event.active.data.current as LayoutEditorDragData | undefined
      if (activeData?.type !== "layout-editor-item") return

      const overId = String(event.over?.id ?? "")
      const prefix = `layout-editor-slot:${cardType}:`
      if (overId.startsWith(prefix)) addToSlot(overId.slice(prefix.length), activeData.cardType)
    },
  })

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white">
      <div className="grid min-h-0 flex-1 gap-0 lg:pointer-fine:grid-cols-[11rem_1fr]">
        <aside className="border-r border-neutral-200 bg-white p-2 max-lg:hidden pointer-coarse:hidden">
          <p className="mb-2 text-[13px] font-medium text-muted-foreground">Components</p>
          <div className="grid max-h-full grid-cols-1 gap-1 overflow-auto pr-1">
            {paletteTypes.map((type) => (
              <PaletteItem key={type} cardType={type} />
            ))}
          </div>
        </aside>

        <section className="min-h-0 overflow-auto p-2">
          <div className="mb-2 rounded-md border border-neutral-200 bg-white px-2.5 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-neutral-800">{def.label} layout</p>
                <p className="text-[13px] text-muted-foreground max-lg:hidden pointer-coarse:hidden">Drag components into slots to preview the composition.</p>
              </div>
              <div className="min-w-0 flex-1 max-w-[18rem]">
                <input
                  type="text"
                  value={typeof content.title === "string" ? content.title : ""}
                  onChange={(event) => onChange("title", event.target.value)}
                  placeholder="Composition name"
                  aria-label="Composition name"
                  className="h-8 w-full rounded-md border border-neutral-200 bg-white px-2 text-[13px] text-neutral-700 outline-none max-lg:h-11 max-lg:text-base focus:border-primary/40"
                />
              </div>
            </div>
            {message && <p className="mt-1 text-[13px] text-amber-700">{message}</p>}
          </div>

          <div
            style={def.gridStyle}
            className="rounded-md border border-neutral-200 bg-white p-2 max-lg:!flex max-lg:flex-col max-lg:!gap-3"
          >
            {def.slots.map((slot, idx) => {
              const slotKey = String(idx)
              const items = slotDraft[slotKey] ?? []
              return (
                <SlotDropzone
                  key={slotKey}
                  layoutCardType={cardType}
                  slot={slot}
                  slotKey={slotKey}
                  items={items}
                  options={paletteTypes.filter((type) => isDropAllowed(slot, type))}
                  onAdd={addToSlot}
                  onRemove={removeFromSlot}
                />
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}

export function LayoutTemplateEditor(props: LayoutTemplateEditorProps) {
  return (
    <DndContext>
      <LayoutTemplateEditorContent {...props} />
    </DndContext>
  )
}
