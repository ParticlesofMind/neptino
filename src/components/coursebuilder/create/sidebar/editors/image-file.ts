import type { Area } from "react-easy-crop"

/** Reads a picture from the teacher's device into an address the card can keep. */
export function readPicture(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("Not a picture"))
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

/** Fails when the picture's website doesn't let other pages read it. */
export async function cropPicture(url: string, area: Area): Promise<string> {
  const picture = new Image()
  picture.crossOrigin = "anonymous"
  picture.src = url
  await picture.decode()
  const canvas = document.createElement("canvas")
  canvas.width = area.width
  canvas.height = area.height
  const context = canvas.getContext("2d")
  if (!context) throw new Error("No canvas")
  context.drawImage(picture, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height)
  // JPEG has no transparency: only a PNG keeps see-through parts.
  return /^data:image\/png|\.png(\?|$)/i.test(url) ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.92)
}
