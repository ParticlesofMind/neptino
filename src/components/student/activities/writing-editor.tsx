"use client"

import { useEffect, type ReactNode } from "react"
import { EditorContent, useEditor, useEditorState } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Placeholder from "@tiptap/extension-placeholder"
import { Bold, Heading2, Italic, List, ListOrdered } from "lucide-react"
import { RICH_TEXT_CLASS } from "../rich-text"

function Tool({ label, active, onClick, children }: { label: string; active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      // Keeps the text selected and the phone keyboard open.
      onPointerDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-primary ${active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
    >
      {children}
    </button>
  )
}

export default function WritingEditor({ html, placeholder, onChange }: { html: string; placeholder: string; onChange: (html: string) => void }) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ link: { openOnClick: false } }), Placeholder.configure({ placeholder })],
    content: html,
    editorProps: {
      attributes: {
        "aria-label": "Your writing",
        role: "textbox",
        "aria-multiline": "true",
        class: `${RICH_TEXT_CLASS} min-h-72 px-4 py-3 outline-none [&_.is-editor-empty:first-child]:before:pointer-events-none [&_.is-editor-empty:first-child]:before:float-left [&_.is-editor-empty:first-child]:before:h-0 [&_.is-editor-empty:first-child]:before:text-muted-foreground [&_.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]`,
      },
    },
    onUpdate: ({ editor: current }) => onChange(current.getHTML()),
  })
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current?.isActive("bold") ?? false,
      italic: current?.isActive("italic") ?? false,
      heading: current?.isActive("heading") ?? false,
      bullets: current?.isActive("bulletList") ?? false,
      numbers: current?.isActive("orderedList") ?? false,
    }),
  })

  // Follow a version that arrived from elsewhere, without disturbing typing.
  useEffect(() => {
    if (editor && !editor.isFocused && editor.getHTML() !== html) editor.commands.setContent(html, { emitUpdate: false })
  }, [editor, html])

  const run = () => editor?.chain().focus()
  return (
    <div className="rounded-xl border border-input bg-background focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
      <div role="toolbar" aria-label="Text style" className="flex flex-wrap border-b border-border p-1">
        <Tool label="Bold" active={active?.bold ?? false} onClick={() => run()?.toggleBold().run()}><Bold aria-hidden className="h-5 w-5" /></Tool>
        <Tool label="Italic" active={active?.italic ?? false} onClick={() => run()?.toggleItalic().run()}><Italic aria-hidden className="h-5 w-5" /></Tool>
        <Tool label="Heading" active={active?.heading ?? false} onClick={() => run()?.toggleHeading({ level: 2 }).run()}><Heading2 aria-hidden className="h-5 w-5" /></Tool>
        <Tool label="Bullet list" active={active?.bullets ?? false} onClick={() => run()?.toggleBulletList().run()}><List aria-hidden className="h-5 w-5" /></Tool>
        <Tool label="Numbered list" active={active?.numbers ?? false} onClick={() => run()?.toggleOrderedList().run()}><ListOrdered aria-hidden className="h-5 w-5" /></Tool>
      </div>
      <EditorContent editor={editor} />
    </div>
  )
}
