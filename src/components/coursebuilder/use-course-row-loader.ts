import { useEffect, useLayoutEffect, useRef } from "react"
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"

type LoadState<T> = {
  data: T | null
  error: unknown
}

type UseCourseRowLoaderOptions<T> = {
  courseId: string | null
  select: string
  enabled?: boolean
  onLoaded?: (row: T) => void
}

export function makeCourseRowQueryKey(courseId: string, select: string) {
  return ["coursebuilder", "course-row", courseId, select] as const
}

async function fetchCourseRow<T>(courseId: string, select: string): Promise<LoadState<T>> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("courses")
    .select(select)
    .eq("id", courseId)
    .single()

  return {
    data: (data as T | null) ?? null,
    error,
  }
}

export function prefetchCourseRow<T>(queryClient: QueryClient, courseId: string, select: string) {
  return queryClient.prefetchQuery({
    queryKey: makeCourseRowQueryKey(courseId, select),
    queryFn: () => fetchCourseRow<T>(courseId, select),
  })
}

/** Merge a saved patch into every cached projection of the course row. */
export function patchCachedCourseRows(
  queryClient: QueryClient,
  courseId: string,
  patch: Record<string, unknown>,
) {
  queryClient.setQueriesData<LoadState<Record<string, unknown>>>(
    { queryKey: ["coursebuilder", "course-row", courseId] },
    (cached) => {
      if (!cached?.data) return cached
      const known = Object.entries(patch).filter(([key]) => key in (cached.data as Record<string, unknown>))
      if (known.length === 0) return cached
      return { ...cached, data: { ...cached.data, ...Object.fromEntries(known) } }
    },
  )
}

/**
 * Loads part of a course row and hands it to the section once.
 *
 * `onLoaded` runs a single time per course and select. After that the form owns
 * its state: replaying it on refetches would overwrite what the user is typing.
 */
export function useCourseRowLoader<T>({
  courseId,
  select,
  enabled = true,
  onLoaded,
}: UseCourseRowLoaderOptions<T>) {
  const queryClient = useQueryClient()
  const onLoadedRef = useRef(onLoaded)
  const hydratedKeyRef = useRef<string | null>(null)

  useEffect(() => {
    onLoadedRef.current = onLoaded
  }, [onLoaded])

  const query = useQuery({
    queryKey: courseId ? makeCourseRowQueryKey(courseId, select) : ["coursebuilder", "course-row", "disabled", select],
    queryFn: () => fetchCourseRow<T>(courseId as string, select),
    enabled: Boolean(enabled && courseId),
    refetchOnWindowFocus: false,
  })

  useLayoutEffect(() => {
    if (!courseId || !query.data || query.isPlaceholderData) return
    // Read the cache rather than query.data: the section being left may have
    // saved after this one rendered.
    const latest = queryClient.getQueryData<LoadState<T>>(makeCourseRowQueryKey(courseId, select)) ?? query.data
    if (latest.error || !latest.data || !onLoadedRef.current) return

    const key = `${courseId}:${select}`
    if (hydratedKeyRef.current === key) return
    hydratedKeyRef.current = key
    onLoadedRef.current(latest.data)
  }, [courseId, query.data, query.isPlaceholderData, queryClient, select])

  return {
    loading: Boolean(enabled && courseId && query.isPending && !query.data),
    refreshing: Boolean(enabled && courseId && query.isFetching && Boolean(query.data)),
    hasData: Boolean(enabled && courseId && query.data && !query.isPlaceholderData && !query.data.error && query.data.data),
  }
}
