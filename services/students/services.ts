import { createClient } from "@/lib/supabase/server.client";
import { createAdminClient } from "@/lib/supabase/admin.client";
import { NotificationsService } from "@/services/notifications/services";
import { first } from "@/lib/supabase.util";
import { AttendanceService } from "@/services/attendances/services";
import { HttpError } from "@/lib/errors/http.error";
import { buildPaymentSchedule } from "@/lib/payment.util";
import { formatMmk } from "@/lib/fee.util";
import { buildPaymentInvoiceMessage, paymentNotificationLink } from "@/lib/notification.util";
import { enqueueEmail } from "@/lib/queue/email.queue";
import type { PaymentPlanType } from "@/types/payment.type";

const PAGE_SIZE = 20;

/** A row from `modules_level`. Both embeds are unions because the untyped
 *  client models to-one relations as arrays; read them through `first()`. */
type ModuleLevelRow = {
  module_id: string
  level_id: string
  required: string
  levels: { description: string } | { description: string }[] | null
  modules: { code: string } | { code: string }[] | null
}


const TIMETABLE_SELECT = `
  *,
  batches(
    batch_name
  ),
  modules(
    title,
    code
  ),
  profiles(
    full_name,
    email
  ),
  classes(
    class_number,
    location
  )
  `

function normalizeTitle(value: string) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/** "Level 4 Diploma in Computing" -> 4; anything unparseable -> null. */
function levelNumber(description: string | null | undefined): number | null {
  const match = description?.match(/\bLEVEL\s*(\d+)/i);
  return match ? Number(match[1]) : null;
}

export class StudentsService {
  static async list(search: string, filter: string, page: number, id?: string) {
    const supabase = await createClient();

    const recentSince = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    let query = supabase
      .from("profiles")
      .select("*", { count: "exact" })
      .eq("role", "student")
      .range(from, to);

    if (id) {
      query = query.eq("id", id);
    }

    if (search) {
      query = query.ilike("full_name", `%${search}%`);
    }

    if (filter === "recent") {
      query = query.gte("created_at", recentSince);
    }

    query = query.order("created_at", { ascending: false });

    const { data: students, error } = await query;

    let countQuery = supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "student");

    if (id) {
      countQuery = countQuery.eq("id", id);
    }

    if (search) {
      countQuery = countQuery.ilike("full_name", `%${search}%`);
    }

    if (filter === "recent") {
      countQuery = countQuery.gte("created_at", recentSince);
    }

    const { count } = await countQuery;

