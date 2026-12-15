"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { cn } from "@/lib/utils.util"

/**
 * The All / Paid / Unpaid tags on the admin payments page.
 *
 * They live in a client component because the page around them is a server
 * component, which cannot carry event handlers. The selected value is read from
 * (and written to) the URL, so the filter stays bookmarkable.
 */
export function StatusTabs({
  options,
  paramName = "status",
}: {
  options: readonly { label: string; value: string }[]
  paramName?: string
}) {
  const path = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const active = searchParams.get(paramName) ?? ""

  function apply(value: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (value) params.set(paramName, value)
    else params.delete(paramName)
    params.set("page", "1")
    router.push(`${path}?${params.toString()}`)
  }

  return (
    <div className="flex items-center gap-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => apply(option.value)}
          aria-pressed={active === option.value}
          className={cn(
            "px-3 py-1.5 rounded-lg text-[12px] font-[600] leading-[16px] transition-colors",
            active === option.value
              ? "bg-primary text-on-primary"
              : "bg-surface-container-high text-on-surface hover:bg-surface-container"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
