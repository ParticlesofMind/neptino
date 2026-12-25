/** Loads the cards that otherwise arrive only when a lesson shows one, for use without a connection. */
export const loadEveryCard = () => Promise.all([
  import("./material/motion-picture"),
  import("./material/place-map"),
  import("./activities/writing-editor"),
  import("./activities/code-box"),
  import("@/components/coursebuilder/create/cards/card-types/whiteboard-card-inner"),
  import("@/components/lesson-cards/playhouse-scene"),
  import("@/components/lesson-cards/model-canvas"),
])
