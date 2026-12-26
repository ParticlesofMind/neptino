import { describe, expect, it } from "vitest"

import { DEFAULT_POLY_PIZZA_MODEL, resolveModel3DAsset } from "@/lib/poly-pizza-models"

describe("poly pizza model resolver", () => {
  it("returns the curated default asset when no url is provided", () => {
    expect(resolveModel3DAsset({})).toEqual({
      model: DEFAULT_POLY_PIZZA_MODEL,
      url: "/models/4754ce4b-40ec-4089-8be4-98ce7230bfe4.glb",
      format: "glb",
    })
  })

  it("preserves explicit legacy urls", () => {
    expect(resolveModel3DAsset({ url: "https://example.com/custom.glb", format: "gltf" })).toEqual({
      model: undefined,
      url: "https://example.com/custom.glb",
      format: "gltf",
    })
  })

  it("uses our own compressed copy of a model it knows, and leaves others alone", () => {
    expect(resolveModel3DAsset({ url: "https://static.poly.pizza/a4f869e4-48c8-4e95-bd31-ed0388b0cde4.glb" }).url).toBe("/models/a4f869e4-48c8-4e95-bd31-ed0388b0cde4.glb")
    expect(resolveModel3DAsset({ url: "https://static.poly.pizza/11111111-48c8-4e95-bd31-ed0388b0cde4.glb" }).url).toBe("https://static.poly.pizza/11111111-48c8-4e95-bd31-ed0388b0cde4.glb")
  })
})
