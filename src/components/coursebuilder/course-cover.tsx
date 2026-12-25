import Image from "next/image"

/** Course artwork. Without an image it becomes a title card, so a new course never looks broken. */
export function CourseCover({
  title,
  imageUrl,
  className = "aspect-[4/3]",
  priority = false,
}: {
  title: string
  imageUrl: string | null
  className?: string
  priority?: boolean
}) {
  if (imageUrl) {
    return (
      <div className={`relative w-full overflow-hidden bg-muted ${className}`}>
        <Image src={imageUrl} alt="" fill unoptimized priority={priority} className="object-cover" sizes="(max-width: 1024px) 100vw, 560px" />
      </div>
    )
  }

  return (
    <div aria-hidden className={`flex w-full items-end overflow-hidden bg-[#123a63] p-[8%] text-white ${className}`}>
      <span className="line-clamp-3 text-balance text-[clamp(1.375rem,3.4vw,2.25rem)] font-light leading-[1.15] tracking-[-0.01em]">
        {title || "Your course title"}
      </span>
    </div>
  )
}
