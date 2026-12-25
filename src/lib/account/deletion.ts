export type AccountDeletionPreview = {
  institutions: { name: string; action: "delete" | "leave" | "blocked"; new_owner: string | null }[]
  courses_deleted: number
  students_losing_access: number
  courses_kept: number
  files: string[]
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** What deleting the account does, one sentence per consequence. */
export function describeDeletion(preview: AccountDeletionPreview): string[] {
  const lines = ["Your profile, memberships, course sign-ups and all the work you did in courses are deleted."]

  if (preview.courses_deleted > 0) {
    const students = preview.students_losing_access > 0
      ? ` ${count(preview.students_losing_access, "student loses", "students lose")} access, and their work in ${preview.courses_deleted === 1 ? "it" : "them"} is deleted too.`
      : ""
    lines.push(`${count(preview.courses_deleted, "course is", "courses are")} deleted, with all lessons.${students}`)
  }
  for (const { name, action, new_owner } of preview.institutions) {
    if (action === "delete") lines.push(`${name} is deleted, because nobody else teaches or works there.`)
    if (action === "leave" && new_owner) lines.push(`${name} stays, and ${new_owner} becomes its owner.`)
  }
  if (preview.courses_kept > 0) {
    lines.push(`${count(preview.courses_kept, "course stays", "courses stay")} with the institution and no longer ${preview.courses_kept === 1 ? "carries" : "carry"} your name as the teacher.`)
  }
  return lines
}
