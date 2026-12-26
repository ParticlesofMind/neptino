import type { CardId, CardType, DroppedCard, DroppedCardId, TaskId } from "@/components/coursebuilder/create/types"
import { SIMULATION_EXAMPLES } from "@/components/lesson-cards/sample-simulation"
import samples from "./samples.json"

/** One of each card, taken from the Shakespeare in Love course as it is, so that the book shows real content. */
interface Sample { id: string; cardType: string; content: Record<string, unknown>; lesson: number }

export interface Entry {
  /** The address of the entry, such as #picture. */
  slug: string
  name: string
  /** What the card is for, in one line. */
  purpose: string
  /** What the teacher sets. */
  fields: string
  card: DroppedCard
  lesson: number
}

export interface Chapter { title: string; lead: string; entries: Entry[] }

const SAMPLES = samples as Sample[]

function sample(cardType: string, title?: string): Sample {
  const found = SAMPLES.find((entry) => entry.cardType === cardType && (title === undefined || entry.content.title === title))
  if (!found) throw new Error(`No sample for ${cardType} ${title ?? ""}`)
  return found
}

let made = 0
function asCard(cardType: CardType, content: Record<string, unknown>, id = `book-${(made += 1)}`): DroppedCard {
  return { id: id as DroppedCardId, cardId: `lib-${cardType}` as CardId, cardType, taskId: "book" as TaskId, areaKind: "content", position: { x: 0, y: 0 }, dimensions: { width: 0, height: 0 }, content, order: 0 }
}

function entry(slug: string, name: string, purpose: string, fields: string, from: Sample): Entry {
  return { slug, name, purpose, fields, lesson: from.lesson, card: asCard(from.cardType as CardType, from.content, from.id) }
}

/** Cards put together by a teacher: one layout card holding others. */
function together(slug: string, name: string, purpose: string, layout: CardType, parts: Sample[], lesson: number): Entry {
  const slots = Object.fromEntries(parts.map((part, index) => [String(index), [asCard(part.cardType as CardType, part.content, `${slug}-${index}`)]]))
  return { slug, name, purpose, fields: "Which cards go in which slot", lesson, card: asCard(layout, { slots }, slug) }
}

const image = (title: string) => sample("image", title)

