"use client"

import { useQuery } from "@tanstack/react-query"
import { SetupSection, useCourseSetting } from "@/components/coursebuilder"
import { AVAILABLE_MODELS, DEFAULT_MODEL, getModelInfo } from "@/lib/ollama/models"
import { SectionBody } from "./section-body"

const SPEED = { fast: "Fast", medium: "Medium speed", slow: "Slow, needs a strong computer" }

const read = (settings: Record<string, unknown>) => (settings.selected_llm_model as string | undefined) ?? DEFAULT_MODEL
const write = (model: string) => ({ selected_llm_model: model })

type AiStatus = { healthy: boolean; hosted: boolean }

/** 503 means no AI answered, which is a normal state here and not a failed request. */
async function fetchAiStatus(): Promise<AiStatus> {
  const response = await fetch("/api/ollama-health", { cache: "no-store" })
  return response.json() as Promise<AiStatus>
}

export function LLMSection({ courseId }: { courseId: string | null }) {
  const { value: selected, change } = useCourseSetting({ courseId, column: "generation_settings", read, write })
  const { data: status, isPending, isError } = useQuery({ queryKey: ["ai-status"], queryFn: fetchAiStatus, retry: false })
  const selectedName = selected ? getModelInfo(selected)?.name ?? selected : null

  return (
    <SetupSection title="AI model" description="The AI that drafts topics, objectives and tasks from your setup.">
      <SectionBody loading={!selected || isPending}>
        {status?.hosted ? (
          <p className="rounded-2xl bg-surface p-5 text-base leading-relaxed">Neptino&apos;s own AI is connected. There is nothing to choose here.</p>
        ) : (
          <>
            {!status?.healthy && (
              <div role="status" className="mb-6 rounded-2xl bg-surface p-5">
                <p className="text-base font-medium">{isError ? "We couldn't check the AI" : "No AI is connected yet"}</p>
                <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">You can write the whole curriculum yourself. If you run Neptino on your own computer, start Ollama to use one of these models.</p>
              </div>
            )}
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Model on your own computer</legend>
              <div className="divide-y divide-border">
                {AVAILABLE_MODELS.map((model) => (
                  <label key={model.name} htmlFor={`model-${model.name}`} className="flex min-h-14 cursor-pointer items-center gap-3 py-2.5">
                    <input type="radio" id={`model-${model.name}`} name="llm-model" checked={selectedName === model.name} onChange={() => change(model.name)} className="h-5 w-5 shrink-0 cursor-pointer accent-primary" />
                    <span className="min-w-0">
                      <span className="block text-base">{model.displayName}</span>
                      <span className="block text-[15px] text-muted-foreground">{SPEED[model.speed]}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}
      </SectionBody>
    </SetupSection>
  )
}
