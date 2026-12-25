/**
 * Facts the terms and privacy pages need. A null value shows as "to be added
 * before launch". Set LEGAL_REVIEWED to true only once a lawyer has approved
 * both pages, and change TERMS_VERSION whenever their meaning changes.
 */
export const TERMS_VERSION = "2026-12-25-draft"
export const LEGAL_REVIEWED: boolean = false

export const MINIMUM_AGE = 16

type LegalFact = string | null

export const LEGAL_FACTS: Record<
  "operatorName" | "operatorAddress" | "contactEmail" | "governingLaw" | "aiHosts" | "hosting" | "emailProvider" | "inactiveAccountPeriod",
  LegalFact
> = {
  operatorName: null,
  operatorAddress: null,
  contactEmail: null,
  governingLaw: null,
  aiHosts: null,
  hosting: null,
  emailProvider: null,
  inactiveAccountPeriod: null,
}

/** Whether someone born on `birthDate` (YYYY-MM-DD) has reached the minimum age. Null if it is not a real past date. */
export function meetsMinimumAge(birthDate: string, today: Date = new Date()): boolean | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate)
  if (!match) return null
  const [year, month, day] = match.slice(1).map(Number)
  const born = new Date(year, month - 1, day)
  if (born.getMonth() !== month - 1 || born.getDate() !== day || year < 1900 || born > today) return null

  return new Date(year + MINIMUM_AGE, month - 1, day) <= today
}
