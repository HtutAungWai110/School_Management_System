import { createClient, type SupabaseClient } from "@supabase/supabase-js"

/**
 * Integration tests against the local Supabase stack.
 *
 * Unlike the unit suites, these exercise the real pieces together: the Auth
 * admin API, the `handle_new_user` trigger, PostgREST + RLS, and the
 * `get_window_availability` / `create_notification` RPCs.
 *
 * They need the local stack (`supabase start`) and the keys from .env.local.
 * Without those variables the whole suite skips, so `npm run test:integration`
 * stays safe on a machine with no database.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const secretKey = process.env.SUPABASE_SECRET_KEY

const canRun = Boolean(url && publishableKey && secretKey)
const describeIfDatabase = canRun ? describe : describe.skip

describeIfDatabase("Supabase integration", () => {
  const email = `integration-${Date.now()}@example.com`
  const password = "integration-test-password"

  let admin: SupabaseClient
  let student: SupabaseClient
  let userId: string

  beforeAll(async () => {
    admin = createClient(url!, secretKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Integration Test", role: "student" },
    })

    if (error) throw error
    userId = data.user!.id

    student = createClient(url!, publishableKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const signIn = await student.auth.signInWithPassword({ email, password })
    if (signIn.error) throw signIn.error
  })

  afterAll(async () => {
    // Cascades to the profile, payments, and notifications created below.
    if (userId) await admin.auth.admin.deleteUser(userId)
  })

  it("creates the profile from the Auth user via handle_new_user", async () => {
    const { data, error } = await admin
      .from("profiles")
      .select("id, role, full_name")
      .eq("id", userId)
      .single()

    expect(error).toBeNull()
    expect(data).toMatchObject({
      id: userId,
      role: "student",
      full_name: "Integration Test",
    })
  })

  it("lets a student read their own payment but not insert one", async () => {
    const { data: inserted, error: insertError } = await admin
      .from("payments")
      .insert({
        student_id: userId,
        payment_plan: "monthly",
        amount: 1000,
        status: "unpaid",
        pay_date: "2026-12-31",
      })
      .select("id")
      .single()

    expect(insertError).toBeNull()

    const { data: own, error: readError } = await student
      .from("payments")
      .select("id, amount")
      .eq("id", inserted!.id)

    expect(readError).toBeNull()
    expect(own).toHaveLength(1)

    // RLS has a SELECT policy only, so a student-issued insert is denied.
    const { error: studentInsertError } = await student.from("payments").insert({
      student_id: userId,
      payment_plan: "100%",
      amount: 1,
      status: "unpaid",
    })

    expect(studentInsertError).not.toBeNull()
  })

  it("answers the window availability RPC for an authenticated student", async () => {
    const { data, error } = await student.rpc("get_window_availability", {
      p_day_of_week: 1,
      p_start: "09:00",
      p_end: "12:00",
      p_teacher_id: null,
      p_batch_id: null,
      p_exclude_id: null,
    })

    expect(error).toBeNull()
    expect(data).toEqual(
      expect.objectContaining({
        classSlots: expect.any(Array),
        teacherConflict: null,
        batchConflict: null,
      })
    )
  })

  it("writes a notification through create_notification with the service role", async () => {
    const { error } = await admin.rpc("create_notification", {
      p_recipient_id: userId,
      p_type: "payment_invoice",
      p_data: { message: "Integration test invoice", link: "/student/dashboard/payments" },
      p_sender_ids: [],
    })

    expect(error).toBeNull()

    const { data, error: readError } = await admin
      .from("notifications")
      .select("id, data")
      .eq("recipient_id", userId)
      .eq("type", "payment_invoice")

    expect(readError).toBeNull()
    expect(data?.length).toBeGreaterThan(0)
  })
})
