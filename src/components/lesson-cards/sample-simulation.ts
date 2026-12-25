/** What a new simulation starts as: a small model that works, to change or replace. */
export const SAMPLE_SIMULATION = {
  prompt: "Change the pendulum and watch how long one swing takes.",
  variables: [
    { id: "length", label: "Length", unit: "m", min: 0.1, max: 3, step: 0.1, value: 1.5 },
    { id: "gravity", label: "Gravity", unit: "m/s²", min: 1.6, max: 24.8, step: 0.1, value: 9.8 },
  ],
  results: [{ id: "swing", label: "Time for one swing", unit: "seconds", decimals: 2, formula: "2 * 3.14159 * sqrt(length / gravity)" }],
  graph: { x: "length", y: "swing" },
  challenges: [{ text: "Make one swing take 2 seconds.", formula: "abs(swing - 2) < 0.05" }],
}
