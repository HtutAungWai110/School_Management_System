"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { Check, ImagePlus, Loader2, Upload, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useProfileStore } from "@/components/profile/profile.state"
import { refetchData } from "@/lib/action.action"
import { formatMmk } from "@/lib/fee.util"
import { createClient } from "@/lib/supabase/browser.client"
import { cn } from "@/lib/utils.util"

const BUCKET = "payment_receipts"
const MAX_BYTES = 5 * 1024 * 1024
const ACCEPTED = ["image/png", "image/jpeg", "image/webp"]

/**
 * "Send transaction" for one unpaid instalment.
 *
 * The image goes straight to the private `payment_receipts` bucket under
 * `<student_id>/<payment_id>/...` (the storage policy enforces that folder),
 * and the path is then posted to the API, which records the history row and
 * notifies the admins. Amounts are never sent from here.
 */
export function SendTransactionForm({
  paymentId,
  amount,
}: {
  paymentId: string
  amount: number
}) {
  const pathname = usePathname()
  const studentId = useProfileStore((state) => state.profile?.id)

  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [method, setMethod] = useState<"banking" | "cash">("banking")
  const [note, setNote] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewUrlRef = useRef<string | null>(null)

  /* Blob URLs are created when a file is picked (not in an effect), so the
     square preview can show the image before upload. The previous URL is
     revoked on every change, and the last one on unmount. */
  function setPickedFile(next: File | null) {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)

    const url = next ? URL.createObjectURL(next) : null
    previewUrlRef.current = url
    setPreviewUrl(url)
    setFile(next)
  }

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    }
  }, [])

  function pickFile(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null
    // Let the same file be picked again after a remove.
    event.target.value = ""

    setError(null)
    setSent(false)

    if (!next) {
      setPickedFile(null)
      return
    }

    if (!ACCEPTED.includes(next.type)) {
      setPickedFile(null)
      setError("The receipt must be a PNG, JPEG or WebP image.")
      return
    }

    if (next.size > MAX_BYTES) {
      setPickedFile(null)
      setError("The receipt must be 5MB or smaller.")
      return
    }

    setPickedFile(next)
  }

  function reset() {
    setPickedFile(null)
    setNote("")
    setError(null)
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (!studentId) {
      setError("Your profile is still loading. Try again.")
      return
    }

    if (!file) {
      setError("Choose a receipt image first.")
      return
    }

    if (!ACCEPTED.includes(file.type)) {
      setError("The receipt must be a PNG, JPEG or WebP image.")
      return
    }

    if (file.size > MAX_BYTES) {
      setError("The receipt must be 5MB or smaller.")
      return
    }

    setSubmitting(true)

    try {
      const supabase = createClient()
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_")
      const objectPath = `${studentId}/${paymentId}/${Date.now()}-${safeName}`

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(objectPath, file, { contentType: file.type, upsert: false })

      if (uploadError) throw new Error(uploadError.message)

      const response = await fetch(`/api/student/payments/${paymentId}/transactions`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: objectPath, method, note }),
      })

      const body = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(body?.error ?? "Could not send the transaction.")
      }

      setOpen(false)
      setSent(true)
      reset()
      await refetchData(pathname)
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Could not send the transaction."
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mt-2">
      {!open && (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setOpen(true)
              setSent(false)
            }}
          >
            <Upload />
            Send transaction
          </Button>
          {sent && (
            <span className="text-[11px] font-[600] leading-[14px] text-primary">
              Receipt sent
            </span>
          )}
        </div>
      )}

      {open && (
        <form
          onSubmit={(event) => void submit(event)}
          className="rounded-lg border border-outline-variant/20 bg-surface-container-low/20 p-3"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12px] font-[600] leading-4 text-on-surface">
              Receipt for {formatMmk(amount)}
            </p>
            <button
              type="button"
              aria-label="Cancel"
              onClick={() => {
                setOpen(false)
                reset()
              }}
              className="cursor-pointer rounded p-0.5 text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="mt-3 flex items-start gap-3">
            <div className="group relative aspect-square w-[132px] shrink-0 overflow-hidden rounded-xl border border-dashed border-outline-variant/40 bg-surface-container-lowest">
              {previewUrl ? (
                <>
                  {/* A blob: URL cannot go through next/image. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Selected transaction receipt"
                    className="size-full object-cover"
                  />
                  <div className="absolute inset-0 flex items-end justify-between gap-1 bg-gradient-to-t from-black/60 via-black/10 to-transparent p-1.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="cursor-pointer rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold leading-4 text-slate-900"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      aria-label="Remove receipt"
                      onClick={() => setPickedFile(null)}
                      className="grid size-5 cursor-pointer place-items-center rounded-full bg-white/90 text-slate-900"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex size-full cursor-pointer flex-col items-center justify-center gap-1.5 px-2 text-center text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
                >
                  <ImagePlus className="size-5" />
                  <span className="text-[11px] font-medium leading-4">Choose receipt</span>
                </button>
              )}
            </div>

            <div className="min-w-0 flex-1 pt-1">
              <p className="text-[11px] leading-4 text-on-surface-variant">
                Square preview · PNG, JPEG or WebP · max 5MB
              </p>
              {file ? (
                <p className="mt-1 truncate text-[11px] font-medium leading-4 text-on-surface">
                  {file.name}
                </p>
              ) : (
                <p className="mt-1 text-[11px] leading-4 text-on-surface-variant/70">
                  A screenshot of your bank transfer works best.
                </p>
              )}
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED.join(",")}
            onChange={pickFile}
            className="sr-only"
            aria-label="Choose a transaction receipt image"
          />

          <div className="mt-2 flex items-center gap-1">
            {(["banking", "cash"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setMethod(option)}
                aria-pressed={method === option}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-[600] capitalize transition-colors",
                  method === option
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container-high text-on-surface-variant hover:bg-surface-container"
                )}
              >
                {option}
              </button>
            ))}
          </div>

          <Input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Note (optional)"
            maxLength={500}
            className="mt-2 h-8 text-[12px]"
          />

          {error && (
            <p role="alert" className="mt-2 text-[12px] leading-4 text-destructive">
              {error}
            </p>
          )}

          <div className="mt-3 flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={submitting}
              onClick={() => {
                setOpen(false)
                reset()
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : <Check />}
              Send
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
