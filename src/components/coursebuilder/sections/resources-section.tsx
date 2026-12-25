"use client"

import { SetupSection, useCourseSetting } from "@/components/coursebuilder"
import { Select } from "@/components/ui/input"
import {
  RESOURCE_PRIORITY_OPTIONS,
  mergeResourcePreferences,
  type ResourcePreference,
  type ResourcePriority,
} from "@/lib/curriculum/resources"
import { SectionBody } from "./section-body"

const read = (settings: Record<string, unknown>) =>
  mergeResourcePreferences(Array.isArray(settings.resources_preferences) ? settings.resources_preferences as ResourcePreference[] : null)

const write = (resources: ResourcePreference[]) => ({
  resources_preferences: resources,
  resources_preferences_confirmed: true,
  resources_preferences_confirmed_at: new Date().toISOString(),
})

export function ResourcesSection({ courseId }: { courseId: string | null }) {
  const { value: resources, change } = useCourseSetting({ courseId, column: "generation_settings", read, write })

  function setPriority(id: string, priority: ResourcePriority) {
    change((resources ?? []).map((resource) => resource.id === id ? { ...resource, priority } : resource))
  }

  return (
    <SetupSection title="Sources" description="Which open sources the AI should prefer when it drafts your curriculum.">
      <SectionBody loading={!resources}>
        <ul className="divide-y divide-border">
          {resources?.map((resource) => (
            <li key={resource.id} className="flex items-center gap-4 py-3 first:pt-0">
              <div className="min-w-0 flex-1">
                <p id={`source-${resource.id}`} className="text-base font-medium">{resource.label}</p>
                <p className="mt-0.5 text-[15px] leading-snug text-muted-foreground">{resource.description}</p>
              </div>
              {resource.locked ? (
                <span className="w-32 shrink-0 text-[15px] text-muted-foreground">Always first</span>
              ) : (
                <div className="w-32 shrink-0">
                  <Select aria-labelledby={`source-${resource.id}`} value={resource.priority} onChange={(event) => setPriority(resource.id, event.target.value as ResourcePriority)}>
                    {RESOURCE_PRIORITY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </Select>
                </div>
              )}
            </li>
          ))}
        </ul>
      </SectionBody>
    </SetupSection>
  )
}
