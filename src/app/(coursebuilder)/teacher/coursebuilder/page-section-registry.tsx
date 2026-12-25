"use client"
// Section navigation data, types, and helper components for the course builder page.

import React from "react"
import {
  Brain,
  Braces,
  FileText,
  AlignJustify,
  Users,
  BookOpen,
  LayoutTemplate,
  Calendar,
  BookMarked,
  Eye,
  Store,
  DollarSign,
  Plug,
  MessageSquare,
  Layers,
  Monitor,
  Database,
  Settings,
} from "lucide-react"
import { Eye as PreviewIcon, PenTool, Rocket, SlidersHorizontal } from "lucide-react"
import type { View } from "@/components/coursebuilder/builder-types"

export type SectionId = string

export const VIEW_SEQUENCE: View[] = ["setup", "create", "preview", "launch"]

export const VIEW_LABELS: Record<View, string> = {
  setup:   "Setup",
  create:  "Canvas",
  preview: "Preview",
  launch:  "Launch",
}

export const VIEW_ICONS: Record<View, React.ComponentType<{ className?: string }>> = {
  setup:   SlidersHorizontal,
  create:  PenTool,
  preview: PreviewIcon,
  launch:  Rocket,
}

export function isView(value: string | null): value is View {
  return typeof value === "string" && VIEW_SEQUENCE.includes(value as View)
}

export interface SectionItem {
  id: SectionId
  label: string
  icon: React.ComponentType<{ className?: string }>
}

export interface SectionGroup {
  heading: string
  items: SectionItem[]
}

export function hasText(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0
}

// ─── Section registry ─────────────────────────────────────────────────────────

export function getSections(): SectionGroup[] {
  return [
    {
      heading: "Required",
      items: [
        { id: "essentials", label: "Essentials", icon: FileText },
        { id: "classification", label: "Classification", icon: AlignJustify },
        { id: "schedule", label: "Schedule", icon: Calendar },
        { id: "curriculum", label: "Curriculum", icon: BookMarked },
      ],
    },
    {
      heading: "Optional",
      items: [
        { id: "students", label: "Students", icon: Users },
        { id: "pedagogy", label: "Pedagogy", icon: BookOpen },
        { id: "templates", label: "Templates", icon: LayoutTemplate },
        { id: "resources", label: "Resources", icon: BookOpen },
        { id: "page-setup", label: "Page setup", icon: Layers },
        { id: "llm", label: "AI model", icon: Brain },
        { id: "context", label: "Context", icon: Braces },
        { id: "interface", label: "Interface", icon: Monitor },
      ],
    },
    {
      heading: "Publish",
      items: [
        { id: "visibility", label: "Visibility", icon: Eye },
        { id: "marketplace", label: "Marketplace", icon: Store },
        { id: "pricing", label: "Pricing", icon: DollarSign },
        { id: "integrations", label: "Integrations", icon: Plug },
        { id: "communication", label: "Communication", icon: MessageSquare },
      ],
    },
    {
      heading: "Advanced",
      items: [
        { id: "data-management", label: "Data management", icon: Database },
        { id: "advanced", label: "Delete course", icon: Settings },
      ],
    },
  ]
}

export function getSetupSectionIds() {
  return getSections().find((group) => group.heading === "Required")?.items.map((item) => item.id) ?? []
}

export const ALL_SECTION_IDS = getSections().flatMap((group) => group.items.map((item) => item.id))

export function getSectionLabel(id: SectionId): string {
  return getSections().flatMap((group) => group.items).find((item) => item.id === id)?.label ?? ""
}

export function isSectionId(value: string | null): value is SectionId {
  return typeof value === "string" && ALL_SECTION_IDS.includes(value)
}

export function Placeholder() {
  return (
    <div className="space-y-6">
      <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-border text-center">
        <p className="text-sm text-muted-foreground">This section is under construction.</p>
      </div>
    </div>
  )
}
