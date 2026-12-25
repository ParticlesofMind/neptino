export function getPedagogyApproach(x: number, y: number) {
  type PedagogyProfile = {
    title: string
    subtitle: string
    mood: string
    coreFocus: string
    teacherRole: string
    studentRole: string
    interactions: string
    activitiesMethods: string
    assessment: string
    classroomEnvironment: string
  }

  const profiles: Record<"balanced" | "traditional" | "progressive" | "guided", PedagogyProfile> = {
    balanced: {
      title: "Balanced",
      subtitle: "Essentialist × Behaviorist ↔ Progressive × Constructivist",
      mood: "Steady, focused, and adaptive depending on lesson goals.",
      coreFocus: "Balances core knowledge transmission with inquiry and applied understanding.",
      teacherRole: "Alternates between direct instructor, coach, and facilitator as needed.",
      studentRole: "Moves between guided practice and active construction of ideas.",
      interactions: "Mix of structured guidance, feedback loops, and collaborative dialogue.",
      activitiesMethods: "Combines mini-lectures, targeted drills, problem-solving, and discussion.",
      assessment: "Uses both measurable checks (quizzes/tasks) and process-based evidence.",
      classroomEnvironment: "Organized but flexible; clear routines with space for student agency.",
    },
    traditional: {
      title: "Traditional",
      subtitle: "Essentialist × Behaviorist",
      mood: "Orderly, disciplined, and performance-oriented.",
      coreFocus: "Prioritizes foundational knowledge mastery and clear learning outcomes.",
      teacherRole: "Directive authority figure delivering structured instruction and reinforcement.",
      studentRole: "Primarily responsive learner practicing and demonstrating target behaviors.",
      interactions: "High teacher control with clear prompts, feedback, and reinforcement cycles.",
      activitiesMethods: "Lecture, modeled examples, drills, repetition, and guided recitation.",
      assessment: "Frequent exams, rubric checks, and behavior/performance tracking.",
      classroomEnvironment: "Highly structured, predictable, and rules-driven.",
    },
    progressive: {
      title: "Progressive",
      subtitle: "Progressive × Constructivist",
      mood: "Dynamic, exploratory, and collaborative.",
      coreFocus: "Prioritizes experiential discovery, meaning-making, and real-world transfer.",
      teacherRole: "Facilitator and collaborator who scaffolds inquiry rather than dictating each step.",
      studentRole: "Active constructor and independent explorer driving much of the learning process.",
      interactions: "Frequent dialogue, peer collaboration, and co-construction of understanding.",
      activitiesMethods: "Projects, investigations, discussion protocols, and authentic problem-solving.",
      assessment: "Portfolios, reflective artifacts, and process-focused performance evidence.",
      classroomEnvironment: "Flexible, student-centered, and collaboration-rich.",
    },
    guided: {
      title: "Guided Discovery",
      subtitle: "Essentialist × Constructivist",
      mood: "Focused but exploratory, with strong instructional scaffolding.",
      coreFocus: "Builds core concepts through guided inquiry and conceptual understanding.",
      teacherRole: "Hands-on guide who sequences tasks and prompts productive discovery.",
      studentRole: "Active participant exploring within structured boundaries.",
      interactions: "Intentional questioning, coached discussion, and collaborative clarification.",
      activitiesMethods: "Guided tasks, worked examples, structured investigations, and reflection.",
      assessment: "Combination of mastery checkpoints and process-oriented demonstrations.",
      classroomEnvironment: "Structured framework with space for exploration and student voice.",
    },
  }

  if (x === 0 && y === 0) return profiles.balanced
  if (x <= -50 && y <= -50) return profiles.traditional
  if (x >= 50 && y >= 50) return profiles.progressive
  if (x <= 0 && y >= 50) return profiles.guided

  const xTendency = x <= -25 ? "Essentialist" : x >= 25 ? "Progressive" : "Balanced"
  const yTendency = y >= 25 ? "Constructivist" : y <= -25 ? "Behaviorist" : "Balanced"

  return {
    title: "Custom Approach",
    subtitle: `${xTendency} × ${yTendency}`,
    mood: "Blended and adaptive based on your coordinate placement.",
    coreFocus: `Leans ${xTendency.toLowerCase()} for instructional focus with a ${yTendency.toLowerCase()} interaction model.`,
    teacherRole: "Shifts between direct instruction and facilitative coaching depending on the task.",
    studentRole: "Mixes guided response with active idea construction and experimentation.",
    interactions: "Combines structured feedback with collaborative meaning-making.",
    activitiesMethods: "Uses a blend of instruction, guided practice, inquiry, and applied tasks.",
    assessment: "Balances outcome measurement with process and reflection evidence.",
    classroomEnvironment: "Structured enough for clarity, flexible enough for exploration.",
  }
}
