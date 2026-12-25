import { PublicShell } from "@/components/layout/public-shell"

export default function AccountDeletedPage() {
  return (
    <PublicShell>
      <div className="mx-auto w-full max-w-2xl px-5 py-16">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Your account is deleted</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">Your data may remain in backups for a limited time. Thank you for using Neptino.</p>
      </div>
    </PublicShell>
  )
}
