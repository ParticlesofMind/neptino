import { BookOpen, Library, Settings, Users } from "lucide-react"
import type { DashboardNavItem } from "@/components/layout/dashboard-shell"
import type { InstitutionContext } from "@/lib/institutions/core"

/** One menu for everyone who runs courses. Only owners and admins see the people of their school. */
export function staffNavItems(current: InstitutionContext | null): DashboardNavItem[] {
  const managesPeople = current?.roles.some((role) => role === "owner" || role === "admin")
  return [
    { href: "/teacher/courses", label: "Courses", icon: <BookOpen aria-hidden /> },
    { href: "/teacher/atlas", label: "Atlas", icon: <Library aria-hidden /> },
    ...(managesPeople ? [{ href: "/admin/users", label: "People", icon: <Users aria-hidden /> }] : []),
    { href: "/teacher/settings", label: "Settings", icon: <Settings aria-hidden /> },
  ]
}