    const { count: newEnrollments } = await supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "student")
      .gte("created_at", recentSince);

    if (error) {
      throw new Error("Failed to fetch students");
    }

    const totalCount = count ?? 0;

    return { students, totalCount, newEnrollments, page, totalPages: Math.ceil(totalCount / PAGE_SIZE) };
  }

  static async getStudentOverview() {
    const supabase = await createClient();

    const { count: coursesEnrolledCount, error: courseEnrollmentError } = await supabase
      .from("student_enrollments")
      .select("module_id", {count: "exact"})

    if (courseEnrollmentError) {
      throw new Error(courseEnrollmentError.message)
    }

    const { data: assignedBatches, error: batchesError } = await supabase
      .from("batches")
      .select("*")

    if (batchesError) {
      throw new Error(batchesError.message)
    }

    const { data: timetableData, error: timetableDataError } = await supabase
      .from("timetables")
      .select(TIMETABLE_SELECT)


    if (timetableDataError) {
      throw new Error(timetableDataError.message)
    }

    return { coursesEnrolledCount, assignedBatches, timetableData }

  }

  /** Delegates: a student's month is the same calendar, narrowed to their rows. */
  static async getAttendance(batchId: string, date: string | null) {
    return AttendanceService.getStudentCalendar(batchId, date);
  }

  static async getEnrollments() {
    const supabase = await createClient()

    const { data: userData, error: userError } = await supabase.auth.getUser()

    if (userError) throw new Error(userError.message)

    const user = userData.user
    if (!user) throw new HttpError(401, "Authentication required.")

    const { data: enrollmentsData, error: enrollmentsError } = await supabase
      .from("student_enrollments")
      .select(`
        id,
        enrolled_at,
        status,
        modules(
          id,
          code,
          title
        ),
        levels(
          id,
          description
        )
        `)

    if (enrollmentsError) {
      throw new Error(enrollmentsError.message)
    }

    /* Scores are keyed by student + module, with no direct relation an embed
       could follow from an enrolment row, so they are fetched once and matched
       by module id. Limited to this student by the score board's read policy
       and by the explicit filter. */
    const { data: scoreData, error: scoreError } = await supabase
      .from("score_board")
      .select("module_id, score, credit")
      .eq("student_id", user.id)

    if (scoreError) {
      throw new Error(scoreError.message)
    }

    const scoresByModule = new Map(
      (scoreData ?? []).map((row) => [row.module_id, row])
    )

    const enrollments = (enrollmentsData ?? []).map((row) => {
      const moduleRef = first(
        row.modules as
          | { id: string; code: string; title: string }
          | Array<{ id: string; code: string; title: string }>
          | null
          | undefined
      )
      const score = moduleRef ? scoresByModule.get(moduleRef.id) : undefined

      return {
        ...row,
        score: score?.score ?? null,
        credit: score?.credit ?? null,
      }
    })

    return { enrollments }
  }

  /** Admin: all payments across students with filtering and pagination. */
  static async getAllPayments({
    page = 1,
    limit = 20,
    search = "",
    status = "",
    month = "",
  }: {
    page?: number
    limit?: number
    search?: string
    status?: string
    month?: string
  }) {
    const supabase = await createAdminClient()

    const from = (page - 1) * limit
    const to = from + limit - 1

    let query = supabase
      .from("payments")
      .select(
        `
        id,
        student_id,
        payment_plan,
        amount,
        status,
        pay_date,
        created_at,
        invoice_sent,
        invoice_sent_date,
        profiles!student_id (
          id,
          full_name,
          email
        ),
        payment_histories (
          id,
          amount,
          payment_method,
          created_at
        )
      `,
        { count: "exact" }
      )
      .range(from, to)
      .order("created_at", { ascending: false })

    if (search) {
      query = query.or(`profiles.full_name.ilike.%${search}%,profiles.email.ilike.%${search}%`)
    }

    if (status === "paid" || status === "unpaid") {
      query = query.eq("status", status)
    }

    if (month) {
      // month format: "YYYY-MM"
      const [year, monthNum] = month.split("-").map(Number)
      const startDate = new Date(year, monthNum - 1, 1).toISOString()
      const endDate = new Date(year, monthNum, 1).toISOString()
      query = query.gte("created_at", startDate).lt("created_at", endDate)
    }

    const { data, error, count } = await query

    if (error) throw new Error(error.message)

    return {
      payments: data ?? [],
      totalCount: count ?? 0,
      totalPages: Math.ceil((count ?? 0) / limit),
      page,
    }
  }

  /** The caller's own payment plan rows with the payments recorded against
   *  each. RLS already scopes both tables to the signed-in student. */
  static async getPayments() {
    const supabase = await createClient()

    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError) throw new Error(userError.message)
    if (!userData.user) throw new HttpError(401, "Authentication required.")

    const { data, error } = await supabase
      .from("payments")
      .select(`
        id,
        payment_plan,
        amount,
        status,
        pay_date,
        created_at,
        invoice_sent,
        invoice_sent_date,
        payment_histories(
          id,
          amount,
          payment_method,
          transaction_screenshot,
          additional_note,
          created_at
        )
      `)
      .eq("student_id", userData.user.id)
      .order("pay_date", { ascending: true })

    if (error) throw new Error(error.message)

    return { payments: data ?? [] }
  }

  static async createEnrollment(plan: PaymentPlanType, body: Array<{ module_id: string, level_id: string }>) {
    const supabase = await createClient()

    const { data: userData, error: userError } = await supabase.auth.getUser()

    if (userError) {
      throw new Error(userError.message)
    }

    const { user } = userData

    const { data: pendingEnrollments, error: unassignedEnrollmentsError } = await supabase
      .from("student_enrollments")
      .select("id")
      .eq("student_id", user.id)
      .eq("status", "unassigned")
      .limit(1)

    if (unassignedEnrollmentsError) {
      throw new Error(unassignedEnrollmentsError.message)
    }

    if (pendingEnrollments && pendingEnrollments.length > 0) {
      throw new Error("You have pending enrollments for admin approval. You cannot enrolled anymore courses for now")
    }

    /* A student may only start a new course once everything they are already
       enrolled in has a score. An unscored module means the previous level is
       still in progress, regardless of any batch's status. */
    const { data: enrolledModules, error: enrolledModulesError } = await supabase
      .from("student_enrollments")
      .select("module_id")
      .eq("student_id", user.id)

    if (enrolledModulesError) {
      throw new Error(enrolledModulesError.message)
    }

    const enrolledModuleIds = [
      ...new Set(
        (enrolledModules ?? [])
          .map((row) => row.module_id)
          .filter((id): id is string => Boolean(id))
      ),
    ]

    if (enrolledModuleIds.length > 0) {
      const { data: scored, error: scoredError } = await supabase
        .from("score_board")
        .select("module_id")
        .eq("student_id", user.id)
        .in("module_id", enrolledModuleIds)

      if (scoredError) {
        throw new Error(scoredError.message)
      }

      const scoredModuleIds = new Set((scored ?? []).map((row) => row.module_id))
      const unscored = enrolledModuleIds.filter((id) => !scoredModuleIds.has(id))

      if (unscored.length > 0) {
        throw new Error(
          "Your enrolled modules have not all been scored yet. You cannot enroll in a new course until they are."
        )
      }
    }

    const modulesFlatIds = body.map(item => {
      return item.module_id
    })

    const levelsFlatIds = body.map(item => {
      return item.level_id
    })

    const { data: moduleLevelsData, error: moduleLevelsError } = await supabase
      .from("modules_level")
      .select(`
        module_id,
        level_id,
        required,
        levels(
          description
        ),
        modules(
          code
        )
        `)
      .in("module_id", modulesFlatIds)
      .in("level_id", levelsFlatIds)

    if (moduleLevelsError) {
      throw new Error(moduleLevelsError.message)
    }

    // See `first()`: the untyped client models these embeds as arrays.
    const typedModuleLevels = moduleLevelsData as unknown as ModuleLevelRow[]

    // `level` is the qualification title; the rest are per-type tallies.
    type LevelCombination = { level: string } & Record<string, string | number>

    const requiredValidMap = new Map<string, LevelCombination>()

    typedModuleLevels.forEach(item => {
      const levelDescription = first<{ description: string }>(item.levels)?.description
      if (!levelDescription) return

      let entry = requiredValidMap.get(levelDescription)
      if (!entry) {
        entry = { level: levelDescription }
        requiredValidMap.set(levelDescription, entry)
      }

      const required = item.required

      if (!entry[required]) {
        entry[required] = 1
      } else {
        entry[required] = Number(entry[required]) + 1
      }
    })

    const levelModulesCombination = Array.from(requiredValidMap.values())[0]

    if (!levelModulesCombination) {
      throw new Error("Invalid enrollment!")
    }

    // Level titles come from the DB and their casing has varied ("LEVEL 3"
    // vs "Level 3"), so compare normalised rather than by exact string.
    const levelKey = normalizeTitle(levelModulesCombination.level)

    if (levelKey === "level 3 diploma in computing") {
      if (levelModulesCombination.core !== 5) {
        throw new Error("Invalid enrollment!")
      }
    } else if (levelKey === "level 4 diploma in computing") {
      if (levelModulesCombination.core !== 5 || levelModulesCombination.mandatory !== 3) {
        throw new Error("Invalid enrollment!")
      }
    } else if (levelKey === "level 4 diploma in computing with business management") {
      if (levelModulesCombination.core !== 4 || levelModulesCombination.mandatory !== 3 || levelModulesCombination.elective !== 1 ) {
        throw new Error("Invalid enrollment!")
      }
    } else if (levelKey === "level 5 diploma in computing") {
      if (levelModulesCombination.specialist !== 4 || levelModulesCombination.elective !== 2) {
        throw new Error("Invalid enrollment!")
      }
    } else if (levelKey === "level 5 diploma in computing with business management") {
      // level-rules.md specifies 4 specialist + 2 elective for this diploma.
      if (levelModulesCombination.specialist !== 4 || levelModulesCombination.elective !== 2) {
        throw new Error("Invalid enrollment!")
      }
    } else {
      throw new Error("Invalid enrollment!")
    }

    /* A payment plan is one set of `payments` rows, one per instalment. The
       amount comes from the level's tuition fee, never from the request, and
       the schedule is the same pure function the enroll panel previews. */
    const levelId = body[0]?.level_id
    const levelIds = new Set(body.map((item) => item.level_id))

    if (!levelId || levelIds.size !== 1) {
      throw new Error("Invalid enrollment!")
    }

    const { data: levelRow, error: levelError } = await supabase
      .from("levels")
      .select("description, tuition_fees")
      .eq("id", levelId)
      .maybeSingle()

    if (levelError) {
      throw new Error(levelError.message)
    }

    const requestedLevel = levelNumber(levelRow?.description)

    const { data: priorEnrollments, error: priorError } = await supabase
      .from("student_enrollments")
      .select("levels(description)")
      .eq("student_id", user.id)

    if (priorError) {
      throw new Error(priorError.message)
    }

    /* Levels stack, so a student who already holds a higher level cannot go
       back down. Unparseable titles are ignored rather than blocking: a wrong
       "no" here would lock someone out of enrolling at all. */
    const highestPrior = (priorEnrollments ?? []).reduce<number | null>((highest, row) => {
      const number = levelNumber(first<{ description: string }>(row.levels)?.description)
      return number !== null && (highest === null || number > highest) ? number : highest
    }, null)

    if (requestedLevel !== null && highestPrior !== null && requestedLevel < highestPrior) {
      throw new Error(
        `You already have enrollments for a higher level (Level ${highestPrior}). You cannot enroll in a lower level.`
      )
    }

    const tuition =
      levelRow?.tuition_fees === null || levelRow?.tuition_fees === undefined
        ? null
        : Number(levelRow.tuition_fees)

    if (tuition === null || !Number.isFinite(tuition)) {
      throw new Error(
        "The tuition fee for this level has not been set yet. Please contact an administrator."
      )
    }

    const schedule = buildPaymentSchedule({ tuition, plan })

    /* A student may only read payment rows (RLS has no INSERT policy for
       them), and these rows are derived from the level's fee rather than from
       anything the client sent, so the service writes them with the admin key
       after the validations above. */
    const admin = createAdminClient()

    const { data: paymentRows, error: paymentError } = await admin
      .from("payments")
      .insert(
        schedule.map((row) => ({
          student_id: user.id,
          payment_plan: plan,
          amount: row.amount,
          status: "unpaid",
          pay_date: row.payDate,
        }))
      )
      .select("id, amount, pay_date")

    if (paymentError) {
      throw new Error(paymentError.message)
    }

    const enrollmentPromise = body.map(item => {
      return supabase.from('student_enrollments').insert({
        student_id: user.id,
        module_id: item.module_id,
        level_id: item.level_id,
      })
    })

    const enrollmentResults = await Promise.all(enrollmentPromise)

    /* Nothing enrolled: do not leave a payment plan the student never got
       modules for. A partial success keeps the plan, since some modules did
       move. */
    const failed = enrollmentResults.filter((result) => result.error)

    if (failed.length === enrollmentResults.length && paymentRows && paymentRows.length > 0) {
      await admin
        .from("payments")
        .delete()
        .in("id", paymentRows.map((row) => row.id))
    }

    /* The first instalment of the new plan is billed right away: an email with
       the invoice and an inbox notification linking to that row. Matching on
       the due date rather than array order, which the insert does not promise. */
    const invoicePayment =
      paymentRows?.find((row) => row.pay_date === schedule[0].payDate) ?? paymentRows?.[0]

    if (failed.length < enrollmentResults.length && invoicePayment) {
      const dueLabel = new Date(`${invoicePayment.pay_date}T00:00:00`).toLocaleDateString(
        "en-US",
        { day: "numeric", month: "short", year: "numeric" }
      )

      await Promise.allSettled([
        enqueueEmail({
          kind: "payment-invoice",
          paymentId: invoicePayment.id,
          studentId: user.id,
          levelDescription: levelRow?.description ?? "",
        }),
        NotificationsService.create({
          data: {
            message: buildPaymentInvoiceMessage(
              formatMmk(Number(invoicePayment.amount)),
              dueLabel
            ),
            link: paymentNotificationLink(invoicePayment.id),
          },
          senderIds: [],
          recipientId: user.id,
          type: "payment_invoice",
        }),
      ])
    }

    /* Every row is created as `unassigned`, so nothing moves until an admin
       approves it. This is the prompt, and it lands them on the enrollments
       queue filtered to this student. */
    if (failed.length === 0) {
      await this.notifyAdminsOfEnrollment(user.id, moduleLevelsData as unknown as ModuleLevelRow[])
    }

    return { enrollmentResults }
  }

  private static async notifyAdminsOfEnrollment(studentId: string, moduleLevels: ModuleLevelRow[]) {
    try {
      const supabase = await createClient()

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", studentId)
        .maybeSingle()

      if (profileError || !profile) return

      const moduleCodes: string[] = []
      for (const row of moduleLevels) {
        const code = first<{ code?: string | null }>(row.modules)?.code
        if (code && !moduleCodes.includes(code)) moduleCodes.push(code)
      }

      await NotificationsService.notifyAdminsOfEnrollmentRequest({
        studentId,
        studentName: profile.full_name,
        moduleCodes: moduleCodes.sort(),
        level: first<{ description?: string | null }>(moduleLevels[0]?.levels)?.description ?? null,
      })
    } catch (error) {
      // Never fail a successful enrolment because the announcement did not send.
      console.error("[notifications] enrollment request failed:", error)
    }
  }

  static async getTimetables(ids?: string[]) {
    const supabase = await createClient()

    let query = supabase
      .from("timetables")
      .select(TIMETABLE_SELECT)

    /* Accepts the parameter repeated, matching the admin and teacher timetable
       lists: a swap links to two sessions at once. RLS already confines a
       student to their own batches, so a foreign id simply matches nothing. */
    if (ids && ids.length > 0) {
      query = query.in("id", ids)
    }

    const { data, error } = await query

    if (error) {
      throw new Error(error.message)
    }

    return data
  }

  static async getBatches() {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from("batches")
      .select(`
        *,
        batch_level(
          levels(
            description
          )
        )
        `)

    if (error) throw new Error(error.message)

    const finalData = data?.map(item => {
      const { id, batch_name, created_at, status, batch_level } = item
      const levels = batch_level?.map((bl: {levels: {description: string}}) => {
        return bl.levels.description
      })

      return {id, batch_name, created_at, status, levels}
    })

    return finalData
  }

  static async getBatchDetail(id: string) {
    const supabase = await createClient()

    const { data: batchData, error: batchError } = await supabase
      .from("batches")
      .select(`
        *,
        batch_level(
          levels(
            description
          )
        )
        `)
      .eq("id", id)
      .maybeSingle()

    if (batchError) throw new Error(batchError.message)

    const { data: batchAssignmentsData, error: batchAssignmentsError } = await supabase
      .rpc("get_batch_students", { p_batch_id: id })

    if (batchAssignmentsError) throw new Error(batchAssignmentsError.message)

    const { id: batchId, batch_name, created_at, status, batch_level } = batchData

    const formattedBatchData = {
      id: batchId,
      batch_name,
      created_at,
      status,
      levels: batch_level.map((bl: { levels: { description: string } }) => {
        return bl.levels.description
      })
    }

    const finalData = {
      ...formattedBatchData,
      students: batchAssignmentsData
    }


    return finalData

  }
}
