import { describe, expect, it } from "vitest"
import { describeAuthError } from "@/lib/auth-errors"

describe("describeAuthError", () => {
  it("explains known errors and keeps the text of others", () => {
    expect(describeAuthError({ code: "over_email_send_rate_limit", message: "email rate limit exceeded" })).toContain("try again in an hour")
    expect(describeAuthError({ code: "weak_password", message: "Password is too weak" })).toBe("Password is too weak")
    expect(describeAuthError({ message: "Failed to fetch" })).toBe("Failed to fetch")
  })
})
