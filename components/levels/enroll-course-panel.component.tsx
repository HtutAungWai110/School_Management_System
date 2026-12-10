"use client"

import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ChevronDown, Check, Lock, Loader2, CircleAlert, X } from "lucide-react"

import { cn } from "@/lib/utils.util"
import { formatDurationMonths, formatMmk } from "@/lib/fee.util"
import {
  PAYMENT_PLAN_META,
  PAYMENT_PLAN_ORDER,
  buildPaymentSchedule,
} from "@/lib/payment.util"
import { TYPE_META, type TypeKey, type ModuleEntry, getLevelRule } from "./level-utils"
import type { PaymentPlanType } from "@/types/payment.type"

const GROUP_ORDER: TypeKey[] = ["core", "mandatory", "specialist", "elective"]
const LOCKED: TypeKey[] = ["core", "mandatory", "specialist"]

type EnrollStatus = "idle" | "loading" | "success" | "error"

interface EnrollmentResult {
  data: unknown
  error: { message: string } | null
  status: number
  statusText: string
}

interface Props {
  level: {
    id: string
    description: string
    duration: number | null
    tuition_fees: number | null
    modules_level: ModuleEntry[]
  }
}

export default function EnrollCoursePanel({ level }: Props) {
  const [open, setOpen] = useState(false)
  const [selectedElectives, setSelectedElectives] = useState<string[]>([])
  const [plan, setPlan] = useState<PaymentPlanType | null>(null)
  const [status, setStatus] = useState<EnrollStatus>("idle")
  const [message, setMessage] = useState("")
  const [reviewOpen, setReviewOpen] = useState(false)
  const [agreed, setAgreed] = useState(false)

  const tuition = level.tuition_fees === null ? null : Number(level.tuition_fees)

  const { electiveLimit } = getLevelRule(level.description)

  const groups = GROUP_ORDER.map((key) => ({
    key,
    units: level.modules_level.filter((m) => m.required === key),
  })).filter((g) => g.units.length > 0)

  /* The modules that would be enrolled: every locked group plus the chosen
     electives. Shared by the submit payload and the review panel. */
  const pickedModules = level.modules_level.filter(
    (entry) =>
      LOCKED.includes(entry.required as TypeKey) ||
      selectedElectives.includes(entry.modules.id)
  )

  const atLimit = selectedElectives.length >= electiveLimit
  const isComplete = selectedElectives.length === electiveLimit
  const isBusy = status === "loading"

  /* The review panel previews the exact instalments the server will create. */
  const planSchedule =
    plan !== null && tuition !== null ? buildPaymentSchedule({ tuition, plan }) : []
  const planTotal = planSchedule.reduce((sum, row) => sum + row.amount, 0)

  useEffect(() => {
    if (!reviewOpen) return
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = ""
    }
  }, [reviewOpen])

  function toggleElective(id: string) {
    setStatus("idle")
    setMessage("")
    setSelectedElectives((prev) =>
      prev.includes(id) ? prev.filter((v) => v !== id) : prev.length < electiveLimit ? [...prev, id] : prev
    )
  }

  async function handleEnroll(): Promise<boolean> {
    if (!plan || tuition === null) return false

    const payload = pickedModules.map((entry) => ({
      level_id: level.id,
      module_id: entry.modules.id,
    }))

    setStatus("loading")
    setMessage("")

    try {
      const res = await fetch("/api/student/enrollments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, modules: payload }),
        credentials: "include",
      })

      const data = await res.json()

      if (!res.ok) {
        setStatus("error")
        setMessage(data?.error ?? "Enrollment failed. Please try again.")
        return false
      }

      const results: EnrollmentResult[] = data?.enrollmentResults ?? []
      const succeeded = results.filter((r) => r?.error == null).length
      const failed = results.length - succeeded

      if (succeeded === 0) {
        setStatus("error")
        setMessage(results[0]?.error?.message ?? "Enrollment failed. Please try again.")
        return false
      }

      setStatus("success")
      setMessage(
        failed > 0
          ? `${succeeded} of ${results.length} modules enrolled · ${failed} failed`
          : `${succeeded} module${succeeded === 1 ? "" : "s"} enrolled successfully`
      )
      return true
    } catch {
      setStatus("error")
      setMessage("Could not reach the server. Please try again.")
      return false
    }
  }

  /** Confirm only closes the review once the server accepted the enrollment;
   *  an error stays visible in the panel. */
  async function confirmEnroll() {
    const ok = await handleEnroll()
    if (ok) {
      setReviewOpen(false)
      setAgreed(false)
    }
  }

  return (
    <div className="w-full mt-5 ">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-surface-container-high text-on-surface text-[14px] font-medium transition-colors hover:opacity-80"
      >
        Enroll Course
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.25 }} className="flex">
          <ChevronDown className="w-4 h-4" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="panel"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
            className="overflow-hidden"
          >

              <div className="m-3">
                <div className="px-5 pt-5 pb-4 ">
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-[13px] font-medium text-on-surface">Select modules</h3>
                    <span className="text-[12px] text-on-surface-variant">
                      {electiveLimit === 0
                        ? "all required"
                        : `${selectedElectives.length} of ${electiveLimit} elective${electiveLimit === 1 ? "" : "s"}`}
                    </span>
                  </div>

                  <div className="mt-4 w-full max-w-2xl space-y-5">
                  {groups.map((group) => {
                    const meta = TYPE_META[group.key]
                    const isLocked = LOCKED.includes(group.key)
                    return (
                      <div key={group.key} className="space-y-1">
                        <div className="flex items-center gap-1.5 pb-1">
                          <span className={cn("w-1.5 h-1.5 rounded-full", meta.dot)} />
                          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-on-surface-variant">
                            {meta.label}
                          </span>
                          {isLocked && <Lock className="w-3 h-3 text-outline" />}
                        </div>

                        {group.units.map((entry) => {
                          const unit = entry.modules
                          const checked = isLocked || selectedElectives.includes(unit.id)
                          const blocked = group.key === "elective" && !checked && atLimit
                          return (
                            <button
                              key={unit.id}
                              type="button"
                              disabled={isLocked || blocked || isBusy}
                              onClick={() => group.key === "elective" && toggleElective(unit.id)}
                              aria-pressed={checked}
                              className={cn(
                                "w-full flex items-center gap-2.5 rounded-md py-1.5 text-left transition-colors",
                                isLocked || blocked || isBusy
                                  ? "cursor-default text-on-surface-variant"
                                  : "cursor-pointer hover:bg-surface-container-low"
                              )}
                            >
                              <span
                                className={cn(
                                  "grid place-items-center w-4 h-4 shrink-0 rounded-full transition-colors",
                                  checked ? "bg-primary" : "bg-surface-container-high"
                                )}
                              >
                                <AnimatePresence initial={false}>
                                  {checked && (
                                    <motion.span
                                      initial={{ scale: 0.4, opacity: 0 }}
                                      animate={{ scale: 1, opacity: 1 }}
                                      exit={{ scale: 0.4, opacity: 0 }}
                                      transition={{ duration: 0.15 }}
                                    >
                                      <Check className="w-2.5 h-2.5 text-on-primary" />
                                    </motion.span>
                                  )}
                                </AnimatePresence>
                              </span>
                              <span className="text-[13px] leading-[18px] text-pretty">{unit.title}</span>
                            </button>
                          )
                        })}
                      </div>
                    )
                  })}
                  </div>
                </div>

                <div className="px-5 pb-4 max-w-2xl">
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-[13px] font-medium text-on-surface">Payment plan</h3>
                    <span className="text-[12px] text-on-surface-variant">
                      Tuition {formatMmk(tuition)}
                    </span>
                  </div>

                  {tuition === null ? (
                    <p className="mt-2 text-[12px] leading-4 text-error">
                      The tuition fee for this level has not been set yet. Contact an
                      administrator.
                    </p>
                  ) : (
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      {PAYMENT_PLAN_ORDER.map((key) => {
                        const meta = PAYMENT_PLAN_META[key]
                        /* Same pure function the server uses, so the preview
                           cannot drift from the rows that get created. */
                        const schedule = buildPaymentSchedule({ tuition, plan: key })
                        const total = schedule.reduce((sum, row) => sum + row.amount, 0)
                        const selected = plan === key

                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setPlan(key)}
                            aria-pressed={selected}
                            className={cn(
                              "rounded-lg border px-3 py-2.5 text-left transition-colors",
                              selected
                                ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                                : "border-outline-variant/30 hover:border-outline-variant/60"
                            )}
                          >
                            <span className="flex items-center justify-between gap-2">
                              <span className="text-[12px] font-[600] leading-4 text-on-surface">
                                {meta.label}
                              </span>
                              {selected && (
                                <Check className="w-3.5 h-3.5 shrink-0 text-primary" />
                              )}
                            </span>
                            <span className="mt-0.5 block text-[11px] leading-4 text-on-surface-variant">
                              {meta.note}
                            </span>
                            <span className="mt-1 block font-mono text-[12px] font-[600] leading-4 text-on-surface tabular-nums">
                              {formatMmk(total)}
                            </span>
                            {key === "monthly" && (
                              <span className="block font-mono text-[10px] leading-3 text-on-surface-variant">
                                {formatMmk(schedule[0].amount)} / month
                              </span>
                            )}
                            {key === "30/30/45" && (
                              <span className="block text-[10px] leading-3 text-on-surface-variant">
                                3 payments
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 px-5 py-3.5">
                  <div className="flex-1 min-w-0">
                    <AnimatePresence mode="wait" initial={false}>
                      {status === "success" && (
                        <motion.p
                          key="success"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="flex items-center gap-1.5 text-[13px] leading-[18px] text-on-surface"
                        >
                          <Check className="w-4 h-4 shrink-0 text-primary" />
                          {message}
                        </motion.p>
                      )}
                      {status === "error" && (
                        <motion.p
                          key="error"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="flex items-start gap-1.5 text-[13px] leading-[18px] text-error"
                        >
                          <CircleAlert className="w-4 h-4 shrink-0 mt-px" />
                          {message}
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </div>

                  {status !== "success" && (
                    <button
                      type="button"
                      disabled={!isComplete || isBusy || !plan || tuition === null}
                      onClick={() => setReviewOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[14px] font-medium bg-primary text-on-primary transition-opacity enabled:hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      Enroll
                    </button>
                  )}
                </div>
              </div>


          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {reviewOpen && plan && tuition !== null && (
          <motion.div
            key="review"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
            className="fixed inset-0 z-50 flex flex-col bg-surface text-on-surface"
            role="dialog"
            aria-modal="true"
            aria-label="Review enrollment"
          >
            <header className="flex items-start justify-between gap-4 border-b border-outline-variant/20 px-6 py-5">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-on-surface-variant">
                  Review enrollment
                </p>
                <h2 className="mt-1 truncate text-[20px] font-bold leading-7 text-primary">
                  {level.description}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                disabled={isBusy}
                aria-label="Close review"
                className="cursor-pointer rounded-md p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface disabled:opacity-50"
              >
                <X className="size-5" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto">
              <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-6">
                <section>
                  <h3 className="text-[13px] font-[600] leading-[18px] text-on-surface">
                    Modules to enroll ({pickedModules.length})
                  </h3>
                  <ul className="mt-3 divide-y divide-outline-variant/15 overflow-hidden rounded-xl border border-outline-variant/20 bg-surface-container-lowest">
                    {pickedModules.map((entry) => (
                      <li
                        key={entry.modules.id}
                        className="flex items-center gap-3 px-4 py-2.5"
                      >
                        <span className="shrink-0 rounded bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] font-medium leading-4 text-primary">
                          {entry.modules.code}
                        </span>
                        <span className="min-w-0 truncate text-[13px] leading-[18px] text-on-surface">
                          {entry.modules.title}
                        </span>
                        <span className="ml-auto shrink-0 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                          {entry.required}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-outline-variant/20 bg-surface-container-lowest px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-on-surface-variant">
                      Total duration
                    </p>
                    <p className="mt-1 text-[16px] font-bold leading-6 text-on-surface">
                      {formatDurationMonths(level.duration)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-outline-variant/20 bg-surface-container-lowest px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-on-surface-variant">
                      Payment plan
                    </p>
                    <p className="mt-1 text-[16px] font-bold leading-6 text-on-surface">
                      {PAYMENT_PLAN_META[plan].label}
                    </p>
                    <p className="mt-0.5 text-[12px] leading-4 text-on-surface-variant">
                      {PAYMENT_PLAN_META[plan].note} · {formatMmk(planTotal)}
                    </p>
                  </div>
                </section>

                <section className="overflow-hidden rounded-xl border border-outline-variant/20 bg-surface-container-lowest">
                  <header className="border-b border-outline-variant/15 px-4 py-3">
                    <h3 className="text-[13px] font-[600] leading-[18px] text-on-surface">
                      Terms and conditions
                    </h3>
                  </header>
                  <ul className="list-disc space-y-2 px-8 py-4 text-[12px] leading-[18px] text-on-surface-variant">
                    <li>
                      Your enrollment is submitted for administrator approval before any
                      modules are assigned.
                    </li>
                    <li>
                      The tuition fee and payment plan shown above are what will be
                      invoiced once approved. The first invoice is emailed to your
                      registered address.
                    </li>
                    <li>
                      Instalments fall due at month-end. When the current month-end is 10
                      days away or less, the plan starts on the 1st of the following month.
                    </li>
                    <li>
                      You cannot enroll in a new course until every currently enrolled
                      module has been scored.
                    </li>
                    <li>
                      Modules and fees cannot be changed after confirmation. Contact the
                      CodePoint Academy office instead.
                    </li>
                  </ul>
                  <label className="flex cursor-pointer items-start gap-2.5 border-t border-outline-variant/15 px-4 py-3 text-[12px] leading-[18px] text-on-surface">
                    <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(event) => setAgreed(event.target.checked)}
                      disabled={isBusy}
                      className="mt-0.5 size-4 cursor-pointer accent-primary"
                    />
                    I have read and agree to the terms and conditions.
                  </label>
                </section>

                {status === "error" && (
                  <p
                    role="alert"
                    className="flex items-start gap-1.5 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-[13px] leading-[18px] text-destructive"
                  >
                    <CircleAlert className="mt-px size-4 shrink-0" />
                    {message}
                  </p>
                )}
              </div>
            </div>

            <footer className="border-t border-outline-variant/20 bg-surface-container-lowest px-6 py-4">
              <div className="mx-auto flex w-full max-w-3xl flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => setReviewOpen(false)}
                  disabled={isBusy}
                  className="inline-flex items-center justify-center rounded-lg border border-outline-variant/40 px-4 py-2 text-[14px] font-medium text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void confirmEnroll()}
                  disabled={!agreed || isBusy}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-[14px] font-medium text-on-primary transition-opacity enabled:hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  {isBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {isBusy ? "Enrolling" : "Confirm enrollment"}
                </button>
              </div>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
