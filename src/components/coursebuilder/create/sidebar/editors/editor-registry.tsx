"use client"

import type { ReactElement } from "react"
import type { CardType } from "../../types"
import { AnimationEditor } from "./AnimationEditor"
import { AudioEditor } from "./AudioEditor"
import { ChartEditor } from "./ChartEditor"
import { ChatEditor } from "./ChatEditor"
import { CodeProductEditor } from "./CodeProductEditor"
import { DatasetEditor } from "./DatasetEditor"
import { DebateEditor } from "./DebateEditor"
import { DiagramEditor } from "./DiagramEditor"
import { DocumentEditor } from "./DocumentEditor"
import { FormEditor } from "./FormEditor"
import { GamesEditor } from "./GamesEditor"
import { ImageEditor } from "./ImageEditor"
import { InteractiveEditor } from "./InteractiveEditor"
import { LegendEditor } from "./LegendEditor"
import { MapEditor } from "./MapEditor"
import { Model3DEditor } from "./Model3DEditor"
import { PlaceEditor } from "./PlaceEditor"
import { RichSimEditor } from "./RichSimEditor"
import { SceneEditor } from "./SceneEditor"
import { SorterEditor } from "./SorterEditor"
import { SourcePrimitiveEditor } from "./SourcePrimitiveEditor"
import { SlidesEditor } from "./SlidesEditor"
import { TableEditor } from "./TableEditor"
import { TextEditor } from "./TextEditor"
import { TextProductEditor } from "./TextProductEditor"
import { TimelineEditor } from "./TimelineEditor"
import { VerseEditor } from "./VerseEditor"
import { VideoEditor } from "./VideoEditor"
import { VoiceRecorderEditor } from "./VoiceRecorderEditor"
import { WhiteboardEditor } from "./WhiteboardEditor"
import { LayoutTemplateEditor } from "./LayoutTemplateEditor"

export interface EditorShellProps {
  cardType: CardType
  content: Record<string, unknown>
  onChange: (key: string, value: unknown) => void
}

type EditorRenderer = (props: EditorShellProps) => ReactElement

const EDITOR_RENDERERS: Partial<Record<CardType, EditorRenderer>> = {
  text: ({ content, onChange }) => <TextEditor content={content} onChange={onChange} />,
  image: ({ content, onChange }) => <ImageEditor content={content} onChange={onChange} />,
  audio: ({ content, onChange }) => <AudioEditor content={content} onChange={onChange} />,
  video: ({ content, onChange }) => <VideoEditor content={content} onChange={onChange} />,
  animation: ({ content, onChange }) => <AnimationEditor content={content} onChange={onChange} />,
  embed: ({ content, onChange }) => <DocumentEditor content={content} onChange={onChange} />,
  flashcards: ({ cardType, content, onChange }) => <GamesEditor cardType={cardType} content={content} onChange={onChange} />,
  "code-snippet": ({ cardType, content, onChange }) => <CodeProductEditor cardType={cardType} content={content} onChange={onChange} />,
  "model-3d": ({ content, onChange }) => <Model3DEditor content={content} onChange={onChange} />,
  chart: ({ content, onChange }) => <ChartEditor content={content} onChange={onChange} />,
  diagram: ({ content, onChange }) => <DiagramEditor content={content} onChange={onChange} />,
  map: ({ content, onChange }) => <MapEditor content={content} onChange={onChange} />,
  table: ({ content, onChange }) => <TableEditor content={content} onChange={onChange} />,
  "source-excerpt": ({ cardType, content, onChange }) => <SourcePrimitiveEditor cardType={cardType} content={content} onChange={onChange} />,
  citation: ({ cardType, content, onChange }) => <SourcePrimitiveEditor cardType={cardType} content={content} onChange={onChange} />,
  bibliography: ({ cardType, content, onChange }) => <SourcePrimitiveEditor cardType={cardType} content={content} onChange={onChange} />,
  "gis-layer": ({ cardType, content, onChange }) => <SourcePrimitiveEditor cardType={cardType} content={content} onChange={onChange} />,
  document: ({ content, onChange }) => <DocumentEditor content={content} onChange={onChange} />,
  media: ({ content, onChange }) => <DocumentEditor content={content} onChange={onChange} />,
  interactive: ({ content, onChange }) => <InteractiveEditor content={content} onChange={onChange} />,
  form: ({ content, onChange }) => <FormEditor content={content} onChange={onChange} />,
  "voice-recorder": ({ content, onChange }) => <VoiceRecorderEditor content={content} onChange={onChange} />,
  sorter: ({ content, onChange }) => <SorterEditor content={content} onChange={onChange} />,
  dataset: ({ content, onChange }) => <DatasetEditor content={content} onChange={onChange} />,
  "rich-sim": ({ content, onChange }) => <RichSimEditor content={content} onChange={onChange} />,
  "village-3d": ({ content, onChange }) => <PlaceEditor content={content} onChange={onChange} />,
  scene: ({ content, onChange }) => <SceneEditor content={content} onChange={onChange} />,
  verse: ({ content, onChange }) => <VerseEditor content={content} onChange={onChange} />,
  debate: ({ content, onChange }) => <DebateEditor content={content} onChange={onChange} />,
  games: ({ cardType, content, onChange }) => <GamesEditor cardType={cardType} content={content} onChange={onChange} />,
  chat: ({ content, onChange }) => <ChatEditor content={content} onChange={onChange} />,
  "text-editor": ({ content, onChange }) => <TextProductEditor content={content} onChange={onChange} />,
  "code-editor": ({ cardType, content, onChange }) => <CodeProductEditor cardType={cardType} content={content} onChange={onChange} />,
  whiteboard: ({ content, onChange }) => <WhiteboardEditor content={content} onChange={onChange} />,
  slides: ({ content, onChange }) => <SlidesEditor content={content} onChange={onChange} />,
  timeline: ({ content, onChange }) => <TimelineEditor content={content} onChange={onChange} />,
  legend: ({ content, onChange }) => <LegendEditor content={content} onChange={onChange} />,
  "layout-split": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-stack": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-feature": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-sidebar": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-quad": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-mosaic": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-triptych": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-trirow": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-banner": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-broadside": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-tower": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-pinboard": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-annotated": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-sixgrid": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-comparison": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-stepped": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-hero": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-dialogue": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-gallery": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-spotlight": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-flipcard": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
  "layout-resizable-grid": ({ cardType, content, onChange }) => <LayoutTemplateEditor cardType={cardType} content={content} onChange={onChange} />,
}

export function renderEditor({ cardType, content, onChange }: EditorShellProps): ReactElement | null {
  const renderer = EDITOR_RENDERERS[cardType]
  return renderer ? renderer({ cardType, content, onChange }) : null
}
