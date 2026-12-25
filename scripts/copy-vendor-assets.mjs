/**
 * Copies browser files from installed packages into public/vendor, so the live site
 * never depends on another company's CDN. Runs before `dev` and `build`.
 * TimelineJS is not here: its files are committed in public/vendor/timeline.
 */
import { cpSync, mkdirSync, rmSync } from "node:fs"
import path from "node:path"

const root = process.cwd()
const vendorDir = path.join(root, "public", "vendor")

const assets = [
  ["pdfjs-dist/build/pdf.worker.min.mjs", "pdfjs/pdf.worker.min.mjs"],
  ["@excalidraw/excalidraw/dist/prod/fonts", "excalidraw/fonts"],
]

for (const [from, to] of assets) {
  const target = path.join(vendorDir, to)
  rmSync(target, { recursive: true, force: true })
  mkdirSync(path.dirname(target), { recursive: true })
  cpSync(path.join(root, "node_modules", from), target, {
    recursive: true,
    filter: (source) => !source.endsWith(".map"),
  })
}
