import { Suspense, lazy, type ComponentType } from "react"
import type { CanvasPageConfig } from "@/lib/page-config"
import type { CourseCreatedData } from "@/components/coursebuilder/builder-types"
import { EssentialsSection } from "@/components/coursebuilder/sections/essentials-section"
import { type SectionId, Placeholder } from "./page-section-registry"

/*
 * Each section is its own download. Essentials ships with the page because it
 * is always the first one shown; the rest are fetched when idle or opened.
 */
type CourseSection = ComponentType<{ courseId: string | null }>

const load = {
  context: () => import("@/components/coursebuilder/sections/context-section").then((m) => ({ default: m.ContextSection })),
  students: () => import("@/components/coursebuilder/sections/students-section").then((m) => ({ default: m.StudentsSection })),
  pedagogy: () => import("@/components/coursebuilder/sections/pedagogy-section").then((m) => ({ default: m.PedagogySection })),
  interface: () => import("@/components/coursebuilder/sections/interface-section").then((m) => ({ default: m.InterfaceSection })),
  templates: () => import("@/components/coursebuilder/sections/templates-section").then((m) => ({ default: m.TemplatesSection })),
  schedule: () => import("@/components/coursebuilder/sections/schedule-section").then((m) => ({ default: m.ScheduleSection })),
  resources: () => import("@/components/coursebuilder/sections/resources-section").then((m) => ({ default: m.ResourcesSection })),
  curriculum: () => import("@/components/coursebuilder/sections/curriculum-section").then((m) => ({ default: m.CurriculumSection })),
  llm: () => import("@/components/coursebuilder/sections/llm-section").then((m) => ({ default: m.LLMSection })),
  visibility: () => import("@/components/coursebuilder/sections/visibility-section").then((m) => ({ default: m.VisibilitySection })),
  marketplace: () => import("@/components/coursebuilder/sections/marketplace-section").then((m) => ({ default: m.MarketplaceSection })),
  pricing: () => import("@/components/coursebuilder/sections/pricing-section").then((m) => ({ default: m.PricingSection })),
  integrations: () => import("@/components/coursebuilder/sections/integrations-section").then((m) => ({ default: m.IntegrationsSection })),
  communication: () => import("@/components/coursebuilder/sections/communication-section").then((m) => ({ default: m.CommunicationSection })),
  "data-management": () => import("@/components/coursebuilder/sections/data-management-section").then((m) => ({ default: m.DataManagementSection })),
  advanced: () => import("@/components/coursebuilder/sections/advanced-section").then((m) => ({ default: m.AdvancedSection })),
}
const loadClassification = () => import("@/components/coursebuilder/sections/classification-section").then((m) => ({ default: m.ClassificationSection }))
const loadPageSetup = () => import("@/components/coursebuilder/sections/page-setup-section").then((m) => ({ default: m.PageSetupSection }))

const SECTIONS = Object.fromEntries(
  Object.entries(load).map(([id, loader]) => [id, lazy<CourseSection>(loader)]),
)
const ClassificationSection = lazy(loadClassification)
const PageSetupSection = lazy(loadPageSetup)

export const CreateEditorLayout = lazy(
  () => import("@/components/coursebuilder/create/CreateEditorLayout").then((m) => ({ default: m.CreateEditorLayout })),
)
export const PreviewView = lazy(
  () => import("@/components/coursebuilder/sections/preview-view").then((m) => ({ default: m.PreviewView })),
)
export const LaunchView = lazy(
  () => import("@/components/coursebuilder/sections/launch-view").then((m) => ({ default: m.LaunchView })),
)

/** Download the setup sections in the background so that switching is instant. */
export function preloadSetupSections() {
  void Promise.allSettled([loadClassification(), loadPageSetup(), ...Object.values(load).map((fn) => fn())])
}

export function SectionSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="h-full w-full px-4 pt-6 motion-safe:animate-pulse sm:px-6 lg:px-8 lg:pt-8">
      <div className="h-7 w-44 rounded-md bg-muted" />
      <div className="mt-3 h-4 w-64 max-w-full rounded bg-muted" />
      <div className="mt-9 max-w-2xl space-y-5">
        <div className="h-11 rounded-lg bg-muted" />
        <div className="h-11 rounded-lg bg-muted" />
        <div className="h-28 rounded-lg bg-muted" />
      </div>
    </div>
  )
}

export interface SectionContentProps {
  id: SectionId
  onCourseCreated: (courseId: string, data: CourseCreatedData) => void
  courseCreatedData: CourseCreatedData | null
  initialEssentials: CourseCreatedData | null
  courseId: string | null
  pageConfig?: CanvasPageConfig | null
  onPageConfigChange?: (cfg: CanvasPageConfig) => void
}

function ActiveSection({
  id,
  onCourseCreated,
  courseCreatedData,
  initialEssentials,
  courseId,
  pageConfig,
  onPageConfigChange,
}: SectionContentProps) {
  if (id === "essentials") {
    return <EssentialsSection onCourseCreated={onCourseCreated} initialData={initialEssentials} courseId={courseId} />
  }
  if (id === "classification") {
    return <ClassificationSection courseCreatedData={courseCreatedData} courseId={courseId} />
  }
  if (id === "page-setup") {
    return <PageSetupSection key={`${courseId ?? "new"}-${pageConfig?.pageCount ?? 1}`} courseId={courseId} initialConfig={pageConfig} onSaved={onPageConfigChange} />
  }
  const Section = SECTIONS[id]
  return Section ? <Section courseId={courseId} /> : <Placeholder />
}

export function SectionContent(props: SectionContentProps) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <ActiveSection {...props} />
    </Suspense>
  )
}
