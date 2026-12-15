import Image from "next/image"
import Link from "next/link"

/** Landing page for signed-out visitors. Signed-in users never see it: the
 *  proxy redirects them from `/` to their role's home. */
export default function Home() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-surface px-6 text-on-surface">
      <main className="relative z-10 flex flex-col items-center text-center">
        <h1 className="text-[34px] font-extrabold leading-[1.15] tracking-[-0.03em] text-primary sm:text-[44px]">
          Welcome to
        </h1>

        <Image
          src="/codepoint_logo.png"
          alt="CodePoint Academy"
          width={220}
          height={220}
          priority
          className="mt-6 h-auto w-[180px] sm:w-[220px]"
        />

        <Link
          href="/login"
          className="mt-8 inline-flex h-11 items-center justify-center rounded-lg bg-primary px-8 text-[15px] font-[600] leading-5 text-on-primary transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Go to login
        </Link>
      </main>

      {/* Same quiet ring motif as the login page, kept decorative. */}
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 opacity-[0.08]">
        <svg
          width="420"
          height="420"
          viewBox="0 0 420 420"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="210" cy="210" r="190" stroke="currentColor" strokeWidth="1" className="text-outline" />
          <circle cx="210" cy="210" r="125" stroke="currentColor" strokeWidth="1" strokeDasharray="8 8" className="text-outline" />
          <circle cx="210" cy="210" r="60" stroke="currentColor" strokeWidth="2" className="text-outline" />
          <circle cx="210" cy="210" r="3" fill="currentColor" className="text-primary" />
        </svg>
      </div>
    </div>
  )
}
