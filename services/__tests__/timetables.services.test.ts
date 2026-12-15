jest.mock("@/lib/supabase/server.client", () => ({
  createClient: jest.fn(),
}))

import { createClient } from "@/lib/supabase/server.client"
import { TimetablesService } from "@/services/timetables/services"

const mockCreateClient = createClient as jest.MockedFunction<typeof createClient>

/** Makes `createClient()` resolve to just the `rpc` the service uses. */
function mockRpc(response: { data?: unknown; error?: { message: string } | null }) {
  const rpc = jest.fn().mockResolvedValue(response)
  mockCreateClient.mockResolvedValue({ rpc } as never)
  return rpc
}

describe("TimetablesService.getWindowAvailability", () => {
  it("passes the window and the optional ids to the RPC", async () => {
    const rpc = mockRpc({ data: { classSlots: [] }, error: null })

    await TimetablesService.getWindowAvailability({
      dayOfWeek: 3,
      start: "09:00",
      end: "12:00",
      teacherId: "teacher-1",
      batchId: "batch-1",
      excludeId: "session-1",
    })

    expect(rpc).toHaveBeenCalledWith("get_window_availability", {
      p_day_of_week: 3,
      p_start: "09:00",
      p_end: "12:00",
      p_teacher_id: "teacher-1",
      p_batch_id: "batch-1",
      p_exclude_id: "session-1",
    })
  })

  it("sends null for ids the caller omitted", async () => {
    const rpc = mockRpc({ data: { classSlots: [] }, error: null })

    await TimetablesService.getWindowAvailability({
      dayOfWeek: 1,
      start: "08:00",
      end: "10:00",
    })

    expect(rpc).toHaveBeenCalledWith(
      "get_window_availability",
      expect.objectContaining({
        p_teacher_id: null,
        p_batch_id: null,
        p_exclude_id: null,
      })
    )
  })

  it("returns the RPC payload", async () => {
    const slot = { id: "timetable-1", class_id: "class-1" }
    mockRpc({
      data: { classSlots: [slot], teacherConflict: slot, batchConflict: null },
      error: null,
    })

    const result = await TimetablesService.getWindowAvailability({
      dayOfWeek: 2,
      start: "10:00",
      end: "11:00",
    })

    expect(result.classSlots).toEqual([slot])
    expect(result.teacherConflict).toEqual(slot)
    expect(result.batchConflict).toBeNull()
  })

  it("fills in empty defaults when the RPC returns nothing", async () => {
    mockRpc({ data: {}, error: null })

    const result = await TimetablesService.getWindowAvailability({
      dayOfWeek: 2,
      start: "10:00",
      end: "11:00",
    })

    expect(result).toEqual({ classSlots: [], teacherConflict: null, batchConflict: null })
  })

  it("surfaces an RPC error instead of returning an empty board", async () => {
    mockRpc({ data: null, error: { message: "Authentication required" } })

    await expect(
      TimetablesService.getWindowAvailability({
        dayOfWeek: 2,
        start: "10:00",
        end: "11:00",
      })
    ).rejects.toThrow("Authentication required")
  })
})
