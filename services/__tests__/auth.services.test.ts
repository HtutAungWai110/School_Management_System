jest.mock("@/lib/supabase/server.client", () => ({
  createClient: jest.fn(),
}))

jest.mock("@/lib/supabase/admin.client", () => ({
  createAdminClient: jest.fn(),
}))

import { createClient } from "@/lib/supabase/server.client"
import { createAdminClient } from "@/lib/supabase/admin.client"
import { AuthService } from "@/services/auth/services"

const mockCreateClient = createClient as jest.MockedFunction<typeof createClient>
const mockCreateAdminClient = createAdminClient as jest.MockedFunction<typeof createAdminClient>

/** The caller's own profile lookup, used for the admin check. */
function mockCaller(role: string | null, userId = "admin-1") {
  const maybeSingle = jest.fn().mockResolvedValue({ data: role ? { role } : null, error: null })
  const eq = jest.fn(() => ({ maybeSingle }))
  const select = jest.fn(() => ({ eq }))

  mockCreateClient.mockResolvedValue({
    auth: {
      getUser: jest.fn().mockResolvedValue({ data: { user: { id: userId } }, error: null }),
    },
    from: jest.fn(() => ({ select })),
  } as never)
}

/** The service-key client: duplicate check plus the Auth admin invite. */
function mockAdmin({
  existing = null,
  inviteError = null,
  invitedId = "invited-1",
}: {
  existing?: { id: string } | null
  inviteError?: { message: string } | null
  invitedId?: string
} = {}) {
  const maybeSingle = jest.fn().mockResolvedValue({ data: existing, error: null })
  const limit = jest.fn(() => ({ maybeSingle }))
  const eq = jest.fn(() => ({ limit }))
  const select = jest.fn(() => ({ eq }))
  const inviteUserByEmail = jest
    .fn()
    .mockResolvedValue({ data: { user: { id: invitedId } }, error: inviteError })

  mockCreateAdminClient.mockReturnValue({
    from: jest.fn(() => ({ select })),
    auth: { admin: { inviteUserByEmail } },
  } as never)

  return inviteUserByEmail
}

describe("AuthService.inviteUser", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000"
  })

  it("rejects an invalid email before touching the database", async () => {
    await expect(
      AuthService.inviteUser({ email: "not-an-email", fullName: "Aung Wai", role: "student" })
    ).rejects.toThrow("Enter a valid email address.")

    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it("rejects an invalid full name", async () => {
    await expect(
      AuthService.inviteUser({ email: "new@example.com", fullName: "<script>", role: "teacher" })
    ).rejects.toThrow("Enter a valid full name.")

    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it("refuses a caller who is not an admin", async () => {
    mockCaller("teacher")

    await expect(
      AuthService.inviteUser({ email: "new@example.com", fullName: "Aung Wai", role: "student" })
    ).rejects.toThrow("Only an admin can invite a user.")

    expect(mockCreateAdminClient).not.toHaveBeenCalled()
  })

  it("refuses an email that already has a profile", async () => {
    mockCaller("admin")
    mockAdmin({ existing: { id: "existing-1" } })

    await expect(
      AuthService.inviteUser({ email: "taken@example.com", fullName: "Aung Wai", role: "student" })
    ).rejects.toThrow("An account with that email already exists.")
  })

  it("invites with the role metadata and the set-password redirect", async () => {
    mockCaller("admin")
    const invite = mockAdmin()

    const result = await AuthService.inviteUser({
      email: "  New@Example.COM ",
      fullName: " Aung Wai Htut ",
      role: "teacher",
    })

    expect(invite).toHaveBeenCalledWith("new@example.com", {
      data: { full_name: "Aung Wai Htut", role: "teacher" },
      redirectTo: "http://localhost:3000/auth/callback?next=/set-password",
    })
    expect(result).toEqual({ id: "invited-1", email: "new@example.com", role: "teacher" })
  })

  it("surfaces an Auth admin error", async () => {
    mockCaller("admin")
    mockAdmin({ inviteError: { message: "Email rate limit exceeded" } })

    await expect(
      AuthService.inviteUser({ email: "new@example.com", fullName: "Aung Wai", role: "student" })
    ).rejects.toThrow("Email rate limit exceeded")
  })
})
