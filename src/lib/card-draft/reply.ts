/** Reads the JSON an AI replies with. Anything missing or of the wrong kind becomes empty. */

export type Raw = Record<string, unknown>

export const asRecord = (value: unknown): Raw => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Raw) : {})
export const asRecords = (value: unknown): Raw[] => (Array.isArray(value) ? value.map(asRecord) : [])
export const asText = (value: unknown) => (typeof value === "string" ? value.trim() : "")
export const asNumber = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback

/** The JSON object in a reply, with or without a code fence or a sentence around it. */
export function readJson(reply: string): Raw | null {
  const start = reply.indexOf("{")
  const end = reply.lastIndexOf("}")
  if (start === -1 || end <= start) return null
  try {
    return asRecord(JSON.parse(reply.slice(start, end + 1)))
  } catch {
    return null
  }
}
