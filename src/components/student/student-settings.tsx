"use client"

import Link from "next/link"
import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { SignOutButton } from "@/components/auth/sign-out-button"
import { Button, buttonVariants } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { loadMyName, saveMyName, type MyName } from "@/lib/student-work/api"
import { LoadFailed, PageSkeleton } from "./page-states"

function NameForm({ profile }: { profile: MyName }) {
  const queryClient = useQueryClient()
  const [first, setFirst] = useState(profile.firstName)
  const [last, setLast] = useState(profile.lastName)
  const save = useMutation({
    mutationFn: () => saveMyName(first.trim(), last.trim()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["my-name"] }),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  return (
    <form onSubmit={submit} onChange={() => save.reset()} className="space-y-5 rounded-2xl border border-border bg-background p-4 sm:p-6">
      <Field label="First name"><Input value={first} onChange={(event) => setFirst(event.target.value)} autoComplete="given-name" maxLength={100} /></Field>
      <Field label="Last name"><Input value={last} onChange={(event) => setLast(event.target.value)} autoComplete="family-name" maxLength={100} /></Field>
      <Field label="Email" hint="You sign in with this address."><Input value={profile.email} readOnly /></Field>
      <div className="flex items-center gap-4">
        <Button type="submit" loading={save.isPending} disabled={!first.trim()}>Save</Button>
        <p role="status" className={`text-[15px] ${save.isError ? "text-destructive" : "text-muted-foreground"}`}>
          {save.isSuccess && "Saved"}
          {save.isError && "Not saved. Check your connection and try again."}
        </p>
      </div>
    </form>
  )
}

export function StudentSettings() {
  const profile = useQuery({ queryKey: ["my-name"], queryFn: loadMyName })
  if (profile.isPending) return <PageSkeleton label="Loading your settings" />
  if (profile.isError) return <LoadFailed onRetry={() => void profile.refetch()} />
  return (
    <div className="mx-auto w-full max-w-xl space-y-6">
      <h1 className="text-2xl">Settings</h1>
      <NameForm profile={profile.data} />
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/account" className={buttonVariants({ variant: "outline" })}>My data and account</Link>
        <SignOutButton labelled />
      </div>
    </div>
  )
}
