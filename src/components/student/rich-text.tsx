"use client"

import { createElement, Fragment, useMemo, type ReactNode } from "react"

export const RICH_TEXT_CLASS =
  "leading-[1.55] pages:[&_p]:my-3! [text-wrap:pretty] [overflow-wrap:anywhere] [&_a]:underline [&_a]:decoration-border [&_a]:underline-offset-4 hover:[&_a]:decoration-foreground [&_blockquote]:my-6 [&_blockquote]:border-l-2 [&_blockquote]:border-foreground [&_blockquote]:pl-4 [&_blockquote]:text-[1.15em] [&_blockquote]:leading-[1.4] [&_h1]:mb-3 [&_h1]:mt-8 [&_h1]:text-[1.6em] [&_h1]:font-semibold [&_h2]:mb-3 [&_h2]:mt-8 [&_h2]:text-[1.35em] [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-6 [&_h3]:text-[1.15em] [&_h3]:font-semibold [&_h4]:mb-2 [&_h4]:mt-5 [&_h4]:font-semibold [&_li]:my-2 [&_li]:pl-1 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-[4px] [&_pre]:bg-surface [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-[0.8em] [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6 [&>:first-child]:mt-0 [&>:last-child]:mb-0"

const TAGS = new Set(["p", "h1", "h2", "h3", "h4", "ul", "ol", "li", "strong", "b", "em", "i", "u", "s", "br", "blockquote", "code", "pre", "sub", "sup", "hr"])
const DROPPED = new Set(["script", "style", "template", "iframe", "object", "svg", "math"])
const SAFE_LINK = /^(https?:|mailto:)/i

function toReact(node: Node, key: number): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent
  if (!(node instanceof Element)) return null
  const tag = node.tagName.toLowerCase()
  if (DROPPED.has(tag)) return null
  const children = [...node.childNodes].map(toReact)
  if (tag === "br" || tag === "hr") return createElement(tag, { key })
  if (TAGS.has(tag)) return createElement(tag, { key }, ...children)
  const href = node.getAttribute("href")
  if (tag === "a" && href && SAFE_LINK.test(href)) {
    return <a key={key} href={href} target="_blank" rel="noreferrer noopener">{children}</a>
  }
  return <Fragment key={key}>{children}</Fragment>
}

/**
 * Formatted text written by someone else. Only known tags are rebuilt, without
 * their attributes, so nothing in it can run on the reader's page.
 */
export function RichText({ html }: { html: string }) {
  const content = useMemo(() => {
    if (typeof DOMParser === "undefined") return null
    return [...new DOMParser().parseFromString(html, "text/html").body.childNodes].map(toReact)
  }, [html])
  return <div className={RICH_TEXT_CLASS}>{content}</div>
}
