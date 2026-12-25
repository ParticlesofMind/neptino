"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"
import { SetupColumn, SetupPanelLayout, SetupSection } from "@/components/coursebuilder/layout-primitives"
import type { CourseCreatedData, CourseEssentials } from "@/components/coursebuilder/builder-types"
import { CourseCover } from "@/components/coursebuilder/course-cover"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input, Select, Textarea } from "@/components/ui/input"
import { Segmented } from "@/components/ui/segmented"
import { CoverImageField } from "./cover-image-field"
import { COURSE_LANGUAGES, COURSE_TYPES, DESCRIPTION_MAX, SUBTITLE_MAX, TITLE_MAX } from "./essentials-fields"
import { useEssentialsForm } from "./use-essentials-form"

export function EssentialsSection({
  onCourseCreated,
  initialData,
  courseId,
}: {
  onCourseCreated: (id: string, data: CourseCreatedData) => void
  initialData?: CourseCreatedData | null
  courseId?: string | null
}) {
  const form = useEssentialsForm({ courseId: courseId ?? null, initialData: initialData ?? null, onCourseCreated })
  const { data, set, touch, errors } = form
  const programName = form.programs.find((program) => program.id === form.programId)?.name

  return (
    <SetupSection title="Essentials" description="What the course is, who teaches it and where.">
      <SetupPanelLayout>
        <SetupColumn>
          <form
            noValidate
            className="space-y-6"
            onSubmit={(event) => {
              event.preventDefault()
              if (courseId) return
              const element = event.currentTarget
              void form.create()
              // Once the messages are on screen, take the teacher to the first field that needs work.
              requestAnimationFrame(() => element.querySelector<HTMLElement>("[aria-invalid=true]")?.focus())
            }}
          >
            <Field label="Course Title" error={errors("title")} count={`${data.title.length}/${TITLE_MAX}`}>
              <Input
                value={data.title}
                maxLength={TITLE_MAX}
                onChange={(event) => set("title", event.target.value)}
                onBlur={() => touch("title")}
                placeholder="Enter course title"
                autoComplete="off"
                enterKeyHint="next"
              />
            </Field>

            <Field label="Course Subtitle" optional count={`${data.subtitle.length}/${SUBTITLE_MAX}`}>
              <Input
                value={data.subtitle}
                maxLength={SUBTITLE_MAX}
                onChange={(event) => set("subtitle", event.target.value)}
                placeholder="Enter course subtitle"
                autoComplete="off"
                enterKeyHint="next"
              />
            </Field>

            <Field
              label="Course Description"
              error={errors("description")}
              hint="Write at least 12 words. Lesson generation works from this."
              count={`${data.description.length}/${DESCRIPTION_MAX}`}
            >
              <Textarea
                value={data.description}
                maxLength={DESCRIPTION_MAX}
                onChange={(event) => set("description", event.target.value)}
                onBlur={() => touch("description")}
                placeholder="Describe what students will learn"
                rows={4}
              />
            </Field>

            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Course Language" error={errors("language")}>
                <Select
                  value={data.language}
                  onChange={(event) => set("language", event.target.value)}
                  onBlur={() => touch("language")}
                >
                  <option value="">Select language</option>
                  {COURSE_LANGUAGES.map((language) => <option key={language}>{language}</option>)}
                </Select>
              </Field>
              <div className="min-w-0">
                <p className="mb-1.5 font-sans text-sm font-medium">Course Type</p>
                <Segmented
                  label="Course Type"
                  value={data.courseType}
                  options={COURSE_TYPES}
                  onChange={(value) => set("courseType", value)}
                />
                {errors("courseType") && (
                  <p role="alert" className="mt-1.5 font-sans text-[13px] text-destructive">{errors("courseType")}</p>
                )}
              </div>
            </div>

            <CoverImageField
              imageUrl={form.imageUrl}
              onChange={(file) => void form.changeImage(file)}
              onRemove={() => void form.changeImage(null)}
            />

            <InstitutionField data={data} options={form.institutions} set={set} />

            {form.programs.length > 0 && (
              <Field label="Program" optional>
                <Select value={form.programId} onChange={(event) => void form.changeProgram(event.target.value)}>
                  <option value="">Standalone course</option>
                  {form.programs.map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}
                </Select>
              </Field>
            )}

            {form.error && (
              <p role="alert" className="rounded-lg bg-destructive/5 px-3 py-2.5 font-sans text-sm text-destructive">{form.error}</p>
            )}

            {courseId ? (
              <CopyCourseId courseId={courseId} />
            ) : (
              <Button type="submit" size="lg" loading={form.creating} className="w-full sm:w-auto">
                {form.creating ? "Creating course" : "Create course"}
              </Button>
            )}
          </form>
        </SetupColumn>

        <SetupColumn>
          <EssentialsPreview data={data} imageUrl={form.imageUrl} programName={programName} />
        </SetupColumn>
      </SetupPanelLayout>
    </SetupSection>
  )
}

