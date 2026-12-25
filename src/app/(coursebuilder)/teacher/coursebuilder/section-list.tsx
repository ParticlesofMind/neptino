import { Check, Lock } from "lucide-react"
import { type SectionId, getSections, getSetupSectionIds } from "./page-section-registry"

export interface SectionListProps {
  activeSection: SectionId
  setActiveSection: (id: SectionId) => void
  completedSetupSections: Record<string, boolean>
  setupSectionsLocked: boolean
  flashSectionId?: SectionId | null
}

/** Every setup section, grouped. Used in the desktop sidebar and in the phone sheet. */
export function SectionList({
  activeSection,
  setActiveSection,
  completedSetupSections,
  setupSectionsLocked,
  flashSectionId = null,
}: SectionListProps) {
  const requiredIds = getSetupSectionIds()

  return (
    <nav aria-label="Course setup" className="space-y-5">
      {getSections().map((group) => (
        <div key={group.heading}>
          <h3 className="mb-1 px-3 font-sans text-[13px] font-medium text-muted-foreground">{group.heading}</h3>
          <ul className="space-y-0.5">
            {group.items.map(({ id, label, icon: Icon }) => {
              const isActive = activeSection === id
              const isLocked = setupSectionsLocked && id !== "essentials"
              const isRequired = requiredIds.includes(id)
              const isDone = Boolean(completedSetupSections[id])
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => setActiveSection(id)}
                    disabled={isLocked}
                    aria-current={isActive ? "page" : undefined}
                    title={isLocked ? "Create the course first to open this section" : undefined}
                    className={`flex h-9 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left font-sans text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed pointer-coarse:h-11 pointer-coarse:text-[15px] ${
                      isActive
                        ? "bg-accent font-semibold text-accent-foreground"
                        : isLocked
                          ? "text-muted-foreground/70"
                          : "text-foreground hover:bg-muted"
                    } ${flashSectionId === id ? "animate-pulse" : ""}`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-accent-foreground" : "text-muted-foreground"}`} />
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    {isLocked ? (
                      <Lock aria-hidden className="h-3.5 w-3.5 shrink-0" />
                    ) : isRequired ? (
                      isDone ? (
                        <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check aria-hidden className="h-3 w-3" strokeWidth={3} />
                          <span className="sr-only">Complete</span>
                        </span>
                      ) : (
                        <span className="h-[18px] w-[18px] shrink-0 rounded-full border-[1.5px] border-input">
                          <span className="sr-only">Not complete</span>
                        </span>
                      )
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}
