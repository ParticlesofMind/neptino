import { requireDashboardArea } from "@/lib/institutions/server"

/**
 * Coursebuilder route group layout.
 *
 * Auth-protected but intentionally bare — no DashboardShell header so the
 * builder can use every pixel of vertical space.
 */
export default async function CourseBuilderGroupLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await requireDashboardArea("teacher")

  return <>{children}</>
}