function InstitutionField({
  data,
  options,
  set,
}: {
  data: CourseEssentials
  options: Array<{ id: string | null; name: string }>
  set: <K extends keyof CourseEssentials>(key: K, value: CourseEssentials[K]) => void
}) {
  const listed = options.some((option) => option.id === data.institutionId)
  const choices = listed ? options : [{ id: data.institutionId, name: data.institution }, ...options]

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div className="min-w-0">
        <p className="mb-1.5 font-sans text-sm font-medium">Teacher</p>
        <p className="truncate py-2 text-[15px]">{data.teacherName || "You"}</p>
      </div>
      {choices.length > 1 ? (
        <Field label="Institution">
          <Select
            value={data.institutionId ?? ""}
            onChange={(event) => {
              const chosen = choices.find((option) => (option.id ?? "") === event.target.value)
              if (!chosen) return
              set("institutionId", chosen.id)
              set("institution", chosen.name)
            }}
          >
            {choices.map((option) => <option key={option.id ?? "none"} value={option.id ?? ""}>{option.name}</option>)}
          </Select>
        </Field>
      ) : (
        <div className="min-w-0">
          <p className="mb-1.5 font-sans text-sm font-medium">Institution</p>
          <p className="truncate py-2 text-[15px]">{data.institution}</p>
        </div>
      )}
    </div>
  )
}

function EssentialsPreview({
  data,
  imageUrl,
  programName,
}: {
  data: CourseEssentials
  imageUrl: string | null
  programName?: string
}) {
  const facts = [data.language, data.courseType, data.institution, programName].filter(Boolean)

  return (
    <article aria-label="Course card preview" className="mx-auto max-w-md overflow-hidden rounded-2xl bg-background shadow-[0_1px_2px_rgb(0_0_0/0.06),0_8px_24px_rgb(0_0_0/0.06)]">
      <CourseCover title={data.title} imageUrl={imageUrl} />
      <div className="p-5">
        <h3 className="text-xl font-semibold leading-snug [overflow-wrap:anywhere]">{data.title || "Your course title"}</h3>
        {data.subtitle && <p className="mt-1 text-[15px] [overflow-wrap:anywhere]">{data.subtitle}</p>}
        <p className="mt-3 line-clamp-5 text-[15px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
          {data.description || "The description shows here as you write it."}
        </p>
        {data.teacherName && <p className="mt-4 font-sans text-sm font-medium">{data.teacherName}</p>}
        {facts.length > 0 && <p className="mt-0.5 font-sans text-sm text-muted-foreground">{facts.join(", ")}</p>}
      </div>
    </article>
  )
}

function CopyCourseId({ courseId }: { courseId: string }) {
  const [copied, setCopied] = useState(false)
  const Icon = copied ? Check : Copy

  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-3 text-muted-foreground"
      onClick={() => {
        void navigator.clipboard.writeText(courseId).then(() => {
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1500)
        })
      }}
    >
      <Icon aria-hidden className="h-4 w-4" />
      {copied ? "Copied" : "Copy course ID"}
    </Button>
  )
}
