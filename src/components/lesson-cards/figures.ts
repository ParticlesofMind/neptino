/** Things a picture can show as themselves. They are flat drawings of Neptino's own 3D shapes. */
export const FIGURES = {
  /** width is how wide it is beside the others, about as in life. */
  fox: { name: "Fox", source: "/figures/fox.webp", width: 1.9 },
  rabbit: { name: "Rabbit", source: "/figures/rabbit.webp", width: 1 },
} as const
export type FigureName = keyof typeof FIGURES

export const isFigure = (name: string): name is FigureName => Object.hasOwn(FIGURES, name)

const images = new Map<FigureName, HTMLImageElement>()

function imageOf(name: FigureName): HTMLImageElement {
  let image = images.get(name)
  if (!image) {
    image = new Image()
    image.src = FIGURES[name].source
    images.set(name, image)
  }
  return image
}

/** The drawing, or null while it is still on its way. */
export function readyFigure(name: FigureName): HTMLImageElement | null {
  const image = imageOf(name)
  return image.complete && image.naturalWidth > 0 ? image : null
}

/** Calls back once for each drawing that arrives. Returns how to stop waiting. */
export function whenFiguresArrive(names: readonly FigureName[], onArrive: () => void): () => void {
  const awaited = names.filter((name) => !readyFigure(name)).map(imageOf)
  awaited.forEach((image) => image.addEventListener("load", onArrive))
  return () => awaited.forEach((image) => image.removeEventListener("load", onArrive))
}
