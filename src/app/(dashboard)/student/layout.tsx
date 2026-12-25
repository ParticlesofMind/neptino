import { AccountLink } from "@/components/auth/account-link"
import { SignOutButton } from "@/components/auth/sign-out-button"
import { DashboardShell } from "@/components/layout/dashboard-shell"
import { requireDashboardArea } from "@/lib/institutions/server"

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { institutionContext } = await requireDashboardArea("student")

  return (
    <DashboardShell
      brandHref="/student"
      headerItems={[
        { href: "/student/courses", label: "Courses" },
        { href: "/student/progress", label: "Progress" },
        { href: "/student/messages", label: "Messages" },
        { href: "/student/settings", label: "Settings" },
      ]}
      institutionContext={institutionContext}
      actions={<><AccountLink /><SignOutButton /></>}
    >
        {children}
    </DashboardShell>
  )
}
