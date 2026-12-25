import { Check, X } from "lucide-react"

/** Right or wrong, as an icon with a name, so it never depends on colour alone. */
export function Mark({ correct }: { correct: boolean }) {
  const Icon = correct ? Check : X
  return (
    <span
      role="img"
      aria-label={correct ? "Correct" : "Not correct"}
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${correct ? "bg-[#dcefe3] text-[#2e6b4a]" : "bg-[#f6e0e0] text-[#8a3030]"}`}
    >
      <Icon aria-hidden className="h-4 w-4" />
    </span>
  )
}
