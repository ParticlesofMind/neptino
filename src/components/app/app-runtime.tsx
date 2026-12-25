"use client"

import { useEffect } from "react"
import { inApp } from "@/lib/app/host"
import { keepCourse } from "@/lib/app/keep-course"

/** What every page needs inside the iPhone app. Does nothing in a browser. */
export function AppRuntime() {
  useEffect(() => {
    if (!inApp()) return
    window.neptino = { ...window.neptino, keepCourse }
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/app-sw.js").catch(() => undefined)
  }, [])
  return null
}
