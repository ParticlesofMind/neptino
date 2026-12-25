import type { ReactNode } from "react"

/**
 * A course and its lessons fill the screen, without the dashboard around them.
 *
 * The middleware asks for sign-in and the database decides who can open which course, so a
 * teacher can look at their own course here without being a student.
 */
export default function LessonLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh flex-col bg-background">{children}</div>
}
