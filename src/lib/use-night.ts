"use client"

import { useSyncExternalStore } from "react"

const QUERY = "(prefers-color-scheme: dark)"

function watch(onChange: () => void) {
  const list = window.matchMedia(QUERY)
  list.addEventListener("change", onChange)
  return () => list.removeEventListener("change", onChange)
}

/** Whether the page shows its night colours, for parts that can't read them from CSS. Same rule as globals.css. */
export const useNight = () =>
  useSyncExternalStore(watch, () => window.matchMedia(QUERY).matches && !document.documentElement.classList.contains("light"), () => false)
