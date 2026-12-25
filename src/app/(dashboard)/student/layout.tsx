import { BookOpen, Settings } from "lucide-react"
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
        { href: "/student", label: "Courses", icon: <BookOpen aria-hidden /> },
        { href: "/student/settings", label: "Settings", icon: <Settings aria-hidden /> },
      ]}
      institutionContext={institutionContext}
      actions={<><AccountLink /><SignOutButton /></>}
    >
        {children}
    </DashboardShell>
  )
}
