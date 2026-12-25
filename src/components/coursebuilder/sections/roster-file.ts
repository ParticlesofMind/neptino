export interface RosterStudent {
  first: string
  last: string
  email: string
  id: string
  learningStyle?: string
  learningDifferences?: string
  accommodations?: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const HEADER_ALIASES: Record<string, keyof RosterStudent> = {
  first: "first",
  firstname: "first",
  first_name: "first",
  last: "last",
  lastname: "last",
  last_name: "last",
  email: "email",
  id: "id",
  studentid: "id",
  student_id: "id",
  learningstyle: "learningStyle",
  learning_style: "learningStyle",
  learningdifferences: "learningDifferences",
  learning_differences: "learningDifferences",
  accommodations: "accommodations",
}

export function isRosterEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim())
}

function optionalText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  return trimmed || undefined
}

export function rosterStudentFromRecord(student: Record<string, unknown>): RosterStudent | null {
  const first = String(student.first ?? "")
  const last = String(student.last ?? "")
  const email = String(student.email ?? "")
  const id = String(student.id ?? "")
  if (!first && !last && !email && !id) return null

  const row: RosterStudent = { first, last, email, id }
  const learningStyle = optionalText(student.learningStyle)
  const learningDifferences = optionalText(student.learningDifferences)
  const accommodations = optionalText(student.accommodations)
  if (learningStyle) row.learningStyle = learningStyle
  if (learningDifferences) row.learningDifferences = learningDifferences
  if (accommodations) row.accommodations = accommodations
  return row
}

function splitDelimitedRow(line: string, delimiter: string): string[] {
  const cells: string[] = []
  let current = ""
  let quoted = false

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (char === "\"") {
      if (quoted && line[index + 1] === "\"") {
        current += "\""
        index += 1
      } else {
        quoted = !quoted
      }
      continue
    }
    if (char === delimiter && !quoted) {
      cells.push(current.trim())
      current = ""
      continue
    }
    current += char
  }

  cells.push(current.trim())
  return cells
}

function headerKey(cell: string): keyof RosterStudent | null {
  return HEADER_ALIASES[cell.toLowerCase().replace(/[\s-]+/g, "")] ?? null
}

export function parseRosterTable(text: string): { students: RosterStudent[] } | { error: string } {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  if (lines.length === 0) return { error: "The roster file is empty." }

  const delimiter = lines[0]!.split("\t").length > lines[0]!.split(",").length ? "\t" : ","
  const rows = lines.map((line) => splitDelimitedRow(line, delimiter))
  const header = rows[0]!.map((cell) => headerKey(cell))
  const hasHeader = header.some((key) => key !== null)
  const columnOf = new Map<keyof RosterStudent, number>()
  if (hasHeader) {
    header.forEach((key, index) => {
      if (key) columnOf.set(key, index)
    })
  }

  const read = (row: string[], key: keyof RosterStudent, positional: number) => {
    const index = hasHeader ? columnOf.get(key) : positional
    if (index === undefined) return ""
    return row[index]?.trim() ?? ""
  }

  const students: RosterStudent[] = []
  let invalidEmails = 0

  for (const row of hasHeader ? rows.slice(1) : rows) {
    const email = read(row, "email", 2)
    if (!isRosterEmail(email)) {
      invalidEmails += 1
      continue
    }

    const student: RosterStudent = {
      first: read(row, "first", 0),
      last: read(row, "last", 1),
      email,
      id: read(row, "id", 3) || `S-${crypto.randomUUID().slice(0, 8)}`,
    }
    const learningStyle = read(row, "learningStyle", 4)
    const learningDifferences = read(row, "learningDifferences", 5)
    const accommodations = read(row, "accommodations", 6)
    if (learningStyle) student.learningStyle = learningStyle
    if (learningDifferences) student.learningDifferences = learningDifferences
    if (accommodations) student.accommodations = accommodations
    students.push(student)
  }

  if (invalidEmails > 0) {
    return { error: `Check the email address on ${invalidEmails} ${invalidEmails === 1 ? "line" : "lines"}.` }
  }
  if (students.length === 0) return { error: "No students found in the roster file." }
  return { students }
}

export interface Roster {
  method: "upload" | "manual"
  /** Expected class size, which may be larger than the list. */
  total: number
  students: RosterStudent[]
}

export function readRoster(saved: Record<string, unknown>): Roster {
  const students = (Array.isArray(saved.students) ? saved.students : [])
    .map((student) => rosterStudentFromRecord(student as Record<string, unknown>))
    .filter((student): student is RosterStudent => student !== null)
  return {
    method: saved.method === "manual" ? "manual" : "upload",
    total: typeof saved.total === "number" ? saved.total : students.length,
    students,
  }
}

export function writeRoster(roster: Roster) {
  return { ...roster, synced: roster.students.length, updated_at: new Date().toISOString() }
}

/** Keeps the class size in step with the list, unless the teacher expects more students than are listed. */
export function withStudents(roster: Roster, students: RosterStudent[]): Roster {
  const followsList = roster.total <= roster.students.length
  return { ...roster, students, total: followsList ? students.length : Math.max(roster.total, students.length) }
}

/** Adds students at the end, skipping anyone already listed by email. */
export function addToRoster(current: RosterStudent[], added: RosterStudent[]): RosterStudent[] {
  const listed = new Set(current.map((student) => student.email.toLowerCase()).filter(Boolean))
  return [...current, ...added.filter((student) => {
    const email = student.email.toLowerCase()
    if (listed.has(email)) return false
    if (email) listed.add(email)
    return true
  })]
}
