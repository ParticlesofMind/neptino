import { AccountLink } from "@/components/auth/account-link"
import { SignOutButton } from "@/components/auth/sign-out-button"
import { DashboardShell } from "@/components/layout/dashboard-shell"
import { requireDashboardArea } from "@/lib/institutions/server"

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { institutionContext } = await requireDashboardArea("admin")

  return (
    <DashboardShell
      brandHref="/admin"
      headerItems={[
        { href: "/admin/courses", label: "Courses" },
        { href: "/admin/users", label: "Users" },
        { href: "/admin/marketplace", label: "Marketplace" },
        { href: "/admin/tutorials", label: "Tutorials" },
        { href: "/admin/messages", label: "Messages" },
      ]}
      institutionContext={institutionContext}
      actions={<><AccountLink /><SignOutButton /></>}
    >
        {children}
    </DashboardShell>
  )
}
