import type { LucideIcon } from "lucide-react"
import {
  AudioLines,
  Bot,
  Box,
  Code2,
  Columns2,
  Columns3,
  Database,
  Drama,
  ExternalLink,
  Feather,
  FileText,
  FileCode2,
  Film,
  ClipboardList,
  Gamepad2,
  Grid3X3,
  Grid3x2,
  HelpCircle,
  Image as ImageIcon,
  Layout,
  LayoutDashboard,
  Landmark,
  Layers,
  LayoutGrid,
  LayoutPanelLeft,
  LayoutPanelTop,
  LayoutTemplate,
  LineChart,
  Map as MapIcon,
  Mic,
  Network,
  ArrowLeftRight,
  PanelLeft,
  PanelLeftOpen,
  PenTool,
  PlayCircle,
  Presentation,
  Rows2,
  Rows3,
  Scale,
  ScrollText,
  Sparkles,
  Timer,
} from "lucide-react"

import type { CardType } from "../types"

export type CardGroup = "materials" | "compositions"
export type CardSubgroup =
  | "explain-reference"
  | "media-playback"
  | "data-visuals"
  | "simulation"
  | "checks"
  | "response-workspaces"
  | "layout-templates"
export type CompositionSource = "prebuilt" | "custom"

export interface CardTypeMeta {
  label: string
  icon: LucideIcon
}

interface SidebarCardDefinition {
  description: string
  detail: string
  fields: string[]
  group: CardGroup
  subgroup: CardSubgroup
  compositionSource?: CompositionSource
}

interface CardTypeDefinition extends CardTypeMeta {
  cardType: CardType
  sidebar?: SidebarCardDefinition
}

export interface CardSpec {
  cardType: CardType
  label: string
  description: string
  detail: string
  fields: string[]
  group: CardGroup
  subgroup: CardSubgroup
  compositionSource?: CompositionSource
  Icon: LucideIcon
}

export const GROUPS: { id: CardGroup; label: string }[] = [
  { id: "materials", label: "Materials" },
  { id: "compositions", label: "Compositions" },
]

export const SUBGROUPS: Record<CardGroup, { id: CardSubgroup; label: string; description: string }[]> = {
  materials: [
    { id: "explain-reference", label: "Explain and reference", description: "Readable, citable, or reusable knowledge objects." },
    { id: "media-playback", label: "Show and play", description: "Visual, audio, video, animated, and spatial media." },
    { id: "data-visuals", label: "Organise and visualise", description: "Structured data, maps, charts, diagrams, and timelines." },
  ],
  compositions: [
    { id: "simulation", label: "Explore", description: "Things students change, move around in and test." },
    { id: "checks", label: "Checks and practice", description: "Scored, game-like, spoken, and structured response cards." },
    { id: "response-workspaces", label: "Response workspaces", description: "Open-ended writing, code, conversation, and drawing surfaces." },
    { id: "layout-templates", label: "Custom composition templates", description: "Blank layout structures for assembling cards yourself." },
  ],
}

