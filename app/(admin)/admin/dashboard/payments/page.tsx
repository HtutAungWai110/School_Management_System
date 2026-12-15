import { serverFetch } from "@/lib/server.service"
import { PaginationNav } from "@/components/navigation/pagination-nav.component"
import { MetricCard } from "@/components/admin/metric-card.component"
import { AdminPaymentRow } from "@/components/admin/admin-payment-row.component"
import { CircleHelp, CreditCard as CreditCardIcon, DollarSign as DollarSignIcon, AlertCircle as AlertCircleIcon } from "lucide-react"
import { NotificationBell } from "@/components/notifications/notification-bell.component"
import SearchBar from "@/components/search/searchbar.component"
import { StatusTabs } from "@/components/search/status-tabs.component"
import FilterButton from "@/components/search/filter-dropdown.component"
import { monthOptions, resolveMonthFilter } from "@/lib/month-options.util"
import type { AdminPaymentRow as AdminPaymentRowData } from "@/types/payment.type"

const STATUS_OPTIONS = [
  { label: "All", value: "" },
  { label: "Paid", value: "paid" },
  { label: "Unpaid", value: "unpaid" },
] as const

const MONTH_OPTIONS = monthOptions()

function formatAmount(value: number | string): string {
  const n = typeof value === "string" ? Number(value) : value
  if (!Number.isFinite(n)) return "—"
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "MMK", maximumFractionDigits: 0 }).format(n)
}

interface AdminPaymentsData {
  payments: AdminPaymentRowData[]
  totalCount: number
  totalPages: number
  page: number
}

