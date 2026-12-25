import type { FrameworkRegion } from "./types"

export const NORDICS: FrameworkRegion = {
  region: "Nordic countries",
  sources: [
    {
      place: "Denmark",
      aliases: "Danmark Danish folkeskole",
      frameworks: [
        "Fælles Mål (Folkeskole)",
        "Fagplaner (Folkeskole, from 2027/28)",
        "STX (General Upper Secondary)",
        "HHX (Commercial Upper Secondary)",
        "HTX (Technical Upper Secondary)",
        "HF (Higher Preparatory Examination)",
        "EUD (Vocational Education)",
      ],
    },
    {
      place: "Finland",
      aliases: "Suomi Finnish opetussuunnitelman perusteet",
      frameworks: [
        "National Core Curriculum for Early Childhood Education and Care",
        "National Core Curriculum for Pre-primary Education",
        "National Core Curriculum for Basic Education",
        "National Core Curriculum for General Upper Secondary Education",
        "National Vocational Qualification Requirements",
      ],
    },
    { place: "Finland — Åland", aliases: "Ahvenanmaa", frameworks: ["Åland Curriculum for Compulsory Education"] },
    {
      place: "Iceland",
      aliases: "Ísland Icelandic Aðalnámskrá",
      frameworks: [
        "National Curriculum Guide for Preschools",
        "National Curriculum Guide for Compulsory Schools",
        "National Curriculum Guide for Upper Secondary Schools",
      ],
    },
    {
      place: "Norway",
      aliases: "Norge Norwegian Kunnskapsløftet Fagfornyelsen",
      frameworks: [
        "Rammeplan for barnehagen (Kindergarten)",
        "LK20 (Primary and Lower Secondary)",
        "LK20 (Upper Secondary)",
        "LK20S (Sámi Curriculum)",
      ],
    },
    {
      place: "Sweden",
      aliases: "Sverige Swedish Skolverket läroplan gymnasiet",
      frameworks: [
        "Lpfö 18 (Preschool)",
        "Lgr22 (Compulsory School)",
        "Gy25 (Upper Secondary, subject grades)",
        "Gy11 (Upper Secondary, course grades)",
      ],
    },
  ],
}
