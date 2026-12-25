"use client"

import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { readString } from "@/lib/student-work/card-content"

/** An optional picture on one item of a card, and its description once there is one. */
export function PictureFields({ item, update }: { item: Record<string, unknown>; update: (changes: Record<string, unknown>) => void }) {
  const image = readString(item.image)
  return (
    <>
      <Field label="Picture address" optional>
        <Input type="url" inputMode="url" value={image} placeholder="https://" onChange={(event) => update({ image: event.target.value })} />
      </Field>
      {image && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" className="max-h-40 rounded-lg bg-muted object-contain" />
          <Field label="What the picture shows" hint="Read out to students who can't see it.">
            <Input value={readString(item.alt)} onChange={(event) => update({ alt: event.target.value })} />
          </Field>
        </>
      )}
    </>
  )
}
