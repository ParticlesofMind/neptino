import type { FrameworkRegion } from "./types"

export const CANADA_MEXICO: FrameworkRegion = {
  region: "Canada and Mexico",
  sources: [
    {
      place: "Canada — Alberta",
      frameworks: [
        "Alberta Curriculum (Kindergarten to Grade 6)",
        "Programs of Study (Grades 7 to 12)",
      ],
    },
    {
      place: "Canada — British Columbia",
      aliases: "BC",
      frameworks: [
        "BC Curriculum (Kindergarten to Grade 9)",
        "BC Graduation Program (Grades 10 to 12)",
      ],
    },
    { place: "Canada — Manitoba", frameworks: ["Manitoba Curriculum"] },
    {
      place: "Canada — New Brunswick",
      frameworks: [
        "Anglophone Sector Curriculum",
        "Programmes d'études (Francophone Sector)",
      ],
    },
    { place: "Canada — Newfoundland and Labrador", aliases: "NL", frameworks: ["Provincial Curriculum"] },
    { place: "Canada — Northwest Territories", aliases: "NWT", frameworks: ["NWT Curriculum (adapted from British Columbia)"] },
    { place: "Canada — Nova Scotia", frameworks: ["Provincial Curriculum"] },
    { place: "Canada — Nunavut", aliases: "Inuit", frameworks: ["Nunavut Approved Curriculum"] },
    {
      place: "Canada — Ontario",
      aliases: "OSSD",
      frameworks: [
        "Kindergarten Program",
        "Ontario Curriculum (Elementary, Grades 1 to 8)",
        "Ontario Curriculum (Secondary, Grades 9 to 12)",
      ],
    },
    { place: "Canada — Prince Edward Island", aliases: "PEI", frameworks: ["Programs of Study"] },
    {
      place: "Canada — Québec",
      aliases: "QEP PFEQ Programme de formation de l'école québécoise CEGEP DEC DES",
      frameworks: [
        "Preschool Cycle Program",
        "Québec Education Program (Elementary)",
        "Québec Education Program (Secondary)",
        "College Programs (CEGEP)",
      ],
    },
    { place: "Canada — Saskatchewan", frameworks: ["Saskatchewan Curriculum"] },
    { place: "Canada — Yukon", frameworks: ["Yukon Curriculum (adapted from British Columbia)"] },
    {
      place: "Mexico",
      aliases: "México Mexican SEP preescolar primaria secundaria bachillerato",
      frameworks: [
        "Nueva Escuela Mexicana, Plan de Estudio 2022 (Basic Education)",
        "Marco Curricular Común (Upper Secondary)",
      ],
    },
  ],
}