export const CHAPTERS: Chapter[] = [
  {
    title: "Take in",
    lead: "What a student reads, looks at, listens to or watches. Ink on paper; a picture or film sits on a quiet ground.",
    entries: [
      entry("text", "Text", "A chunk of explanation, with headings, lists and links.", "Title, the text", sample("text")),
      entry("picture", "Picture", "A picture that fills the width of the card. Look closer with the button in its corner, drag to move, pinch on a phone. The caption and the credit sit under it.", "Picture, alt text, caption, credit", image("The way to the play")),
      entry("picture-details", "Picture with details", "The same picture card with numbered spots. Tap one and the picture goes there; a panel beside it says what you are looking at.", "Picture, spots with a label and a text each", image("The only drawing")),
      entry("film", "Film", "A film from YouTube, Vimeo or a file. Nothing loads until it is played. In the iPhone app it takes the whole phone, turned sideways.", "Address, poster, captions, start time, shape", sample("video")),
      entry("sound", "Sound", "A recording with its transcript, which is read along as it plays.", "Address, transcript, caption, credit", sample("audio")),
      entry("animation", "Animation", "A moving drawing: Lottie, GIF or animated SVG.", "Address, format, loop, caption", sample("animation")),
      entry("slides", "Slides", "One slide at a time, large, with a picture beside the words when there is one.", "Slides with a title, a text and a picture each", sample("slides")),
      entry("flashcards", "Flashcards", "Turn a card, then say whether you knew it. The ones you didn't come round again.", "Pairs of term and meaning", sample("flashcards")),
      entry("document", "Document", "A document with a link out, its key passage and sections to read.", "Address, type, excerpt, sections", sample("document")),
      entry("quotation", "Source excerpt", "Someone's exact words, set large in the serif voice, with who said it where.", "The words, who, which work, where in it, a note, a link", sample("source-excerpt")),
      entry("citation", "Citation", "One source, with a line from it.", "Title, creator, year, a line, a note, a link", sample("citation")),
      entry("bibliography", "Bibliography", "The sources a lesson rests on.", "A list of sources", sample("bibliography")),
      entry("embed", "Embedded page", "Another site inside the lesson, such as a book scanned page by page.", "Address, caption, credit", sample("embed")),
      entry("code", "Code", "Code to read, in its own type, with a caption that says what it does.", "Language, the code, caption", sample("code-snippet")),
    ],
  },
  {
    title: "Organise",
    lead: "Facts given a shape: tables, time, numbers, places and how ideas connect.",
    entries: [
      entry("table", "Table", "A small table to read, with its columns and rows.", "Columns, rows", sample("table")),
      entry("timeline", "Timeline", "One moment at a time, above a line where the gaps are as long as they really were.", "Events with a date, a label, a text and a picture each", sample("timeline")),
      entry("chart-bars", "Chart: bars", "Bars that grow in when you reach them. With 'guess first' the numbers stay hidden until the student taps a guess.", "Type, data table, axis label, caption, source, guess first", sample("chart", "What a penny bought")),
      entry("chart-lines", "Chart: lines", "Two or more lines drawn over time or steps.", "Type, data table, axis label, caption, source", sample("chart", "Romeo and Juliet, act by act")),
      entry("diagram", "Diagram", "Boxes joined by labelled arrows. Tap a box to see only what it touches.", "Boxes with a shape and place each, arrows with a label", sample("diagram")),
      entry("map", "Map", "Places on a map, each with its date, text and picture, joined by a route if you want. On a page it gets a sideways sheet.", "Places, route, zoom", sample("map")),
    ],
  },
  {
    title: "Explore",
    lead: "Things a student changes, moves through, turns over or directs. These get a sideways page on a computer and the whole screen on a phone.",
    entries: [
      entry("simulation", "Simulation", "Sliders the student moves, results worked out live, a graph and challenges that tick off by themselves.", "Sliders, results with formulas, graph, challenges", sample("rich-sim")),
      entry("moving-simulation", "Simulation over time", "Time passes: a picture moves, the graph grows, and the sliders work while it runs. Teachers begin from a pendulum, a throw, an outbreak, or foxes and rabbits.", "What changes and how fast, the picture's shapes, and all a simulation has", { id: "moving-simulation", cardType: "rich-sim", lesson: 0, content: { ...SIMULATION_EXAMPLES[3].content, title: "Foxes and rabbits" } }),
      entry("outbreak-simulation", "Simulation with people", "The same card with a town of 1,000 people: well in blue, ill and sitting down in yellow, recovered in grey.", "What changes and how fast, the picture's shapes, and all a simulation has", { id: "outbreak-simulation", cardType: "rich-sim", lesson: 0, content: { ...SIMULATION_EXAMPLES[2].content, title: "An outbreak" } }),
      entry("place", "3D place", "A building to move around in, with the teacher's stops.", "Stops with a label and a text each", sample("village-3d")),
      entry("model", "3D model", "An object to turn and look at closely.", "Model file, caption, credit, camera", sample("model-3d")),
      entry("scene", "Scene", "Two characters speak their lines on a stage. It stops where the teacher wants a decision, then plays on the way the student chose.", "Characters, lines, decisions, the text's answers", sample("scene")),
      entry("verse", "Verse", "A passage to take apart by its rhymes or its beat, with a drum to play it on.", "Lines with rhymes or beats, parts, lines to swap in", sample("verse")),
      entry("debate", "Debate", "Take a position, then answer the strongest evidence against it in writing.", "Positions, the evidence against each, the writing task", sample("debate")),
    ],
  },
  {
    title: "Put out",
    lead: "What a student answers, writes, says or makes. Controls are rings, rules and underlines; what you chose fills with ink. Each ends with Check my answer or Hand in.",
    entries: [
      entry("true-false", "True or false", "One claim, two buttons, the answer at once.", "The claim, which is right, a hint", sample("interactive", "His birthday")),
      entry("choice", "Multiple choice", "One question, several answers, with feedback on each.", "The question, the answers, which are right, feedback, a hint", sample("interactive", "Which of these would we have lost?")),
      entry("short-answer", "Short answer", "A line or two in the student's own words, with one way to answer it shown afterwards.", "The question, a sample answer", sample("interactive", "Who is insulted?")),
      entry("ranking", "Ranking", "Put the items in order.", "The question, the items in the right order", sample("interactive", "Furthest from Egypt")),
      entry("fill-blank", "Fill the gaps", "A text with gaps to fill from memory.", "The text with its gaps marked", sample("games", "The couplet")),
      entry("word-match", "Word match", "Pair the terms with their meanings.", "Pairs", sample("games", "Eight words")),
      entry("order", "Put in order", "Drag the steps into the order they happened.", "The steps in order", sample("games", "What the flower did")),
      entry("sorter-match", "Sorter: match", "Match each item on the left with one on the right.", "Pairs, instructions", sample("sorter", "Thou and you")),
      entry("sorter-order", "Sorter: order", "Sort the items into sequence.", "Items in order, instructions", sample("sorter", "The argument, in order")),
      entry("form", "Form", "Several questions of different kinds, answered together.", "Fields with a type and a label each, required or not", sample("form")),
      entry("voice", "Voice", "Record an answer out loud, within a time limit.", "The prompt, the time limit", sample("voice-recorder")),
      entry("writing", "Writing", "A full writing pad for longer work.", "The prompt, a starting text, a placeholder", sample("text-editor")),
      entry("code-editor", "Code editor", "Write and change code, with the language's colours.", "The prompt, starting code, language", sample("code-editor")),
      entry("drawing", "Drawing", "A whiteboard to draw on.", "The prompt", sample("whiteboard")),
      entry("character", "Character", "A conversation with a character the teacher wrote, played by Neptino's guide.", "Who the character is, the opening line, the topic, what to learn, starters, how many turns", sample("chat")),
    ],
  },
  {
    title: "Together",
    lead: "Cards put together. On a page and on a phone they stack; on a wide screen two sit side by side.",
    entries: [
      together("picture-and-words", "Picture, then words", "The most common pairing: something to look at, and the explanation under it.", "layout-stack", [image("The way to the play"), sample("text")], 2),
      together("film-and-words", "Film, then words", "A film with what to watch for under it.", "layout-stack", [sample("video"), sample("text", "Put a hand on your chest")], 3),
      together("side-by-side", "Side by side", "Two things to hold against each other.", "layout-split", [sample("source-excerpt"), sample("citation")], 7),
      together("gallery", "Gallery", "Several pictures together.", "layout-gallery", [image("The way to the play"), image("The only drawing"), image("Beatrice"), image("Othello, 1826")], 2),
      together("words-and-chart", "Words and a chart", "A claim and the numbers behind it.", "layout-split", [sample("text", "Put a hand on your chest"), sample("chart", "What a penny bought")], 15),
    ],
  },
]

export const ENTRIES = CHAPTERS.flatMap((chapter) => chapter.entries)
