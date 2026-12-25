"use client"

import { useEffect } from "react"

export const THEME_TOKENS_KEY = "neptino-theme-tokens"

export const DEFAULT_TOKENS: Record<string, string> = {
  "--primary":              "#2467d4",
  "--primary-foreground":   "#ffffff",
  "--secondary":            "#00ccb3",
  "--secondary-foreground": "#ffffff",
  "--background":           "#ffffff",
  "--foreground":           "#171717",
  "--muted":                "#f0f1f3",
  "--muted-foreground":     "#62666d",
  "--accent":               "#eef4fe",
  "--accent-foreground":    "#1c4f9f",
  "--destructive":          "#c93434",
  "--destructive-foreground": "#ffffff",
  "--border":               "#e2e4e8",
  "--radius":               "0.5rem",
}

export function applyTokens(tokens: Record<string, string>) {
  for (const [key, value] of Object.entries(tokens)) {
    document.documentElement.style.setProperty(key, value)
  }
}

export function loadStoredTokens(): Record<string, string> | null {
  try {
    const raw = localStorage.getItem(THEME_TOKENS_KEY)
    if (!raw) return null
    return JSON.parse(raw) as Record<string, string>
  } catch {
    return null
  }
}

export function saveTokens(tokens: Record<string, string>) {
  try {
    localStorage.setItem(THEME_TOKENS_KEY, JSON.stringify(tokens))
  } catch {
    // ignore
  }
}

/**
 * Invisible provider that hydrates CSS custom property overrides from
 * localStorage on the first client render, so saved theme tokens persist
 * across page loads without a flash.
 */
export function ThemeTokensProvider() {
  useEffect(() => {
    const stored = loadStoredTokens()
    if (stored) applyTokens(stored)
  }, [])

  return null
}
