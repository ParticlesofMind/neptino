"use client"

import { useMemo } from "react"
import CodeMirror from "@uiw/react-codemirror"
import { EditorView } from "@codemirror/view"
import { css } from "@codemirror/lang-css"
import { html } from "@codemirror/lang-html"
import { javascript } from "@codemirror/lang-javascript"
import { json } from "@codemirror/lang-json"
import { markdown } from "@codemirror/lang-markdown"
import { useNight } from "@/lib/use-night"

const LANGUAGES = {
  javascript: () => javascript({ jsx: true }),
  typescript: () => javascript({ typescript: true }),
  html,
  css,
  json,
  markdown,
}

const BASE = [
  EditorView.lineWrapping,
  EditorView.contentAttributes.of({ "aria-label": "Your code" }),
  // 16px keeps iOS from zooming the page when the editor is tapped.
  EditorView.theme({ "&": { fontSize: "16px" }, ".cm-content": { fontFamily: "var(--font-mono), monospace", paddingBlock: "12px", caretColor: "var(--foreground)" },
    // The page's own paper and ink, also under the night theme.
    "&, & .cm-gutters": { backgroundColor: "transparent !important", color: "var(--foreground) !important" },
    "& .cm-gutters": { borderRight: "1px solid var(--border)", color: "var(--muted-foreground) !important" },
    "& .cm-activeLine, & .cm-activeLineGutter": { backgroundColor: "var(--surface) !important" },
  }),
]

export default function CodeBox({ code, language, readOnly, onChange }: {
  code: string
  language: string
  readOnly: boolean
  onChange: (code: string) => void
}) {
  const extensions = useMemo(() => {
    const load = LANGUAGES[language as keyof typeof LANGUAGES]
    return load ? [...BASE, load()] : BASE
  }, [language])
  const isNight = useNight()
  return (
    <div className="overflow-hidden rounded-[4px] border border-border focus-within:border-foreground">
      <CodeMirror
        value={code}
        minHeight="14rem"
        theme={isNight ? "dark" : "none"}
        extensions={extensions}
        editable={!readOnly}
        readOnly={readOnly}
        onChange={onChange}
        basicSetup={{ foldGutter: false, highlightActiveLine: !readOnly, lineNumbers: true }}
      />
    </div>
  )
}
