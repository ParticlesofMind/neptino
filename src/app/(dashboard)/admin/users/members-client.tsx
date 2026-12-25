"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check, Copy, Search } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { formatInstitutionRoles, type InstitutionRole } from "@/lib/institutions/core"
import { createClient } from "@/lib/supabase/client"

export type MemberRow = {
  user_id: string
  first_name: string | null
  last_name: string | null
  email: string
  roles: InstitutionRole[]
  joined_at: string | null
}

export type InviteRow = {
  id: string
  email: string
  role: "teacher" | "admin"
  expires_at: string
  expired: boolean
}

const FIELD_CLASS =
  "rounded-md border border-border bg-muted px-3 py-2 text-sm pointer-coarse:min-h-11 pointer-coarse:text-base text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"

function formatDate(value: string | null) {
  // Fixed locale and zone so server and browser render the same text.
  return value ? new Date(value).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" }) : ""
}

function memberName(member: MemberRow) {
  return [member.first_name, member.last_name].filter(Boolean).join(" ") || member.email
}

export function MembersClient({
  institutionId,
  institutionName,
  isOwner,
  currentUserId,
  members,
  invites,
  loadError,
}: {
  institutionId: string
  institutionName: string
  isOwner: boolean
  currentUserId: string
  members: MemberRow[]
  invites: InviteRow[]
  loadError: string | null
}) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<"teacher" | "admin">("teacher")
  const [link, setLink] = useState<{ email: string; url: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(loadError)

  async function run(fn: string, args: Record<string, string>) {
    setPending(true)
    setError(null)
    const { data, error: rpcError } = await createClient().rpc(fn, args)
    setPending(false)
    if (rpcError) {
      setError(rpcError.message)
      return null
    }
    router.refresh()
    return { data }
  }

  async function invite(event: React.FormEvent) {
    event.preventDefault()
    const address = email.trim()
    const result = await run("create_institution_invite", {
      p_institution_id: institutionId,
      p_email: address,
      p_role: role,
    })
    if (!result) return
    setLink({ email: address, url: `${window.location.origin}/invite/${String(result.data)}` })
    setCopied(false)
    setEmail("")
  }

  async function copyLink() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link.url)
      setCopied(true)
    } catch {
      setError("Copying was blocked. Select the link and copy it yourself.")
    }
  }

  async function removeMember(userId: string) {
    await run("remove_institution_member", { p_institution_id: institutionId, p_user_id: userId })
    setConfirmingId(null)
  }

  function canRemove(member: MemberRow) {
    if (member.user_id === currentUserId || member.roles.includes("owner")) return false
    return isOwner || !member.roles.includes("admin")
  }

  const needle = query.trim().toLowerCase()
  const filtered = members.filter((member) => `${memberName(member)} ${member.email}`.toLowerCase().includes(needle))

  return (
    <div className="animate-fade-up space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-foreground">People at {institutionName}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Invite teachers and see who has joined.</p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <section aria-labelledby="invite-heading" className="rounded-lg border border-border bg-background p-5">
        <h2 id="invite-heading" className="text-base font-semibold text-foreground">Invite someone</h2>
        <form onSubmit={(event) => void invite(event)} className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            type="email"
            required
            aria-label="Email address"
            placeholder="Email address"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={`${FIELD_CLASS} min-w-0 flex-1`}
          />
          {isOwner && (
            <select
              aria-label="Access"
              value={role}
              onChange={(event) => setRole(event.target.value as "teacher" | "admin")}
              className={FIELD_CLASS}
            >
              <option value="teacher">Teacher</option>
              <option value="admin">Admin</option>
            </select>
          )}
          <button type="submit" disabled={pending} className={buttonVariants({ variant: "primary", size: "md" })}>
            Create invite link
          </button>
        </form>

        {link && (
          <div role="status" className="mt-4 rounded-lg border border-primary/30 bg-accent p-4">
            <p className="text-sm text-foreground">
              Send this link to <span className="font-medium">{link.email}</span>. It works once, for 14 days, and is only shown now.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                readOnly
                aria-label="Invite link"
                value={link.url}
                onFocus={(event) => event.currentTarget.select()}
                className={`${FIELD_CLASS} min-w-0 flex-1`}
              />
              <button type="button" onClick={() => void copyLink()} className={buttonVariants({ variant: "outline", size: "md" })}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
          </div>
        )}
      </section>

      {invites.length > 0 && (
        <section aria-labelledby="pending-heading">
          <h2 id="pending-heading" className="mb-3 text-base font-semibold text-foreground">Waiting to join</h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-background">
            {invites.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{row.email}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {row.role === "admin" ? "Admin" : "Teacher"}, {row.expired ? "expired" : "expires"} {formatDate(row.expires_at)}
                  </p>
                </div>
                {(isOwner || row.role === "teacher") && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void run("revoke_institution_invite", { p_invite_id: row.id })}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Cancel invite
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="members-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="members-heading" className="text-base font-semibold text-foreground">Members ({members.length})</h2>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              aria-label="Search members"
              placeholder="Search members"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={`${FIELD_CLASS} pl-8`}
            />
          </div>
        </div>
        <ul className="divide-y divide-border rounded-lg border border-border bg-background">
          {filtered.length === 0 && <li className="px-5 py-8 text-sm text-muted-foreground">No members match your search.</li>}
          {filtered.map((member) => (
            <li key={member.user_id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {memberName(member)}
                  {member.user_id === currentUserId && <span className="font-normal text-muted-foreground"> (you)</span>}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{member.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <p className="text-xs text-muted-foreground">
                  {formatInstitutionRoles(member.roles)}
                  {member.joined_at && `, joined ${formatDate(member.joined_at)}`}
                </p>
                {canRemove(member) &&
                  (confirmingId === member.user_id ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => void removeMember(member.user_id)}
                        className={buttonVariants({ variant: "primary", size: "sm" })}
                      >
                        Confirm removal
                      </button>
                      <button type="button" onClick={() => setConfirmingId(null)} className={buttonVariants({ variant: "outline", size: "sm" })}>
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Remove ${memberName(member)}`}
                      onClick={() => setConfirmingId(member.user_id)}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Remove
                    </button>
                  ))}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
