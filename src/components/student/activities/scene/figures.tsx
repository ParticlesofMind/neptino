import type { Look } from "@/lib/student-work/scene"

/** People drawn as paper silhouettes facing right. A raised palm reaches the edge nearest the other person. */
const MAN = [
  "M76 90 C50 110 36 170 28 266 C44 258 58 252 70 238 L72 150 Z",
  "M70 232 L61 300 L57 368 L46 384 L80 384 L79 368 L85 300 L95 232 Z",
  "M101 232 L112 300 L116 370 L116 384 L150 384 L142 375 L130 369 L131 300 L125 232 Z",
  "M66 186 C50 200 53 232 70 239 L94 237 L98 224 L102 237 L125 237 C140 229 138 200 126 186 Z",
  "M74 88 C65 96 62 110 62 128 C62 150 67 172 69 190 L123 190 C127 170 128 130 122 104 C120 95 114 88 110 88 Z",
  "M78 62 C70 50 70 28 84 20 C98 12 114 18 118 32 C119 38 118 41 120 45 L125 54 L120 57 L121 63 L118 66 C119 72 116 76 110 75 L104 74 L104 88 L80 88 C82 78 82 70 78 62 Z",
  "M72 86 C80 78 108 78 116 86 C112 94 78 94 72 86 Z",
]

const WOMAN = [
  "M74 58 C58 84 58 118 68 142 L84 110 L86 70 Z",
  "M83 154 C60 176 38 240 20 384 L174 384 C162 262 140 186 113 154 Z",
  "M82 88 C73 96 71 110 75 126 L83 160 L113 160 L118 126 C120 108 116 94 105 88 Z",
  "M80 64 C74 50 76 32 88 25 C100 19 113 24 116 36 C117 41 116 44 118 48 L122 56 L118 59 L118 65 L115 67 C116 73 112 76 107 75 L102 74 L102 90 L84 90 C86 78 84 72 80 64 Z",
  "M100 23 C82 16 64 28 64 48 C64 62 74 70 83 66 C88 54 92 40 108 32 Z",
  "M84 98 C88 86 110 86 114 100 C118 114 108 124 98 122 C88 120 80 110 84 98 Z",
]

const CAP = [
  "M71 36 C74 14 106 6 121 25 L126 33 C108 28 90 29 71 36 Z",
  "M86 18 C72 2 50 2 38 14 C54 11 68 16 78 28 Z",
]
const CROWN = ["M75 35 L71 6 L83 19 L94 1 L105 17 L119 5 L120 31 C105 24 89 26 75 35 Z"]

const ARMS = {
  man: {
    raised: "M100 98 C120 108 138 122 157 128 L175 111 C179 96 180 84 182 68 C184 62 188 62 189 68 C191 88 190 104 185 118 L164 147 C142 148 118 138 100 126 Z",
    down: "M96 98 C116 102 125 128 127 158 L133 204 L137 230 C136 238 128 239 125 232 L115 206 L106 166 Z",
  },
  woman: {
    raised: "M102 104 C120 113 136 123 153 128 L173 111 C178 97 180 86 182 70 C184 64 187 64 188 70 C190 90 189 106 184 118 L162 145 C142 145 118 136 100 122 Z",
    down: "M98 102 C112 106 121 128 124 154 L138 194 L143 212 C142 219 135 220 131 214 L110 166 Z",
  },
}

function shapesFor(look: Look, arms: "raised" | "down"): string[] {
  const body = look === "woman" || look === "queen" ? "woman" : "man"
  const head = look === "gallant" ? CAP : look === "king" || look === "queen" ? CROWN : []
  return [...(body === "woman" ? WOMAN : MAN), ...head, ARMS[body][arms]]
}

/** `light` falls from the front, so each shape shows a lit edge on the side that faces the other person. */
export function Figure({ who, look, arms, light, fill, isLit }: { who: "left" | "right"; look: Look; arms: "raised" | "down"; light: string; fill: string; isLit: boolean }) {
  const paths = shapesFor(look, arms)
  return (
    <svg viewBox="0 0 200 400" aria-hidden className="h-full w-full overflow-visible" style={{ transform: who === "right" ? "scaleX(-1)" : undefined }}>
      <ellipse cx={100} cy={386} rx={88} ry={7} fill="#000" opacity={0.35} />
      <g fill={light} className="transition-opacity duration-1000" style={{ opacity: isLit ? 1 : 0.4 }} transform="translate(2.4 -1.2)">
        {paths.map((path) => <path key={path} d={path} />)}
      </g>
      <g fill={fill}>{paths.map((path) => <path key={path} d={path} />)}</g>
    </svg>
  )
}
