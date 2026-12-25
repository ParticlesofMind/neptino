import type { FrameworkRegion } from "./types"

export const INTERNATIONAL: FrameworkRegion = {
  region: "International programmes",
  sources: [
    {
      place: "IB (International Baccalaureate)",
      aliases: "PYP MYP DP CP",
      frameworks: [
        "Primary Years Programme (PYP)",
        "Middle Years Programme (MYP)",
        "Diploma Programme (DP)",
        "Career-related Programme (CP)",
      ],
    },
    {
      place: "Cambridge International",
      aliases: "CAIE CIE British",
      frameworks: [
        "Early Years",
        "Primary",
        "Lower Secondary",
        "IGCSE",
        "O Level",
        "AS and A Level",
        "AICE Diploma",
      ],
    },
    {
      place: "Pearson Edexcel",
      aliases: "British",
      frameworks: [
        "iPrimary",
        "iLowerSecondary",
        "International GCSE",
        "International AS and A Level",
      ],
    },
    {
      place: "OxfordAQA",
      aliases: "British",
      frameworks: [
        "International GCSE",
        "International AS and A Level",
      ],
    },
    {
      place: "International Curriculum Association",
      aliases: "Fieldwork",
      frameworks: [
        "International Early Years Curriculum (IEYC)",
        "International Primary Curriculum (IPC)",
        "International Middle Years Curriculum (IMYC)",
      ],
    },
    {
      place: "European Schools",
      aliases: "EB",
      frameworks: [
        "European Schools Curriculum",
        "European Baccalaureate",
      ],
    },
    {
      place: "Bilateral diplomas",
      frameworks: [
        "AbiBac (France and Germany)",
        "Bachibac (France and Spain)",
        "EsaBac (France and Italy)",
      ],
    },
    { place: "German Schools Abroad", aliases: "DIA Auslandsschulen", frameworks: ["Deutsches Internationales Abitur (DIA)"] },
    { place: "Council of Europe", aliases: "CEFR GER CECR languages A1 A2 B1 B2 C1 C2", frameworks: ["Common European Framework of Reference for Languages (CEFR)"] },
  ],
}
