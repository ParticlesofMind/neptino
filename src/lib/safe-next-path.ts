/**
 * The page to open after signing in, taken from the address bar. Returns null
 * for anything that could leave Neptino.
 *
 * Browsers read "/\host" and "/<tab>/host" as "//host", so the value is parsed
 * the way a browser would instead of compared as text.
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next?.startsWith("/")) return null

  try {
    const base = "https://neptino.invalid"
    const url = new URL(next, base)
    const path = url.pathname + url.search + url.hash
    // "/.//host" stays on this host, but its cleaned-up path is "//host".
    return url.origin === base && !path.startsWith("//") ? path : null
  } catch {
    return null
  }
}
