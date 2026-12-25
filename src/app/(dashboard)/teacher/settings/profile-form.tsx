"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { createClient } from "@/lib/supabase/client"

export function ProfileForm({ userId, firstName, lastName }: { userId: string; firstName: string; lastName: string }) {
  const router = useRouter()
  const [first, setFirst] = useState(firstName)
  const [last, setLast] = useState(lastName)
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle")
  const changed = first.trim() !== firstName || last.trim() !== lastName

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setStatus("saving")
    // Asking for the row back shows whether anything was really changed.
    const { data, error } = await createClient()
      .from("users")
      .update({ first_name: first.trim(), last_name: last.trim() })
      .eq("id", userId)
      .select("id")
    if (error || !data?.length) return setStatus("failed")
    setStatus("saved")
    router.refresh()
  }

  const edit = (set: (value: string) => void) => (event: React.ChangeEvent<HTMLInputElement>) => {
    set(event.target.value)
    setStatus("idle")
  }

  return (
    <form onSubmit={(event) => void save(event)} className="mt-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name">
          <Input required autoComplete="given-name" value={first} onChange={edit(setFirst)} />
        </Field>
        <Field label="Last name" optional>
          <Input autoComplete="family-name" value={last} onChange={edit(setLast)} />
        </Field>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <Button type="submit" disabled={!changed || !first.trim() || status === "saving"}>
          {status === "saving" ? "Saving" : "Save"}
        </Button>
        <p role="status" className={status === "failed" ? "text-destructive" : "text-muted-foreground"}>
          {status === "saved" && !changed && "Saved"}
          {status === "failed" && "Your name could not be saved. Try again."}
        </p>
      </div>
    </form>
  )
}
