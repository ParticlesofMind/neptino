import type { StageName } from "@/lib/student-work/scene"

const ARCHES = [-60, 100, 260, 420, 580]
const CANDLES = [20, 180, 340, 500, 660]
const GUESTS = [[60, 0.9], [96, 1.02], [210, 0.95], [238, 0.86], [392, 1], [430, 0.9], [540, 1.04], [574, 0.92]] as const

/** A hall at night: arches, candles, and guests too far away to matter. */
function Hall({ hasGuests }: { hasGuests: boolean }) {
  return (
    <svg viewBox="0 0 680 420" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
      <defs>
        <radialGradient id="hall-room" cx="50%" cy="78%" r="75%">
          <stop offset="0" stopColor="#6b3f1f" /><stop offset="0.5" stopColor="#33200f" /><stop offset="1" stopColor="#120b07" />
        </radialGradient>
        <radialGradient id="hall-candle"><stop offset="0" stopColor="#ffe2ae" stopOpacity="0.95" /><stop offset="0.25" stopColor="#f0ad5a" stopOpacity="0.4" /><stop offset="1" stopColor="#f0ad5a" stopOpacity="0" /></radialGradient>
        <filter id="hall-far"><feGaussianBlur stdDeviation="2.4" /></filter>
      </defs>
      <rect width="680" height="420" fill="url(#hall-room)" />
      <g filter="url(#hall-far)">
        {ARCHES.map((x) => <path key={x} d={`M${x} 372 V190 C${x} 110 ${x + 136} 110 ${x + 136} 190 V372 Z`} fill="#a4642e" opacity="0.32" />)}
        {hasGuests && GUESTS.map(([x, size], index) => (
          <g key={x} fill="#1a0f08" opacity="0.75" transform={`translate(${x} 372) scale(${size})`}>
            <circle cx="0" cy="-106" r="9" />
            <path d={index % 2 ? "M-10 -96 H10 L13 -50 L9 0 H-9 L-13 -50 Z" : "M-9 -96 H9 L8 -62 L24 0 H-24 L-8 -62 Z"} />
          </g>
        ))}
      </g>
      <rect y="372" width="680" height="48" fill="#150d08" />
      <path d="M0 372 H680" stroke="#a4642e" strokeOpacity="0.35" />
      {CANDLES.map((x, index) => (
        <g key={x} transform={`translate(${x} 172)`}>
          <circle r="62" fill="url(#hall-candle)" className="motion-safe:animate-pulse" style={{ animationDuration: `${2.6 + index * 0.4}s` }} />
          <path d="M0 -9 C5 -2 4 5 0 6 C-4 5 -5 -2 0 -9 Z" fill="#fff3d6" />
          <rect x="-2.5" y="6" width="5" height="22" fill="#e9d3ae" opacity="0.8" />
        </g>
      ))}
    </svg>
  )
}

const HEADS = Array.from({ length: 30 }, (_, index) => ({ x: index * 24 - 8 + ((index * 7) % 5) * 2, y: ((index * 5) % 4) * 4, size: 13 + ((index * 3) % 4) * 1.4 }))

const TREES = [[-10, 1.1], [58, 0.8], [128, 0.62], [206, 0.7], [470, 0.66], [540, 0.78], [610, 0.95], [690, 1.15]] as const

/** A wood by moonlight, open in the middle where the light falls. */
function Forest() {
  return (
    <svg viewBox="0 0 680 420" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
      <defs>
        <radialGradient id="wood-night" cx="50%" cy="42%" r="75%"><stop offset="0" stopColor="#5f7f90" /><stop offset="0.45" stopColor="#263d4a" /><stop offset="1" stopColor="#0c151b" /></radialGradient>
        <radialGradient id="wood-moon"><stop offset="0.3" stopColor="#f4f3e4" /><stop offset="0.34" stopColor="#dfe8e4" stopOpacity="0.45" /><stop offset="1" stopColor="#dfe8e4" stopOpacity="0" /></radialGradient>
        <filter id="wood-far"><feGaussianBlur stdDeviation="1.6" /></filter>
      </defs>
      <rect width="680" height="420" fill="url(#wood-night)" />
      <circle cx="340" cy="150" r="92" fill="url(#wood-moon)" />
      <g filter="url(#wood-far)" fill="#101d22">
        {TREES.map(([x, size]) => (
          <g key={x} transform={`translate(${x} 384) scale(${size})`} opacity={0.55 + size * 0.35}>
            <path d="M-13 0 C-8 -90 -12 -190 -20 -290 L-54 -350 L-14 -312 L-6 -420 H8 L14 -318 L58 -372 L22 -288 C12 -190 12 -90 17 0 Z" />
            <path d="M-96 -330 C-110 -392 -58 -440 -14 -424 C22 -462 92 -436 98 -384 C128 -352 96 -302 54 -314 C24 -284 -26 -290 -40 -312 C-60 -296 -88 -304 -96 -330 Z" />
          </g>
        ))}
      </g>
      <path d="M0 366 C120 354 240 378 340 370 C460 360 560 380 680 364 V420 H0 Z" fill="#0b1417" />
    </svg>
  )
}

/** An open-air playhouse in the afternoon, seen from behind the people in the yard. */
function Playhouse() {
  return (
    <svg viewBox="0 0 680 420" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id="play-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bcd3df" /><stop offset="1" stopColor="#eef0e6" /></linearGradient>
        <linearGradient id="play-boards" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9a873" /><stop offset="1" stopColor="#a9834f" /></linearGradient>
      </defs>
      <rect width="680" height="420" fill="url(#play-sky)" />
      <path d="M40 96 L340 40 L640 96 Z" fill="#9c7a4c" />
      <rect x="60" y="96" width="560" height="260" fill="#e5d3ae" />
      <rect x="60" y="178" width="560" height="10" fill="#7a5733" />
      {[110, 200, 290, 380, 470, 560].map((x) => <rect key={x} x={x} y="112" width="30" height="66" rx="15" fill="#6b4a2c" opacity="0.7" />)}
      {[130, 470].map((x) => <path key={x} d={`M${x} 356 V236 C${x} 210 ${x + 80} 210 ${x + 80} 236 V356 Z`} fill="#6b4a2c" />)}
      <rect x="290" y="206" width="100" height="150" fill="#8a4646" opacity="0.75" />
      <rect y="352" width="680" height="68" fill="url(#play-boards)" />
      {[84, 566].map((x) => (
        <g key={x}><rect x={x} y="96" width="30" height="276" fill="#8d4f3a" /><rect x={x - 7} y="96" width="44" height="12" fill="#c9a24a" /><rect x={x - 7} y="362" width="44" height="12" fill="#c9a24a" /></g>
      ))}
    </svg>
  )
}

/** The heads in front of the stage, drawn over the actors' feet. */
export function Crowd() {
  return (
    <svg viewBox="0 0 680 46" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-11 w-full sm:h-14">
      {HEADS.map(({ x, y, size }, index) => (
        <g key={index} fill={index % 3 ? "#2e2620" : "#3c3129"}>
          <circle cx={x} cy={16 + y} r={size * 0.62} />
          <ellipse cx={x} cy={44 + y} rx={size} ry={20} />
        </g>
      ))}
    </svg>
  )
}

export function Backdrop({ stage, hasGuests }: { stage: StageName; hasGuests: boolean }) {
  if (stage === "forest") return <Forest />
  return stage === "candle" ? <Hall hasGuests={hasGuests} /> : <Playhouse />
}
