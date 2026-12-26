/** What a new simulation starts as: a pendulum that swings, to change or replace. */
export const SAMPLE_SIMULATION = {
  prompt: "Change the pendulum, then let it go. What makes it swing slower?",
  variables: [
    { id: "length", label: "Length", unit: "m", min: 0.2, max: 3, step: 0.1, value: 1.5 },
    { id: "gravity", label: "Gravity", unit: "m/s²", min: 1.6, max: 24.8, step: 0.1, value: 9.8 },
    { id: "pull", label: "Pulled aside", unit: "°", min: 5, max: 80, step: 5, value: 30 },
  ],
  time: { unit: "s", speed: 1, end: 20, stop: "" },
  changes: [
    { id: "angle", label: "Angle", unit: "°", decimals: 0, start: "pull", rate: "speed" },
    { id: "speed", label: "Speed of the swing", unit: "° per second", decimals: 0, start: "0", rate: "-gravity / length * sin(angle * pi / 180) * 180 / pi" },
  ],
  results: [{ id: "swing", label: "Time for one small swing", unit: "s", decimals: 2, formula: "2 * pi * sqrt(length / gravity)" }],
  picture: {
    left: -3.4,
    right: 3.4,
    bottom: -3.3,
    top: 0.3,
    shapes: [
      { kind: "line", look: "soft", x: "-0.6", y: "0", x2: "0.6", y2: "0" },
      { kind: "line", look: "ink", x: "0", y: "0", x2: "length * sin(angle * pi / 180)", y2: "-length * cos(angle * pi / 180)" },
      { kind: "dot", look: "ink", x: "length * sin(angle * pi / 180)", y: "-length * cos(angle * pi / 180)", size: "0.16" },
    ],
  },
  graph: { x: "time", y: "angle", also: "" },
  challenges: [{ text: "Make one small swing take 2 seconds.", formula: "abs(swing - 2) < 0.05" }],
}

const THROW = {
  prompt: "Throw the ball. Which angle takes it furthest?",
  variables: [
    { id: "strength", label: "Speed of the throw", unit: "m/s", min: 5, max: 25, step: 1, value: 15 },
    { id: "aim", label: "Angle", unit: "°", min: 10, max: 80, step: 5, value: 70 },
  ],
  time: { unit: "s", speed: 1, end: 6, stop: "height < 0" },
  changes: [
    { id: "distance", label: "Distance", unit: "m", decimals: 1, start: "0", rate: "strength * cos(aim * pi / 180)" },
    { id: "height", label: "Height", unit: "m", decimals: 1, start: "0", rate: "climb" },
    { id: "climb", label: "Speed upwards", unit: "m/s", decimals: 1, start: "strength * sin(aim * pi / 180)", rate: "-9.8" },
  ],
  results: [
    { id: "far", label: "Distance", unit: "m", decimals: 1, formula: "distance" },
    { id: "high", label: "Height", unit: "m", decimals: 1, formula: "max(0, height)" },
  ],
  picture: {
    left: -2,
    right: 68,
    bottom: -2,
    top: 33,
    shapes: [
      { kind: "line", look: "soft", x: "-2", y: "0", x2: "68", y2: "0" },
      { kind: "line", look: "soft", x: "50", y: "0", x2: "50", y2: "3" },
      { kind: "label", look: "soft", text: "50 m", x: "50", y: "5" },
      { kind: "dot", look: "ink", trail: true, x: "distance", y: "max(0, height)", size: "0.8" },
    ],
  },
  graph: { x: "time", y: "high", also: "" },
  challenges: [
    { text: "Throw the ball further than 50 metres.", formula: "distance >= 50" },
    { text: "Throw it higher than 20 metres.", formula: "height >= 20" },
  ],
}

