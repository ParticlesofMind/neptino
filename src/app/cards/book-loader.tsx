"use client"

import dynamic from "next/dynamic"

/** The cards are drawn in the browser only, as they are in a lesson: several read the page they are on. */
export const BookLoader = dynamic(() => import("./card-book").then((module) => module.CardBook), {
  ssr: false,
  loading: () => <p className="p-8 font-sans text-sm text-muted-foreground">Opening the cards</p>,
})
