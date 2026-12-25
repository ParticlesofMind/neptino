/*
 * Keeps lessons working without a connection in the iPhone app. Only the app registers it, so
 * browsers are not affected. Always asks the network first for anything that can change, and
 * falls back to what was last seen. The app clears everything here when someone signs out.
 */
const STATIC = "neptino-static-1"
const PAGES = "neptino-pages-1"
const DATA = "neptino-data-1"
const PICTURES = "neptino-pictures-1"
/** Pictures and map tiles seen in passing. The ones of a kept course are in PICTURES and stay. */
const PASSING = "neptino-passing-1"
const LIMITS = { [STATIC]: 700, [PAGES]: 400, [DATA]: 60, [PASSING]: 250 }
/** On a weak connection a saved copy is better than a long wait. */
const PATIENCE_MS = 5000

self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()))

async function put(name, key, response) {
  try {
    const cache = await caches.open(name)
    await cache.put(key, response)
    const limit = LIMITS[name]
    if (!limit) return
    const keys = await cache.keys()
    await Promise.all(keys.slice(0, Math.max(0, keys.length - limit)).map((old) => cache.delete(old)))
  } catch {
    // Storage can be full. The page still has its answer from the network.
  }
}

async function networkFirst(event, name, key, request) {
  const saved = await (await caches.open(name)).match(key)
  const fresh = fetch(request).then((response) => {
    if (response.ok) event.waitUntil(put(name, key, response.clone()))
    return response
  })
  if (!saved) return fresh
  event.waitUntil(fresh.catch(() => undefined))
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS))
  const answer = await Promise.race([fresh, late]).catch(() => undefined)
  // A server in trouble counts as no connection. A refusal is an answer.
  return answer && answer.status < 500 ? answer : saved
}

async function savedFirst(event, request, names) {
  for (const name of names) {
    const saved = await (await caches.open(name)).match(request.url)
    if (saved) return saved
  }
  const response = await fetch(request)
  if (response.ok || response.type === "opaque") event.waitUntil(put(names.at(-1), request.url, response.clone()))
  return response
}

async function courseData(event) {
  const body = await event.request.clone().text()
  const url = new URL(event.request.url)
  return networkFirst(event, DATA, `${url.origin}${url.pathname}?body=${encodeURIComponent(body)}`, event.request)
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method === "POST") {
    if (url.pathname === "/rest/v1/rpc/get_student_course") event.respondWith(courseData(event))
    return
  }
  if (request.method !== "GET") return
  if (url.pathname === "/rest/v1/student_work") {
    event.respondWith(networkFirst(event, DATA, request.url, request))
  } else if (request.mode === "navigate") {
    if (url.origin === self.location.origin && url.pathname.startsWith("/student/courses/")) {
      event.respondWith(networkFirst(event, PAGES, url.origin + url.pathname, request))
    }
  } else if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/")) {
    event.respondWith(savedFirst(event, request, [STATIC]))
  } else if (request.destination === "image") {
    event.respondWith(savedFirst(event, request, [PICTURES, PASSING]))
  }
})
