import type { Metadata } from "next"
import { BookLoader } from "./book-loader"

export const metadata: Metadata = { title: "The cards · Neptino", robots: { index: false } }

/** Every kind of card, one by one, as a student sees it on a page and on a phone. For deciding what to change. */
export default function CardsPage() {
  return <BookLoader />
}
