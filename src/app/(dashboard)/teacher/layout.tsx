import { AccountLink } from "@/components/auth/account-link"
import { SignOutButton } from "@/components/auth/sign-out-button"
import { DashboardShell } from "@/components/layout/dashboard-shell"
import { staffNavItems } from "@/components/layout/staff-nav"
import { requireDashboardArea } from "@/lib/institutions/server"

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { institutionContext } = await requireDashboardArea("teacher")

  return (
    <DashboardShell
      brandHref="/teacher/courses"
      headerItems={staffNavItems(institutionContext.current)}
      institutionContext={institutionContext}
      actions={<><AccountLink /><SignOutButton /></>}
    >
      {children}
    </DashboardShell>
  )
}
