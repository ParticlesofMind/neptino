const MESSAGES: Record<string, string> = {
  email_address_invalid: "This email address can’t receive mail. Use a real address that you can open.",
  email_address_not_authorized: "Neptino can’t send email to this address yet. Please try again later.",
  over_email_send_rate_limit: "Neptino has sent as many emails as it can for now. Please try again in an hour.",
  over_request_rate_limit: "Too many attempts. Please wait a few minutes and try again.",
  invalid_credentials: "The email address or password is not correct.",
  email_not_confirmed: "Confirm your email address first: open the link we sent you.",
  user_already_exists: "There is already an account with this email address. Sign in instead.",
  email_exists: "There is already an account with this email address. Sign in instead.",
  signup_disabled: "New accounts can’t be created right now.",
  captcha_failed: "The check that you are a person did not work. Please try again.",
}

/** A Supabase sign-in or sign-up error in words that say what to do next. */
export function describeAuthError(error: { code?: string; message: string }): string {
  return MESSAGES[error.code ?? ""] ?? error.message
}
