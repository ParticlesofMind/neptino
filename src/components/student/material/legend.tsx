import { readString } from "@/lib/student-work/card-content"
import { records, type ViewerProps } from "./parts"

/** What each colour stands for. */
export function Legend({ content }: ViewerProps) {
  const isGrid = content.layout === "grid" || content.layout === "chips"
  return (
    <div className="@container">
      <dl className={isGrid ? "grid gap-x-8 @lg:grid-cols-2" : ""}>
        {records(content.items).map((item, index) => (
          <div key={index} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-4 border-b border-border py-3">
            <dt className="col-span-2 grid grid-cols-subgrid items-center font-semibold leading-snug">
              <span aria-hidden className="h-5 w-5 rounded-full border border-foreground/20" style={{ backgroundColor: readString(item.color, "#94a3b8") }} />
              {readString(item.label)}
            </dt>
            {readString(item.description) && <dd className="col-start-2 leading-relaxed text-muted-foreground">{readString(item.description)}</dd>}
          </div>
        ))}
      </dl>
    </div>
  )
}
