"use client"

import { Fragment, useState, useRef, useEffect } from "react"
import { ChevronDown, Search } from "lucide-react"

export interface SearchableOption {
  value: string
  /** Heading shown above the first option of each run with the same group. */
  group?: string
  /** Extra text that search matches but the list does not show. */
  keywords?: string
}

/** Lower-cases and strips accents, so "quebec" finds "Québec". */
function normalizeForSearch(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
}

/** Keeps the options that contain every word of the query, in any order. */
export function filterOptions(options: SearchableOption[], query: string): SearchableOption[] {
  const words = normalizeForSearch(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return options
  return options.filter(({ value, group = "", keywords = "" }) => {
    const text = normalizeForSearch(`${value} ${group} ${keywords}`)
    return words.every((word) => text.includes(word))
  })
}

interface SearchableSelectProps {
  value: string
  onChange: (value: string) => void
  options: (string | SearchableOption)[]
  placeholder?: string
  disabled?: boolean
  searchThreshold?: number // Show search when options exceed this number (default: 8)
}

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Select...",
  disabled = false,
  searchThreshold = 8,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const showSearch = options.length > searchThreshold

  const filteredOptions = filterOptions(
    options.map((opt) => (typeof opt === "string" ? { value: opt } : opt)),
    searchQuery,
  )

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        setSearchQuery("")
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  useEffect(() => {
    if (isOpen && showSearch && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [isOpen, showSearch])

  const handleSelect = (option: string) => {
    onChange(option)
    setIsOpen(false)
    setSearchQuery("")
  }

  const displayValue = value || placeholder

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted/40 focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className={`text-left ${value ? "text-foreground" : "text-muted-foreground"}`}>{displayValue}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-background border border-border rounded-md shadow-lg max-h-80 overflow-hidden">
          {showSearch && (
            <div className="p-2 border-b border-border bg-muted/50">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search..."
                  className="w-full rounded-md border border-border bg-background py-2 pl-9 pr-3 text-sm focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15"
                />
              </div>
            </div>
          )}

          <div className="overflow-y-auto max-h-64">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-6 text-center text-sm text-muted-foreground">No results found</div>
            ) : (
              filteredOptions.map((option, index) => (
                <Fragment key={option.value}>
                  {option.group && option.group !== filteredOptions[index - 1]?.group && (
                    <div className="px-3 pb-1 pt-3 text-xs font-semibold text-muted-foreground">{option.group}</div>
                  )}
                  <button
                    type="button"
                    onClick={() => handleSelect(option.value)}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-accent transition-colors ${
                      value === option.value ? "bg-accent text-primary font-medium" : "text-foreground"
                    }`}
                  >
                    {option.value}
                  </button>
                </Fragment>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