const CARD_TYPE_DEFINITIONS: CardTypeDefinition[] = [
  { cardType: "text", label: "Text", icon: FileText, sidebar: { description: "Rich formatted copy with headings, lists, and emphasis.", detail: "Full TipTap rich-text editor with heading levels, bullet/numbered lists, blockquotes, bold, italic, underline, and links. AI generation supported.", fields: ["Title (optional)", "Body (rich text)", "Reading level", "Estimated duration"], group: "materials", subgroup: "explain-reference" } },
  { cardType: "image", label: "Image", icon: ImageIcon, sidebar: { description: "Inline media with caption and attribution.", detail: "Upload or paste a URL. Live preview with dimension readout. Required alt text for accessibility.", fields: ["Image URL / upload", "Alt text", "Caption", "Attribution"], group: "materials", subgroup: "media-playback" } },
  { cardType: "audio", label: "Audio", icon: AudioLines, sidebar: { description: "Audio clip with waveform player and transcript.", detail: "Full waveform player with scrubber and mute. Chapter markers with timecodes. Transcript editor.", fields: ["Audio URL", "Playback speed", "Transcript", "Chapter markers"], group: "materials", subgroup: "media-playback" } },
  { cardType: "video", label: "Video", icon: PlayCircle, sidebar: { description: "YouTube, Vimeo, or hosted video.", detail: "Auto-detects YouTube/Vimeo URLs and shows native embed. Supports poster images, captions, and chapter markers.", fields: ["Video URL", "Poster", "Captions URL", "Chapters"], group: "materials", subgroup: "media-playback" } },
  { cardType: "animation", label: "Animation", icon: Film, sidebar: { description: "Lottie JSON, GIF, or animated SVG.", detail: "Load Lottie animations with play/pause/speed controls. Supports GIF and SVG formats. Full playback scrubber.", fields: ["Animation URL", "Format", "Speed", "Loop"], group: "materials", subgroup: "media-playback" } },
  { cardType: "dataset", label: "Dataset", icon: Database, sidebar: { description: "Structured data snapshot with metadata.", detail: "Reference a data source with row/column counts, format, schema version, and refresh cadence.", fields: ["Source URL", "Format", "Row count", "Refresh"], group: "materials", subgroup: "data-visuals" } },
  { cardType: "embed", label: "Embed", icon: ExternalLink, sidebar: { description: "Embedded external content via URL.", detail: "Use iframe-compatible links for YouTube, Figma, CodePen, maps, and other embeddable resources with optional caption and attribution.", fields: ["Embed URL", "Provider", "Caption", "Attribution"], group: "materials", subgroup: "explain-reference" } },
  { cardType: "flashcards", label: "Flashcard set", icon: ClipboardList, sidebar: { description: "Question and answer card deck.", detail: "Create a reusable set of prompt-answer pairs with optional tags and difficulty labels for revision activities.", fields: ["Deck title", "Cards (prompt/answer)", "Tags", "Difficulty"], group: "materials", subgroup: "explain-reference" } },
  { cardType: "code-snippet", label: "Code snippet", icon: FileCode2, sidebar: { description: "Read-only syntax-highlighted code block.", detail: "Present a code example for explanation and review without exposing an interactive editor surface.", fields: ["Language", "Snippet", "Caption", "Line numbers"], group: "materials", subgroup: "explain-reference" } },
  { cardType: "model-3d", label: "3D Model", icon: Box, sidebar: { description: "An object students can turn and look at closely.", detail: "Show a 3D model from a GLB file on the web, or one of the samples.", fields: ["Model", "Caption", "Credit"], group: "materials", subgroup: "media-playback" } },
  { cardType: "map", label: "Map", icon: MapIcon, sidebar: { description: "Places on a map, with what happened there.", detail: "Tap the map to add places, give each a date, a text and a picture, and join them into a route.", fields: ["Places", "Route", "Map style"], group: "materials", subgroup: "data-visuals" } },
  { cardType: "chart", label: "Chart", icon: LineChart, sidebar: { description: "Editable data table with live chart preview.", detail: "Full recharts-powered chart editor. Inline spreadsheet for data entry. Supports Line, Bar, Area, Scatter, and Pie charts with color schemes.", fields: ["Chart type", "Data table", "Axis labels", "Color scheme"], group: "materials", subgroup: "data-visuals" } },
  { cardType: "diagram", label: "Diagram", icon: Network, sidebar: { description: "Visual node-edge diagram builder.", detail: "SVG canvas diagram editor. Add, drag, connect, and rename nodes. Flowchart, Concept Map, and Cycle layouts. Node shapes: rect, diamond, oval, hex.", fields: ["Nodes (drag & connect)", "Edges", "Layout preset", "Node shapes"], group: "materials", subgroup: "data-visuals" } },
  { cardType: "media", label: "Media", icon: Layers },
  { cardType: "document", label: "Document", icon: ScrollText, sidebar: { description: "PDF, slide deck, or web article.", detail: "Embed PDF documents, Google Slides, or web articles with a native preview. Add structured sections with headings and body text.", fields: ["Document URL", "Type", "Pages", "Sections"], group: "materials", subgroup: "explain-reference" } },
  { cardType: "table", label: "Table", icon: Database, sidebar: { description: "Human-readable table with rows, columns, and source context.", detail: "Editable grid for small structured tables, evidence matrices, comparison notes, and curated source facts. Use Dataset for larger machine-readable data.", fields: ["Columns", "Rows", "Source", "Review state"], group: "materials", subgroup: "data-visuals" } },
  { cardType: "source-excerpt", label: "Source excerpt", icon: ScrollText, sidebar: { description: "Citable primary or secondary source passage.", detail: "Quoted or paraphrased passage with context, locator, citation metadata, license, confidence, and teacher review state.", fields: ["Excerpt", "Context", "Locator", "Citation"], group: "materials", subgroup: "explain-reference" } },
  { cardType: "citation", label: "Citation", icon: FileText, sidebar: { description: "Single reusable source reference.", detail: "A normalized citation card for books, articles, archive items, datasets, maps, media, websites, or source records.", fields: ["Title", "Creator", "Year", "URL / DOI", "License"], group: "materials", subgroup: "explain-reference" } },
  { cardType: "bibliography", label: "Bibliography", icon: ClipboardList, sidebar: { description: "Reusable list of source references.", detail: "Collect multiple citations with source ranks, licenses, access notes, and review status for a lesson, pack, or investigation.", fields: ["Citation list", "Style", "Notes", "Review state"], group: "materials", subgroup: "explain-reference" } },
  { cardType: "gis-layer", label: "GIS layer", icon: Layers, sidebar: { description: "Reusable map layer with geometry and provenance.", detail: "GeoJSON, boundary, route, point, or raster-layer metadata for maps and map investigations. Carries geometry precision, date span, source, confidence, and warnings.", fields: ["Layer type", "Geometry", "Date range", "Source", "Warnings"], group: "materials", subgroup: "data-visuals" } },
  { cardType: "rich-sim", label: "Simulation", icon: Sparkles, sidebar: { description: "Sliders students move, with live results and challenges.", detail: "Make a model of anything with numbers: what students can change, what it works out, a live graph and challenges that tick off by themselves. Or show a simulation from another site.", fields: ["Sliders", "Results", "Graph", "Challenges"], group: "compositions", subgroup: "simulation", compositionSource: "prebuilt" } },
  { cardType: "village-3d", label: "3D place", icon: Landmark, sidebar: { description: "A building students can move around in, with your stops.", detail: "An Elizabethan playhouse in 3D. Students turn it, stand in the yard or the galleries, and visit the stops you write about.", fields: ["Stops", "What to look for"], group: "compositions", subgroup: "simulation", compositionSource: "prebuilt" } },
  { cardType: "interactive", label: "Assessment", icon: HelpCircle, sidebar: { description: "Graded questions with per-option feedback.", detail: "Build assessable prompts with objective scoring, feedback, and hints across multiple interaction formats.", fields: ["Interaction type", "Question", "Options", "Feedback / hints"], group: "compositions", subgroup: "checks", compositionSource: "prebuilt" } },
  { cardType: "form", label: "Form", icon: ClipboardList, sidebar: { description: "Structured learner input form.", detail: "Collect open and structured responses with configurable fields, required rules, and section prompts.", fields: ["Form title", "Fields", "Required rules", "Submit label"], group: "compositions", subgroup: "checks", compositionSource: "prebuilt" } },
  { cardType: "voice-recorder", label: "Voice recorder", icon: Mic, sidebar: { description: "Record spoken learner responses.", detail: "Capture microphone input with time limit, retry policy, and submission notes for language and oral assessments.", fields: ["Prompt", "Max duration", "Retry policy", "Submission notes"], group: "compositions", subgroup: "checks", compositionSource: "prebuilt" } },
  { cardType: "sorter", label: "Sorter / matcher", icon: ArrowLeftRight, sidebar: { description: "Drag-and-drop sort or match activity.", detail: "Configure matching pairs or ordering tasks with optional hints and validation behavior.", fields: ["Mode (sort/match)", "Items", "Hints", "Validation"], group: "compositions", subgroup: "checks", compositionSource: "prebuilt" } },
  { cardType: "games", label: "Game", icon: Gamepad2, sidebar: { description: "Vocabulary match, memory, fill-in-the-blank.", detail: "Gamified learning activities: Word Match, Memory Cards, Fill in the Blank, Drag & Drop ordering. Configure pairs, time limits, and scoring.", fields: ["Game type", "Term/definition pairs", "Time limit", "Hints"], group: "compositions", subgroup: "checks", compositionSource: "prebuilt" } },
  { cardType: "chat", label: "Character", icon: Bot, sidebar: { description: "AI-powered character chat — guided conversation with a persona.", detail: "Configure an AI persona, Ollama model, opening message, learning objectives, and conversation starters. Students chat with the character to explore a topic.", fields: ["AI persona", "Ollama model", "Topic", "Opening message", "Conversation starters", "Max turns"], group: "compositions", subgroup: "response-workspaces", compositionSource: "prebuilt" } },
  { cardType: "scene", label: "Scene", icon: Drama, sidebar: { description: "A scene that students direct.", detail: "Two characters speak their lines on a stage. The scene stops where you want a decision, plays on the way the student chooses, and answers with evidence from the text.", fields: ["Characters", "Lines", "Decisions", "Answers from the text"], group: "compositions", subgroup: "simulation", compositionSource: "prebuilt" } },
  { cardType: "verse", label: "Verse", icon: Feather, sidebar: { description: "A passage to take apart by its rhymes or its beat.", detail: "Students find the lines that rhyme until the shape of the poem appears. Then they change a line and see what breaks. Or they mark the strong syllables, and hear them on a drum.", fields: ["Lines, with rhymes or beats", "Parts", "Lines to swap in"], group: "compositions", subgroup: "simulation", compositionSource: "prebuilt" } },
  { cardType: "debate", label: "Debate", icon: Scale, sidebar: { description: "Take a position and answer the evidence against it.", detail: "Each position meets its own strongest counter-evidence. Students answer back in writing, with the text on their side, and say whether they changed their mind.", fields: ["Positions", "Evidence against each", "Writing task"], group: "compositions", subgroup: "simulation", compositionSource: "prebuilt" } },
  { cardType: "text-editor", label: "Writing pad", icon: FileText, sidebar: { description: "Embedded writing surface powered by TipTap.", detail: "A focused rich-text workspace for drafting, annotating, and guided writing directly inside the layout.", fields: ["Title", "Document body", "Placeholder", "Mode"], group: "compositions", subgroup: "response-workspaces", compositionSource: "prebuilt" } },
  { cardType: "code-editor", label: "Code editor", icon: Code2, sidebar: { description: "Embedded code workspace powered by CodeMirror.", detail: "Syntax-highlighted code editor with language selection, starter prompt, and a clean reading-focused surface for live coding examples.", fields: ["Title", "Language", "Starter code", "Prompt"], group: "compositions", subgroup: "response-workspaces", compositionSource: "prebuilt" } },
  { cardType: "whiteboard", label: "Whiteboard", icon: PenTool, sidebar: { description: "Embedded freeform whiteboard.", detail: "A lightweight infinite canvas for sketching diagrams, concept maps, annotations, and lesson-side brainstorming.", fields: ["Title", "Board prompt", "Board key"], group: "compositions", subgroup: "response-workspaces", compositionSource: "prebuilt" } },
  { cardType: "slides", label: "Slides", icon: Presentation, sidebar: { description: "Presentation deck with ordered slides, notes, and embedded materials.", detail: "Build a Keynote or PowerPoint-style deck directly inside the lesson canvas with slide titles, speaker notes, and reusable card embeds.", fields: ["Deck title", "Slides", "Speaker notes", "Embedded materials"], group: "compositions", subgroup: "response-workspaces", compositionSource: "prebuilt" } },
  { cardType: "timeline", label: "Timeline", icon: Timer, sidebar: { description: "Chronological event sequence with dates and descriptions.", detail: "Horizontal scrollable TimelineJS timeline. Each event has a date badge, title, and optional description paragraph. Ideal for history, process flows, and product simulations.", fields: ["Events (date, label, description)", "Orientation (horizontal)", "Node colors"], group: "materials", subgroup: "data-visuals" } },
  { cardType: "legend", label: "Legend", icon: Layers, sidebar: { description: "Reusable key for maps, charts, diagrams, and simulations.", detail: "Build labelled swatches, categories, values, and descriptions that explain visual encodings in nearby materials.", fields: ["Items", "Colours", "Labels", "Descriptions"], group: "materials", subgroup: "data-visuals" } },
  { cardType: "layout-split", label: "Split", icon: Columns2, sidebar: { description: "Two equal full-height columns. Good for side-by-side comparison.", detail: "50/50 columns. Neither side is dominant. Drop any card type into each slot — the slot adapts to its content.", fields: ["Left slot", "Right slot"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-stack", label: "Stack", icon: Rows2, sidebar: { description: "Two full-width rows, 60% top and 40% bottom.", detail: "Top slot is the primary content area, bottom is secondary. The workhorse layout: Video above, Quiz below; Timeline above, Text below.", fields: ["Primary slot (top)", "Secondary slot (bottom)"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-feature", label: "Feature", icon: Layout, sidebar: { description: "Narrow left panel + large right area + thin bottom strip.", detail: "Product-first composition. Left panel is a persistent legend/control rail, right upper is the main map or visual, right lower is timeline/caption context. Recommended for Simulation ensembles.", fields: ["Legend / controls slot", "Primary map / visual slot", "Timeline / context slot"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-sidebar", label: "Sidebar", icon: PanelLeft, sidebar: { description: "Asymmetric 30 / 70 columns.", detail: "Teacher-friendly product split: narrow column for legend/filters/guidance, wide column for the main product body (map, timeline, or simulation scene).", fields: ["Legend / guidance slot", "Primary product slot"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-quad", label: "Quad", icon: LayoutGrid, sidebar: { description: "2 × 2 equal grid, four cells.", detail: "Gallery use, four-way comparison, or a compound that surfaces four simultaneous data views.", fields: ["Top-left", "Top-right", "Bottom-left", "Bottom-right"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-mosaic", label: "Mosaic", icon: Grid3X3, sidebar: { description: "3 × 3 equal grid, nine cells.", detail: "Dense information display: image galleries, multi-dataset views, or a game board layout. High cell count means card coordination matters.", fields: ["Nine equal slots"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-triptych", label: "Triptych", icon: Columns3, sidebar: { description: "Three equal full-height columns.", detail: "Horizontal triptych: three parallel content threads side-by-side. Good for concept comparisons, three-step processes, or three-character portraits.", fields: ["Left slot", "Centre slot", "Right slot"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-trirow", label: "Trirow", icon: Rows3, sidebar: { description: "Three full-width horizontal bands: header, body, footer.", detail: "Classic textbook page structure. Header anchors the topic, body carries main content, footer provides context or exercises.", fields: ["Header slot", "Body slot", "Footer slot"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-banner", label: "Banner", icon: LayoutPanelTop, sidebar: { description: "Full-width header strip above two equal columns.", detail: "A spanning title or media banner sits above a two-column body. Common in magazine layouts and textbook openers.", fields: ["Header slot (full width)", "Left column slot", "Right column slot"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-broadside", label: "Broadside", icon: LayoutTemplate, sidebar: { description: "Full-width header strip above three equal columns.", detail: "Broadside: wide header announces the topic, three-column body delivers parallel content threads. Used in newspaper spreads and academic journals.", fields: ["Header slot (full width)", "Left column", "Centre column", "Right column"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-tower", label: "Tower", icon: LayoutPanelLeft, sidebar: { description: "Wide left feature column spanning full height beside three compact side panels.", detail: "A dominant left column (image, timeline, or diagram) stands alongside three stacked right panels. Good for narrative-with-data sidebars.", fields: ["Feature slot (left, full height)", "Top-right panel", "Mid-right panel", "Bottom-right panel"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-pinboard", label: "Pinboard", icon: LayoutDashboard, sidebar: { description: "Full-width header above a 2 × 2 card grid.", detail: "Pin a title or guiding question at the top, then display four equal content cards below. Used in bulletin-board and review-sheet layouts.", fields: ["Header slot (full width)", "Top-left card", "Top-right card", "Bottom-left card", "Bottom-right card"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-annotated", label: "Annotated", icon: PanelLeftOpen, sidebar: { description: "Narrow annotation margin beside a 2 × 2 content grid.", detail: "Product review layout: keep legend/glossary persistent in the left rail while map, chart, evidence, and prompt cards occupy the right grid. Built for teacher-led synthesis pages.", fields: ["Legend / glossary rail", "Map cell", "Chart cell", "Evidence cell", "Prompt cell"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-sixgrid", label: "Six-Grid", icon: Grid3x2, sidebar: { description: "3 × 2 storyboard grid, six equal cells.", detail: "Six-panel storyboard or comic-strip layout. Each cell holds a single content card. Good for sequential narratives, timelines, or step-by-step visual guides.", fields: ["Panel 1", "Panel 2", "Panel 3", "Panel 4", "Panel 5", "Panel 6"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-comparison", label: "Comparison", icon: Columns2, sidebar: { description: "Semantic side-by-side contrast layout with labelled columns.", detail: "Unlike plain Split, Comparison includes explicit labels and two contrasted content areas, making the rivalry structure visible to learners.", fields: ["Label A (text)", "Label B (text)", "Content A", "Content B"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-stepped", label: "Stepped", icon: Rows3, sidebar: { description: "Numbered sequence for tutorials and processes.", detail: "A repeated vertical sequence of steps. Each slot represents one stage and is best used for how-to or procedural instruction.", fields: ["Step 1", "Step 2", "Step 3", "Step 4"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-hero", label: "Hero", icon: LayoutPanelTop, sidebar: { description: "Full-bleed opening layout with overlay text and action.", detail: "High-impact opener: background visual, overlaid headline/subtext, and an action slot for assessments or activities.", fields: ["Background media", "Headline", "Subtext", "Action"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-dialogue", label: "Dialogue", icon: Columns2, sidebar: { description: "Character and context split for guided conversations.", detail: "Designed for Character activities: persona on one side and contextual artifacts on the other.", fields: ["Persona (Character)", "Context"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-gallery", label: "Gallery", icon: Grid3X3, sidebar: { description: "Media-only grid for image/video/animation collections.", detail: "A constrained gallery layout for visual media collections where each cell expects media content.", fields: ["Item 1", "Item 2", "Item 3", "Item 4", "Item 5", "Item 6"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-spotlight", label: "Spotlight", icon: Layout, sidebar: { description: "One focal center with surrounding supporting context.", detail: "Focus-first composition: dominant center slot surrounded by smaller context slots.", fields: ["Focus", "Context A", "Context B", "Context C"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-flipcard", label: "Flipcard", icon: LayoutTemplate, sidebar: { description: "Two-face layout for reveal interactions.", detail: "Front and back faces for question/explanation or before/after moments. Adds stateful reveal semantics to an experience.", fields: ["Front face", "Back face"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
  { cardType: "layout-resizable-grid", label: "Resizable Grid", icon: LayoutDashboard, sidebar: { description: "Experimental resizable composition grid powered by React Grid Layout.", detail: "Four semantic slots that can be resized and repositioned inside the composition card while keeping the outer lesson canvas untouched.", fields: ["Cell 1", "Cell 2", "Cell 3", "Cell 4", "Resize handles"], group: "compositions", subgroup: "layout-templates", compositionSource: "custom" } },
]

export const CARD_TYPE_META: Record<CardType, CardTypeMeta> = Object.fromEntries(
  CARD_TYPE_DEFINITIONS.map(({ cardType, label, icon }) => [cardType, { label, icon }]),
) as Record<CardType, CardTypeMeta>

export const CARD_SPECS: CardSpec[] = CARD_TYPE_DEFINITIONS.flatMap((definition) => {
  if (!definition.sidebar) {
    return []
  }

  return [{
    cardType: definition.cardType,
    label: definition.label,
    description: definition.sidebar.description,
    detail: definition.sidebar.detail,
    fields: definition.sidebar.fields,
    group: definition.sidebar.group,
    subgroup: definition.sidebar.subgroup,
    compositionSource: definition.sidebar.compositionSource,
    Icon: definition.icon,
  }]
})
