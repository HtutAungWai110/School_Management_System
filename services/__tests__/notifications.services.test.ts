jest.mock("@/lib/supabase/server.client", () => ({
  createClient: jest.fn(),
}))

jest.mock("@/lib/queue/notification.queue", () => ({
  enqueueNotification: jest.fn(),
}))

import { createClient } from "@/lib/supabase/server.client"
import { enqueueNotification } from "@/lib/queue/notification.queue"
import { NotificationsService } from "@/services/notifications/services"

const mockCreateClient = createClient as jest.MockedFunction<typeof createClient>
const mockEnqueue = enqueueNotification as jest.MockedFunction<typeof enqueueNotification>

describe("NotificationsService", () => {
  it("create hands the payload to the queue instead of writing it", async () => {
    const payload = {
      data: { message: "Hello", link: "/somewhere" },
      senderIds: ["sender-1"],
      recipientId: "recipient-1",
      type: "score_posted" as const,
    }

    await NotificationsService.create(payload)

    expect(mockEnqueue).toHaveBeenCalledWith(payload)
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it("notifyStudentOfScore enqueues the score message and module link", async () => {
    await NotificationsService.notifyStudentOfScore({
      studentId: "student-1",
      moduleId: "module-1",
      moduleCode: "NCC2004",
      score: 85,
      credit: "distinction",
      actorId: "teacher-1",
    })

    expect(mockEnqueue).toHaveBeenCalledTimes(1)
    expect(mockEnqueue).toHaveBeenCalledWith({
      data: {
        message: "Your score for NCC2004 is 85 (Distinction)",
        link: "/student/dashboard/enrollments?moduleId=module-1",
      },
      senderIds: ["teacher-1"],
      recipientId: "student-1",
      type: "score_posted",
    })
  })

  it("notifyStudentOfSubmissionStatus uses the outcome as the type", async () => {
    await NotificationsService.notifyStudentOfSubmissionStatus({
      studentId: "student-1",
      assignmentId: "assignment-1",
      actorId: "teacher-1",
      status: "turneddown",
      moduleCode: "NCC1001",
    })

    expect(mockEnqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientId: "student-1",
        senderIds: ["teacher-1"],
        type: "assignment_turned_down",
        data: expect.objectContaining({
          link: "/student/dashboard/assignments/assignment-1",
        }),
      })
    )
  })

  it("notifyStudentOfSubmissionReceived enqueues one job", async () => {
    await NotificationsService.notifyStudentOfSubmissionReceived({
      studentId: "student-1",
      assignmentId: "assignment-1",
      actorId: "teacher-1",
    })

    expect(mockEnqueue).toHaveBeenCalledTimes(1)
    expect(mockEnqueue).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: "student-1", type: "assignment_received" })
    )
  })
})