const OUTBREAK = {
  prompt: "One person in a town of 1,000 falls ill. How many must be vaccinated to stop it?",
  variables: [
    { id: "spread", label: "People one ill person infects in a day", unit: "", min: 0.1, max: 1, step: 0.05, value: 0.4 },
    { id: "ill_for", label: "Days someone is ill", unit: "days", min: 3, max: 14, step: 1, value: 7 },
    { id: "vaccinated", label: "Vaccinated", unit: "%", min: 0, max: 95, step: 5, value: 0 },
  ],
  time: { unit: "days", speed: 10, end: 120, stop: "ill < 0.5" },
  changes: [
    { id: "well", label: "Can still catch it", unit: "people", decimals: 0, start: "1000 * (1 - vaccinated / 100) - 1", rate: "-spread * ill * well / 1000" },
    { id: "ill", label: "Ill now", unit: "people", decimals: 0, start: "1", rate: "spread * ill * well / 1000 - ill / ill_for" },
    { id: "over", label: "Were ill", unit: "people", decimals: 0, start: "0", rate: "ill / ill_for" },
  ],
  results: [
    { id: "now", label: "Ill now", unit: "", decimals: 0, formula: "ill" },
    { id: "all", label: "Ill so far", unit: "", decimals: 0, formula: "ill + over" },
  ],
  picture: {
    left: 0,
    right: 10,
    bottom: 0,
    top: 5,
    shapes: [
      { kind: "crowd", figure: "person", count: "1000 - over - ill", skip: "over + ill", x: "5", y: "2.5", width: "9.3", height: "4.3" },
      { kind: "crowd", figure: "recovered", count: "over", skip: "0", x: "5", y: "2.5", width: "9.3", height: "4.3" },
      { kind: "crowd", figure: "ill", count: "ill", skip: "over", x: "5", y: "2.5", width: "9.3", height: "4.3" },
    ],
  },
  graph: { x: "time", y: "now", also: "all" },
  challenges: [
    { text: "Stop the outbreak before 20 people have been ill.", formula: "(time > 5) * (ill < 0.5) * (all < 20)" },
  ],
}

const FOXES = {
  prompt: "Rabbits feed foxes. What happens to the rabbits when there are many foxes, and then to the foxes?",
  variables: [
    { id: "births", label: "Growth of the rabbits", unit: "% a month", min: 5, max: 60, step: 5, value: 30 },
    { id: "hunger", label: "Foxes that starve without food", unit: "% a month", min: 10, max: 60, step: 5, value: 30 },
  ],
  time: { unit: "months", speed: 6, end: 120, stop: "" },
  changes: [
    { id: "rabbits", label: "Rabbits", unit: "", decimals: 0, start: "300", rate: "rabbits * births / 100 - rabbits * foxes * 0.006" },
    { id: "foxes", label: "Foxes", unit: "", decimals: 0, start: "30", rate: "rabbits * foxes * 0.001 - foxes * hunger / 100" },
  ],
  results: [
    { id: "rabbits_now", label: "Rabbits", unit: "", decimals: 0, formula: "rabbits" },
    { id: "foxes_now", label: "Foxes", unit: "", decimals: 0, formula: "foxes" },
  ],
  picture: {
    left: 0,
    right: 10,
    bottom: 0,
    top: 5,
    shapes: [
      { kind: "crowd", figure: "rabbit", count: "rabbits", skip: "0", x: "5", y: "2.5", width: "9.3", height: "4.4" },
      { kind: "crowd", figure: "fox", count: "foxes", skip: "3000", x: "5", y: "2.5", width: "8.9", height: "4.3" },
    ],
  },
  graph: { x: "time", y: "rabbits_now", also: "foxes_now" },
  challenges: [{ text: "Get more than 1,000 rabbits at one moment.", formula: "rabbits > 1000" }],
}

/** Simulations that work, for a teacher to begin from. */
export const SIMULATION_EXAMPLES = [
  { name: "A pendulum", content: SAMPLE_SIMULATION },
  { name: "A throw", content: THROW },
  { name: "An outbreak", content: OUTBREAK },
  { name: "Foxes and rabbits", content: FOXES },
]
