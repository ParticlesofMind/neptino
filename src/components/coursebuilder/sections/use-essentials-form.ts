import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { CourseCreatedData, CourseEssentials } from "@/components/coursebuilder/builder-types"
import { getAuthUserDisplayName, getAuthUserInstitution, getCurrentAuthUser } from "@/components/coursebuilder/course-auth"
import { insertCourseReturningId, updateCourseById } from "@/components/coursebuilder/course-mutations"
import { useCourseSaveStatus } from "@/components/coursebuilder/course-save-status"
import { uploadCourseImage } from "@/components/coursebuilder/course-storage"
import { buildEssentialsGenerationSettings } from "@/components/coursebuilder/section-row-serializers"
import { useDebouncedChangeSave } from "@/components/coursebuilder/use-debounced-change-save"
import { loadActiveInstitutionOptions, type InstitutionOption } from "@/lib/institutions/client"
import { createClient } from "@/lib/supabase/client"
import { changedColumns, toEssentialsRow, validateEssentials, type EssentialsErrors } from "./essentials-fields"
import { loadCourseProgramId, loadPrograms, placeCourseInProgram, type ProgramOption } from "./program-placement"

const EMPTY: CourseCreatedData = {
  title: "",
  subtitle: "",
  description: "",
  language: "",
  courseType: "",
  teacherId: "",
  teacherName: "",
  institutionId: null,
  institution: "Independent",
  imageName: null,
  imageUrl: null,
}

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback)

/** Run a write that does not go through course-mutations and report it to the save indicator. */
async function track<T>(work: () => Promise<T>): Promise<T> {
  const { begin, end } = useCourseSaveStatus.getState()
  begin()
  let ok = false
  try {
    const result = await work()
    ok = true
    return result
  } finally {
    end(ok)
  }
}

/**
 * State and saving for Essentials. An existing course saves itself, sending only
 * the columns that changed. A new one is written once, by `create`.
 */
