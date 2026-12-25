"use client"

import { Suspense, lazy, useRef, useState, type DragEvent } from "react"
import { ImagePlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"

const CoverCropDialog = lazy(() => import("./cover-crop-dialog"))

const MAX_BYTES = 5 * 1024 * 1024
const ACCEPTED = ["image/png", "image/jpeg", "image/webp"]

export function CoverImageField({
  imageUrl,
  onChange,
  onRemove,
}: {
  imageUrl: string | null
  onChange: (file: File) => void
  onRemove: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ src: string; name: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const pick = (file: File | undefined) => {
    if (!file) return
    if (!ACCEPTED.includes(file.type)) {
      setError("Use a PNG, JPG or WEBP image.")
      return
    }
    if (file.size > MAX_BYTES) {
      setError("This image is larger than 5 MB. Choose a smaller one.")
      return
    }
    setError(null)
    setPending({ src: URL.createObjectURL(file), name: file.name })
  }

  const close = () => {
    if (pending) URL.revokeObjectURL(pending.src)
    setPending(null)
    if (inputRef.current) inputRef.current.value = ""
  }

  const drop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    pick(event.dataTransfer.files[0])
  }

  return (
    <Field label="Cover image" optional error={error} hint="PNG, JPG or WEBP, up to 5 MB">
      <div
        onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
        className={`relative flex items-center gap-3 rounded-lg border border-dashed p-3 transition-colors ${
          dragging ? "border-primary bg-accent" : "border-input"
        }`}
      >
        {imageUrl ? (
          // A local preview or a storage URL; next/image adds nothing at this size.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className="h-14 w-[4.625rem] shrink-0 rounded-md object-cover" />
        ) : (
          <span className="flex h-14 w-[4.625rem] shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <ImagePlus aria-hidden className="h-5 w-5" />
          </span>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
            {imageUrl ? "Replace" : "Choose image"}
          </Button>
          {imageUrl && <Button variant="ghost" size="sm" onClick={onRemove}>Remove</Button>}
        </div>
        <input
          ref={inputRef}
          type="file"
          aria-label="Cover image file"
          accept={ACCEPTED.join(",")}
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => pick(event.target.files?.[0])}
        />
      </div>
      {pending && (
        <Suspense fallback={null}>
          <CoverCropDialog
            src={pending.src}
            fileName={pending.name}
            onCancel={close}
            onCropped={(file) => { onChange(file); close() }}
          />
        </Suspense>
      )}
    </Field>
  )
}
