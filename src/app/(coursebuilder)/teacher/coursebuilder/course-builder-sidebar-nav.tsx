import { SectionList, type SectionListProps } from "./section-list"

export function CourseBuilderSidebarNav(props: SectionListProps) {
  return (
    <aside className="no-scrollbar hidden w-60 shrink-0 overflow-y-auto border-r border-border bg-background px-3 py-5 md:block">
      <SectionList {...props} />
    </aside>
  )
}
