"use client"

import { useMemo } from "react"
import CodeMirror from "@uiw/react-codemirror"
import { EditorView } from "@codemirror/view"
import { css } from "@codemirror/lang-css"
import { html } from "@codemirror/lang-html"
import { javascript } from "@codemirror/lang-javascript"
import { json } from "@codemirror/lang-json"
import { markdown } from "@codemirror/lang-markdown"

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
  EditorView.theme({ "&": { fontSize: "16px" }, ".cm-content": { fontFamily: "var(--font-mono), monospace", paddingBlock: "12px" } }),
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
  return (
    <div className="overflow-hidden rounded-xl border border-input text-neutral-900 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
      <CodeMirror
        value={code}
        minHeight="14rem"
        extensions={extensions}
        editable={!readOnly}
        readOnly={readOnly}
        onChange={onChange}
        basicSetup={{ foldGutter: false, highlightActiveLine: !readOnly, lineNumbers: true }}
      />
    </div>
  )
}
