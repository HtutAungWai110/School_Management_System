"use client"

import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils.util"

const LINKS = [
  { label: "Help Center", href: "#" },
  { label: "Privacy Policy", href: "#" },
  { label: "Terms of Service", href: "#" },
]

/**
 * The footer shared by the admin, teacher and student areas.
 *
 * It is rendered once per area from the section layout. Dashboard pages have a
 * fixed 256px sidebar, so the footer shifts right on large screens there; the
 * pathname is what distinguishes them, since a layout cannot know its own route.
 */
export function UniversalFooter() {
  const pathname = usePathname() ?? ""
  const besideSidebar = /^\/(admin|teacher|student)\/dashboard(\/|$)/.test(pathname)

  return (
    <footer
      className={cn(
        "mt-10 border-t border-outline-variant/10 bg-surface-container-lowest",
        besideSidebar && "lg:pl-64"
      )}
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-3 px-4 py-6 text-center sm:px-6 md:flex-row md:text-left lg:px-12">
        <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span className="text-[13px] font-[600] leading-[16px] text-on-surface">
            CodePoint Academy
          </span>
          <span className="text-[12px] leading-[16px] text-secondary">
            © CodePoint Academy Management System
          </span>
        </p>

        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1"
        >
          {LINKS.map((link, index) => (
            <span key={link.label} className="flex items-center gap-2">
              {index > 0 && (
                <span aria-hidden="true" className="text-on-surface-variant/40">
                  |
                </span>
              )}
              <a
                href={link.href}
                className="text-[12px] leading-[16px] text-on-surface-variant transition-colors hover:text-primary"
              >
                {link.label}
              </a>
            </span>
          ))}
        </nav>
      </div>
    </footer>
  )
}
