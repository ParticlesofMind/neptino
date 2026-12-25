import { createClient } from "@/lib/supabase/client"

export type ProgramOption = { id: string; name: string }

export async function loadPrograms(institutionId: string): Promise<ProgramOption[]> {
  const { data } = await createClient()
    .from("programs")
    .select("id, name")
    .eq("institution_id", institutionId)
    .order("name", { ascending: true })
  return (data as ProgramOption[] | null) ?? []
}

export async function loadCourseProgramId(courseId: string): Promise<string> {
  const { data } = await createClient()
    .from("program_courses")
    .select("program_id")
    .eq("course_id", courseId)
    .limit(1)
  return (data as Array<{ program_id: string }> | null)?.[0]?.program_id ?? ""
}

/** Move a course to the end of a program, or out of every program when programId is empty. */
export async function placeCourseInProgram(courseId: string, programId: string): Promise<void> {
  const supabase = createClient()
  const { error: deleteError } = await supabase.from("program_courses").delete().eq("course_id", courseId)
  if (deleteError) throw new Error(deleteError.message)
  if (!programId) return

  const { data, error: lastError } = await supabase
    .from("program_courses")
    .select("sequence_index")
    .eq("program_id", programId)
    .order("sequence_index", { ascending: false })
    .limit(1)
  if (lastError) throw new Error(lastError.message)

  const last = Number((data as Array<{ sequence_index: number }> | null)?.[0]?.sequence_index ?? 0)
  const { error: insertError } = await supabase
    .from("program_courses")
    .insert({ program_id: programId, course_id: courseId, sequence_index: last + 1, required: true })
  if (insertError) throw new Error(insertError.message)
}