export function useEssentialsForm({
  courseId,
  initialData,
  onCourseCreated,
}: {
  courseId: string | null
  initialData: CourseCreatedData | null
  onCourseCreated: (id: string, data: CourseCreatedData) => void
}) {
  // The form owns its values after mount; later initialData is an echo of its own saves.
  const [data, setData] = useState<CourseEssentials>(() => initialData ?? EMPTY)
  const [touched, setTouched] = useState<Partial<Record<keyof EssentialsErrors, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const [imageUrl, setImageUrl] = useState(initialData?.imageUrl ?? null)
  const imageFileRef = useRef<File | null>(null)
  const imageChangeRef = useRef(0)

  const [institutions, setInstitutions] = useState<InstitutionOption[]>([])
  const [programs, setPrograms] = useState<ProgramOption[]>([])
  const [programId, setProgramId] = useState("")

  const savedRowRef = useRef(toEssentialsRow(data))
  const savedDataRef = useRef<CourseCreatedData>(initialData ?? EMPTY)

  const set = useCallback(<K extends keyof CourseEssentials>(key: K, value: CourseEssentials[K]) => {
    setData((current) => ({ ...current, [key]: value }))
  }, [])

  const errors = useMemo(() => validateEssentials(data), [data])
  const shown = (key: keyof EssentialsErrors) => (submitted || touched[key] ? errors[key] ?? null : null)
  const touch = (key: keyof EssentialsErrors) => setTouched((current) => ({ ...current, [key]: true }))

  // Fill in who and where from the signed-in account.
  useEffect(() => {
    let active = true
    void (async () => {
      const user = await getCurrentAuthUser()
      if (!user) return
      const { options, active: current } = await loadActiveInstitutionOptions(createClient(), user.id)
        .catch(() => ({ options: [], active: null }))
      if (!active) return
      setInstitutions(options)
      const home = current ?? { id: null, name: getAuthUserInstitution(user) || "Independent" }
      setData((existing) => ({
        ...existing,
        teacherId: existing.teacherId || user.id,
        teacherName: existing.teacherName || getAuthUserDisplayName(user),
        ...(courseId ? {} : { institutionId: home.id, institution: home.name }),
      }))
    })()
    return () => { active = false }
  }, [courseId])

  useEffect(() => {
    let active = true
    void (async () => {
      const [options, current] = await Promise.all([
        data.institutionId ? loadPrograms(data.institutionId) : Promise.resolve([]),
        courseId ? loadCourseProgramId(courseId) : Promise.resolve(""),
      ])
      if (!active) return
      setPrograms(options)
      if (courseId) setProgramId(current)
      else setProgramId((chosen) => (options.some((option) => option.id === chosen) ? chosen : ""))
    })()
    return () => { active = false }
  }, [courseId, data.institutionId])

  // Object URLs are only for local previews of a file that was just picked.
  useEffect(() => () => {
    if (imageUrl?.startsWith("blob:")) URL.revokeObjectURL(imageUrl)
  }, [imageUrl])

  const save = useCallback(async () => {
    if (!courseId) return
    const row = toEssentialsRow(data)
    const changes = changedColumns(savedRowRef.current, row)
    if (Object.keys(changes).length === 0) return

    const previousRow = savedRowRef.current
    savedRowRef.current = { ...previousRow, ...row }
    const invalid = validateEssentials(data)
    const known = savedDataRef.current
    savedDataRef.current = {
      ...known,
      ...data,
      title: invalid.title ? known.title : data.title.trim(),
      description: invalid.description ? known.description : data.description.trim(),
      language: invalid.language ? known.language : data.language,
      courseType: invalid.courseType ? known.courseType : data.courseType,
      imageUrl: known.imageUrl,
    }
    // Tell the page first, so leaving and coming straight back shows this edit.
    onCourseCreated(courseId, savedDataRef.current)

    try {
      const { error: updateError } = await updateCourseById(courseId, changes)
      if (updateError) throw new Error(updateError.message)
      setError(null)
    } catch (cause) {
      savedRowRef.current = previousRow
      setError(messageOf(cause, "Your changes could not be saved."))
    }
  }, [courseId, data, onCourseCreated])

  useDebouncedChangeSave(save, 800, Boolean(courseId))

  const changeImage = useCallback(async (file: File | null) => {
    const change = ++imageChangeRef.current
    const previous = savedDataRef.current.imageUrl
    setImageUrl(file ? URL.createObjectURL(file) : null)
    imageFileRef.current = file
    if (!courseId) return

    try {
      const url = file
        ? await track(async () => {
            const user = await getCurrentAuthUser()
            if (!user) throw new Error("Sign in again to upload an image.")
            return uploadCourseImage(file, user.id)
          })
        : null
      if (change !== imageChangeRef.current) return
      const { error: updateError } = await updateCourseById(courseId, { course_image: url })
      if (updateError) throw new Error(updateError.message)
      savedDataRef.current = { ...savedDataRef.current, imageUrl: url }
      onCourseCreated(courseId, savedDataRef.current)
      setError(null)
    } catch (cause) {
      if (change !== imageChangeRef.current) return
      setImageUrl(previous)
      setError(messageOf(cause, "The image could not be saved."))
    }
  }, [courseId, onCourseCreated])

  const changeProgram = useCallback(async (next: string) => {
    const previous = programId
    setProgramId(next)
    if (!courseId) return
    try {
      await track(() => placeCourseInProgram(courseId, next))
      setError(null)
    } catch (cause) {
      setProgramId(previous)
      setError(messageOf(cause, "The program could not be changed."))
    }
  }, [courseId, programId])

  const create = useCallback(async () => {
    setSubmitted(true)
    if (Object.keys(validateEssentials(data)).length > 0) return
    setCreating(true)
    setError(null)
    try {
      const user = await getCurrentAuthUser()
      if (!user) throw new Error("Sign in again to create this course.")
      const teacherName = data.teacherName || getAuthUserDisplayName(user)
      const uploadedUrl = imageFileRef.current ? await uploadCourseImage(imageFileRef.current, user.id) : null

      const { data: course, error: insertError } = await insertCourseReturningId({
        ...toEssentialsRow(data),
        course_image: uploadedUrl,
        teacher_id: user.id,
        generation_settings: buildEssentialsGenerationSettings({ existing: null, teacherId: user.id, teacherName }),
        students_overview: { total: 0, synced: 0, method: "upload", students: [] },
        visibility_settings: {
          visible: false,
          enrollment: false,
          approval: false,
          notifications: false,
          public_discovery: false,
        },
      })
      if (insertError) throw new Error(insertError.message)

      // The course exists now. A failed placement shows in the save indicator and can be redone here.
      if (programId) await track(() => placeCourseInProgram(course.id, programId)).catch(() => undefined)
      onCourseCreated(course.id, {
        ...data,
        title: data.title.trim(),
        teacherId: user.id,
        teacherName,
        imageUrl: uploadedUrl,
      })
    } catch (cause) {
      setError(messageOf(cause, "The course could not be created."))
      setCreating(false)
    }
  }, [data, onCourseCreated, programId])

  return {
    data, set, touch, errors: shown, error,
    imageUrl, changeImage,
    institutions, programs, programId, changeProgram,
    create, creating,
  }
}
