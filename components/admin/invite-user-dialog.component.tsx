"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { CheckCircle2, Loader2, Plus, X } from "lucide-react"

import { Button } from "@/components/ui/button.component"
import { Input } from "@/components/ui/input.component"
import { refetchData } from "@/lib/action.action"

type InviteRole = "teacher" | "student"

/**
 * "Add Teacher" / "Add Student": invites one account by email.
 *
 * There is no public sign-up, so this is the only way a teacher or student
 * account comes into existence. The API creates the Auth user, which sends the
 * invitation email; the profile row is created by the database trigger, so the
 * directory is refreshed once the invite succeeds.
 */
export function InviteUserDialog({
  role,
  endpoint,
  label,
}: {
  role: InviteRole
  /** Collection route that accepts the invite, e.g. `/api/teachers`. */
  endpoint: string
  label: string
}) {
  const pathname = usePathname()

  const [open, setOpen] = useState(false)
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [invitedEmail, setInvitedEmail] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) setOpen(false)
    }

    document.addEventListener("keydown", handleKeyDown)
    document.body.style.overflow = "hidden"

    return () => {
      document.removeEventListener("keydown", handleKeyDown)
      document.body.style.overflow = ""
    }
  }, [open, submitting])

  function openDialog() {
    setError(null)
    setInvitedEmail(null)
    setFullName("")
    setEmail("")
    setOpen(true)
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email }),
      })

      const body = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(body?.error ?? "Could not send the invitation.")
      }

      setInvitedEmail(body?.email ?? email)
      setFullName("")
      setEmail("")
      await refetchData(pathname)
    } catch (inviteError) {
      setError(
        inviteError instanceof Error ? inviteError.message : "Could not send the invitation."
      )
    } finally {
      setSubmitting(false)
    }
  }

  const noun = role === "teacher" ? "teacher" : "student"

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="bg-primary text-on-primary px-6 py-2 rounded text-[14px] font-[600] leading-[16px] tracking-[0.05em] hover:bg-secondary transition-colors duration-200 flex items-center gap-2 cursor-pointer"
      >
        <Plus className="w-5 h-5" />
        {label}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={label}
        >
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => !submitting && setOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-black/40"
          />

          <form
            onSubmit={(event) => void submit(event)}
            className="relative w-full max-w-[420px] overflow-hidden rounded-2xl bg-surface-container-lowest shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-outline-variant/20 px-6 py-5">
              <div className="min-w-0">
                <h2 className="text-[18px] font-[700] leading-[26px] text-on-surface">
                  Invite a {noun}
                </h2>
                <p className="mt-0.5 text-[13px] leading-[18px] text-on-surface-variant">
                  An account is created now and an invitation email is sent to set a
                  password.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setOpen(false)}
                disabled={submitting}
                className="cursor-pointer rounded-md p-1 text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface disabled:opacity-50"
              >
                <X className="size-4" />
              </button>
            </header>

            {invitedEmail ? (
              <div className="px-6 py-8 text-center">
                <CheckCircle2 className="mx-auto size-9 text-emerald-600 dark:text-emerald-400" />
                <p className="mt-3 text-[14px] font-[600] leading-[20px] text-on-surface">
                  Invitation sent
                </p>
                <p className="mt-1 text-[13px] leading-[18px] text-on-surface-variant">
                  {invitedEmail} will receive an email with a link to set their password.
                </p>
              </div>
            ) : (
              <div className="space-y-4 px-6 py-5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="invite-full-name"
                    className="text-[13px] font-[600] leading-[18px] text-on-surface"
                  >
                    Full name
                  </label>
                  <Input
                    id="invite-full-name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="e.g. Aung Wai Htut"
                    autoFocus
                    required
                    minLength={1}
                    maxLength={50}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="invite-email"
                    className="text-[13px] font-[600] leading-[18px] text-on-surface"
                  >
                    Email
                  </label>
                  <Input
                    id="invite-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="name@example.com"
                    required
                  />
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-[13px] leading-[18px] text-destructive"
                  >
                    {error}
                  </p>
                )}
              </div>
            )}

            <footer className="flex justify-end gap-3 border-t border-outline-variant/20 bg-surface-container-low/20 px-6 py-4">
              {invitedEmail ? (
                <Button type="button" onClick={() => setOpen(false)}>
                  Done
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(false)}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting && <Loader2 className="animate-spin" />}
                    Send invitation
                  </Button>
                </>
              )}
            </footer>
          </form>
        </div>
      )}
    </>
  )
}
