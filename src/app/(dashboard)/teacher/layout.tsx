import { AccountLink } from "@/components/auth/account-link"
import { SignOutButton } from "@/components/auth/sign-out-button"
import { DashboardShell } from "@/components/layout/dashboard-shell"
import { requireDashboardArea } from "@/lib/institutions/server"

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { institutionContext } = await requireDashboardArea("teacher")

  return (
    <DashboardShell
      brandHref="/teacher"
      headerItems={[
        { href: "/teacher/courses", label: "Programs & Courses" },
        { href: "/teacher/marketplace", label: "Marketplace" },
        { href: "/teacher/tutorials", label: "Tutorials" },
        { href: "/teacher/atlas", label: "Atlas" },
      ]}
      institutionContext={institutionContext}
      actions={<><AccountLink /><SignOutButton /></>}
    >
      {children}
    </DashboardShell>
  )
}
