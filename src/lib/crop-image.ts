export type PixelArea = { x: number; y: number; width: number; height: number }

/** Cut an area out of an image and return it as a JPEG, scaled down to maxWidth if larger. */
export async function cropImageToFile(src: string, area: PixelArea, fileName: string, maxWidth = 1600): Promise<File> {
  const image = new Image()
  image.src = src
  await image.decode()

  const scale = Math.min(1, maxWidth / area.width)
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(area.width * scale))
  canvas.height = Math.max(1, Math.round(area.height * scale))

  const context = canvas.getContext("2d")
  if (!context) throw new Error("This browser cannot crop images.")
  // JPEG has no transparency, so transparent areas would otherwise turn black.
  context.fillStyle = "#ffffff"
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88))
  if (!blob) throw new Error("The cropped image could not be created.")

  const baseName = fileName.replace(/\.[^.]+$/, "") || "course-image"
  return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" })
}
