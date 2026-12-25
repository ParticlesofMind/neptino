/** Saves a course in the iPhone app, so its lessons open without a connection. See public/app-sw.js. */

const PAGES = "neptino-pages-1"
const STATIC = "neptino-static-1"
const PICTURES = "neptino-pictures-1"
const AT_ONCE = 6

async function each<T>(items: T[], action: (item: T) => Promise<void>) {
  const waiting = [...items]
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let item = waiting.shift(); item !== undefined; item = waiting.shift()) await action(item)
  }))
}

/** Fetches what isn't saved yet. Opaque answers, from other sites, can be shown but not checked. */
async function save(cacheName: string, urls: string[], again = false) {
  const cache = await caches.open(cacheName)
  let missed = 0
  await each(urls, async (url) => {
    try {
      if (!again && (await cache.match(url))) return
      const foreign = new URL(url, location.origin).origin !== location.origin
      const response = await fetch(url, foreign ? { mode: "no-cors" } : undefined)
      if (response.type !== "opaque" && (!response.ok || response.redirected)) throw new Error(`${response.status}`)
      await cache.put(url, response)
    } catch {
      missed += 1
    }
  })
  return missed
}

/** Runs on one of the course's own lesson pages, whose scripts are then the ones every lesson needs. */
export async function keepCourse({ courseId, lessons, pictures }: { courseId: string; lessons: number[]; pictures: string[] }): Promise<{ missedPages: number; missedPictures: number }> {
  await navigator.serviceWorker.ready
  const [{ loadStudentCourse, listWork, currentUserId }, { loadEveryCard }] = await Promise.all([
    import("@/lib/student-work/api"),
    import("@/components/student/load-every-card"),
  ])
  const base = `${location.origin}/student/courses/${courseId}`
  const missedPages = await save(PAGES, [base, ...lessons.map((order) => `${base}/lessons/${order}`)], true)
  await loadEveryCard()
  // Reading them once is enough: the service worker keeps the answers.
  await Promise.all([loadStudentCourse(courseId), currentUserId().then((id) => listWork(courseId, id))])
  const loaded = performance.getEntriesByType("resource").map((entry) => entry.name).filter((name) => name.startsWith(`${location.origin}/_next/static/`))
  const missedScripts = await save(STATIC, [...new Set(loaded)])
  const missedPictures = await save(PICTURES, pictures)
  return { missedPages: missedPages + missedScripts, missedPictures }
}
