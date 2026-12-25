import { CANADA_MEXICO } from "./canada-mexico"
import { EAST_ASIA } from "./east-asia"
import { FRANCE_BENELUX } from "./france-benelux"
import { GERMAN_SPEAKING_EUROPE } from "./german-speaking-europe"
import { INTERNATIONAL } from "./international"
import { NORDICS } from "./nordics"
import { APPROACHES, OTHER_COUNTRIES } from "./other"
import { SOUTHERN_EUROPE } from "./southern-europe"
import type { FrameworkOption, FrameworkRegion } from "./types"
import { UK_IRELAND } from "./uk-ireland"
import { UNITED_STATES } from "./united-states"

export type { FrameworkOption } from "./types"

const REGIONS: FrameworkRegion[] = [
  INTERNATIONAL,
  UNITED_STATES,
  CANADA_MEXICO,
  UK_IRELAND,
  FRANCE_BENELUX,
  GERMAN_SPEAKING_EUROPE,
  SOUTHERN_EUROPE,
  NORDICS,
  EAST_ASIA,
]

function regionOptions({ region, sources }: FrameworkRegion): FrameworkOption[] {
  return sources.flatMap(({ place, aliases = "", frameworks }) =>
    frameworks.map((name) => ({ value: `${place}: ${name}`, group: region, keywords: aliases })),
  )
}

function plainOptions(group: string, values: string[]): FrameworkOption[] {
  return values.map((value) => ({ value, group, keywords: "" }))
}

export const CURRICULAR_FRAMEWORKS: FrameworkOption[] = [
  ...REGIONS.flatMap(regionOptions),
  ...plainOptions("Other countries", OTHER_COUNTRIES),
  ...plainOptions("Approaches and other", APPROACHES),
]
