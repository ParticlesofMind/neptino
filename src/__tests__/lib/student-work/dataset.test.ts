import { describe, expect, it } from "vitest"
import { parseDataset, readDataset, sortRows, writeDataset } from "@/lib/student-work/dataset"
import { readShapes, shapeBounds } from "@/lib/student-work/geo-shapes"

describe("a dataset", () => {
  it("reads a spreadsheet, a CSV file with quotes, and a JSON list", () => {
    expect(parseDataset("Play\tYear\nHamlet\t1600")).toEqual({ fields: ["Play", "Year"], rows: [["Hamlet", "1600"]] })
    expect(parseDataset('\uFEFFPlay,Line\r\nHamlet,"To be, or ""not""\nto be"\r\n')?.rows).toEqual([["Hamlet", 'To be, or "not"\nto be']])
    expect(parseDataset('[{"play":"Hamlet","year":1600},{"play":"Lear"}]')).toEqual({ fields: ["play", "year"], rows: [["Hamlet", "1600"], ["Lear", ""]] })
  })

  it("comes back from the card as it went in, also when columns share a name", () => {
    const table = parseDataset("A,A,\n1,2,3")!
    expect(table.fields).toEqual(["A", "A 2", "Column 3"])
    expect(readDataset(writeDataset(table))).toEqual(table)
  })

  it("refuses what has no rows, and shows nothing for a card with only counts", () => {
    expect([parseDataset(""), parseDataset("just words"), parseDataset("{broken")]).toEqual([null, null, null])
    expect(readDataset({ rows: 150, columns: 8 }).rows).toEqual([])
  })

  it("sorts numbers by size and keeps gaps last", () => {
    const rows = [["1,200"], [""], ["90"]]
    expect(sortRows(rows, 0, false)).toEqual([["90"], ["1,200"], [""]])
    expect(sortRows(rows, 0, true)).toEqual([["1,200"], ["90"], [""]])
  })
})

describe("shapes for a map", () => {
  it("reads a bare shape and finds its edges", () => {
    const shapes = readShapes('{"type":"Polygon","coordinates":[[[10,50],[12,50],[12,53],[10,50]]]}')
    expect(shapes && shapeBounds(shapes)).toEqual([10, 50, 12, 53])
  })

  it("refuses other files, empty collections and coordinates off the globe", () => {
    expect([readShapes("x"), readShapes({ a: 1 }), readShapes({ type: "FeatureCollection", features: [] }), readShapes({ type: "Point", coordinates: [500000, 5700000] })])
      .toEqual([null, null, null, null])
  })
})
