/** One of several who look different, so that a crowd is not one person many times. */
const three = (name: string) => [1, 2, 3].map((one) => `/figures/${name}-${one}.webp`)

/** Things a picture can show as themselves. They are flat drawings of Neptino's own 3D shapes. */
export const FIGURES = {
  /** width is how wide it is beside a rabbit, about as in life but closer together, so that all can be seen. */
  fox: { name: "Fox", sources: ["/figures/fox.webp"], width: 1.9 },
  rabbit: { name: "Rabbit", sources: ["/figures/rabbit.webp"], width: 1 },
  person: { name: "Person", sources: three("person"), width: 0.46 },
  ill: { name: "Person who is ill", sources: three("ill"), width: 0.62 },
  recovered: { name: "Person who was ill", sources: three("recovered"), width: 0.46 },
} as const
export type FigureName = keyof typeof FIGURES

export const isFigure = (name: string): name is FigureName => Object.hasOwn(FIGURES, name)

const images = new Map<string, HTMLImageElement>()

function imageAt(source: string): HTMLImageElement {
  let image = images.get(source)
  if (!image) {
    image = new Image()
    image.src = source
    images.set(source, image)
  }
  return image
}

const isReady = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0

/** The drawing, or null while it is still on its way. The same index always gets the same one of several. */
export function readyFigure(name: FigureName, index: number): HTMLImageElement | null {
  const { sources } = FIGURES[name]
  const image = imageAt(sources[index % sources.length])
  return isReady(image) ? image : null
}

/** Calls back once for each drawing that arrives. Returns how to stop waiting. */
export function whenFiguresArrive(names: readonly FigureName[], onArrive: () => void): () => void {
  const awaited = names.flatMap((name) => FIGURES[name].sources.map(imageAt)).filter((image) => !isReady(image))
  awaited.forEach((image) => image.addEventListener("load", onArrive))
  return () => awaited.forEach((image) => image.removeEventListener("load", onArrive))
}