export default async function AdminPaymentsPage({ searchParams }: { searchParams: Promise<{ page?: string; search?: string; status?: string; month?: string; payment_id?: string }> }) {
  const { page, search, status, month, payment_id } = await searchParams

  const currentPage = Math.max(parseInt(page ?? "1", 10) || 1, 1)
  const currentStatus = status ?? ""
  /* No month in the URL means this month, not all months. */
  const currentMonth = resolveMonthFilter(month)

  const params = new URLSearchParams()
  params.set("page", String(currentPage))
  if (search) params.set("search", search)
  if (currentStatus) params.set("status", currentStatus)
  if (currentMonth) params.set("month", currentMonth)
  if (payment_id) params.set("payment_id", payment_id)

  const data = await serverFetch(
    `http://localhost:3000/api/admin/payments?${params.toString()}`,
    { next: { revalidate: 60 } }
  ).then((res) => res.json()) as AdminPaymentsData

  const payments = data?.payments ?? []
  const totalCount = data?.totalCount ?? 0
  const totalPages = data?.totalPages ?? 0

  const paidCount = payments.filter((p) => p.status === "paid").length
  const unpaidCount = payments.filter((p) => p.status === "unpaid").length
  const totalAmount = payments.reduce((sum, p) => sum + Number(p.amount), 0)
  const paidAmount = payments.filter((p) => p.status === "paid").reduce((sum, p) => sum + Number(p.amount), 0)
  const unpaidAmount = totalAmount - paidAmount

  return (
    <div className="min-h-screen bg-background flex">
      <main className="min-w-0 flex-1 lg:ml-64">
        <header className="bg-background sticky top-0 z-10 w-full border-b border-outline-variant/10">
          <div className="flex flex-col gap-4 px-4 py-4 max-w-[1440px] mx-4 sm:mx-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-12">
            <h1 className="text-[24px] font-[600] leading-[32px] text-primary">Payment Tracking</h1>
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <button className="text-on-surface-variant hover:text-primary transition-colors duration-200 flex items-center gap-1">
                <CircleHelp className="w-5 h-5" />
                <span className="text-[14px] font-[600] leading-[16px] tracking-[0.05em]">Help</span>
              </button>
              <NotificationBell />
            </div>
          </div>
        </header>

        <div className="px-4 py-6 max-w-[1440px] mx-auto sm:px-6 sm:py-8 lg:px-12 lg:py-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <MetricCard
              icon={CreditCardIcon}
              label="Total Payments"
              value={payments.length}
              badge={String(totalCount)}
              subtitle={`of ${totalCount} total`}
            />
            <MetricCard
              icon={DollarSignIcon}
              label="Total Amount"
              value={formatAmount(totalAmount)}
              badge="All instalments"
              subtitle="All instalments"
            />
            <MetricCard
              icon={DollarSignIcon}
              label="Collected"
              value={formatAmount(paidAmount)}
              badge={`${paidCount} paid`}
              subtitle=""
            />
            <MetricCard
              icon={AlertCircleIcon}
              label="Outstanding"
              value={formatAmount(unpaidAmount)}
              badge={`${unpaidCount} unpaid`}
              subtitle=""
            />
          </div>

          <div className="bg-surface-container-lowest rounded-xl border border-primary/10 overflow-hidden shadow-[0_4px_6px_-1px_rgba(15,23,42,0.05)]">
            <div className="p-6 border-b border-outline-variant/10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-[20px] font-[600] leading-[28px] text-primary">All Payments</h2>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between gap-4">
                <SearchBar placeholder="Search student name or email..." />
                <div className="flex flex-wrap items-center gap-2">
                  <StatusTabs options={STATUS_OPTIONS} />
                  <FilterButton
                    options={MONTH_OPTIONS}
                    label="Due month"
                    paramName="month"
                    defaultValue={currentMonth}
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low">
                  <tr>
                    <th className="px-6 py-3 text-[12px] font-[500] leading-[16px] text-on-surface-variant uppercase tracking-wider">Student</th>
                    <th className="px-6 py-3 text-[12px] font-[500] leading-[16px] text-on-surface-variant uppercase tracking-wider">Plan</th>
                    <th className="px-6 py-3 text-[12px] font-[500] leading-[16px] text-on-surface-variant uppercase tracking-wider text-right">Amount</th>
                    <th className="px-6 py-3 text-[12px] font-[500] leading-[16px] text-on-surface-variant uppercase tracking-wider text-center">Status</th>
                    <th className="px-6 py-3 text-[12px] font-[500] leading-[16px] text-on-surface-variant uppercase tracking-wider text-center">Due Date</th>
                    <th className="px-6 py-3 text-[12px] font-[500] leading-[16px] text-on-surface-variant uppercase tracking-wider text-center">Created</th>
                    <th className="px-6 py-3 text-[12px] font-[500] leading-[16px] text-on-surface-variant uppercase tracking-wider text-center">Invoice</th>
                    <th className="px-6 py-3 text-right text-[12px] font-[500] leading-[16px] text-on-surface-variant uppercase tracking-wider">History</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-6 py-12 text-center text-[14px] leading-[20px] text-on-surface-variant">
                        No payments found
                      </td>
                    </tr>
                  ) : (
                    payments.map((payment) => (
                      <AdminPaymentRow
                        key={payment.id}
                        payment={payment}
                        defaultExpanded={payment.id === payment_id}
                      />
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-4 border-t border-outline-variant/10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-surface-container-low/20">
              <p className="text-[12px] font-[500] leading-[16px] text-on-surface-variant">
                Showing 1-{payments.length} of {totalCount} payments
              </p>
              <PaginationNav page={data.page} totalPages={totalPages} />
            </div>
          </div>
        </div>

        <footer className="bg-surface-container-lowest border-t border-outline-variant/10 mt-10">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 px-4 py-6 sm:px-6 lg:px-12 w-full max-w-[1440px] mx-auto">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-4 md:mb-0">
              <span className="text-[14px] font-[600] leading-[16px] tracking-[0.05em] text-on-surface">CodePoint Academy</span>
              <span className="text-[12px] font-[500] leading-[16px] text-secondary">© 2024 ScholarlyAdmin School Management System</span>
            </div>
            <div className="flex flex-wrap gap-4 sm:gap-6">
              {["Help Center", "Privacy Policy", "Terms of Service"].map((link) => (
                <a key={link} href="#" className="text-[12px] font-[500] leading-[16px] text-on-surface-variant hover:text-primary transition-colors">
                  {link}
                </a>
              ))}
            </div>
          </div>
        </footer>
      </main>
    </div>
  )
}
