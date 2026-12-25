/**
 * Loads the cards that otherwise arrive only when a lesson shows one, for use without a connection.
 * Only in the browser: Next fixes `typeof window` at build time, so the server build never follows these
 * imports, and the libraries behind them stay out of the server bundle, which has a startup limit.
 */
export const loadEveryCard = (): Promise<unknown[]> =>
  typeof window === "undefined"
    ? Promise.resolve([])
    : Promise.all([
        import("./material/motion-picture"),
        import("./material/place-map"),
        import("./activities/writing-editor"),
        import("./activities/code-box"),
        import("@/components/coursebuilder/create/cards/card-types/whiteboard-card-inner"),
        import("@/components/lesson-cards/playhouse-scene"),
        import("@/components/lesson-cards/model-canvas"),
      ])
