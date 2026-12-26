import Link from "next/link"
import { AuthShell } from "@/components/auth/auth-shell"
import { buttonVariants } from "@/components/ui/button"

export default function AuthCodeErrorPage() {
  return (
    <AuthShell
      title="This link did not work"
      lead="It may have expired or been used already. If you were confirming your email address, try logging in: it may already be confirmed."
    >
      <div className="grid gap-4">
        <Link href="/login" className={buttonVariants({ size: "lg" })}>Log in</Link>
        <Link href="/forgot-password" className={buttonVariants({ variant: "outline", size: "lg" })}>Reset password</Link>
      </div>
    </AuthShell>
  )
}
