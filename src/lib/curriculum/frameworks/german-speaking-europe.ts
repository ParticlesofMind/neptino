import type { FrameworkRegion } from "./types"

export const GERMAN_SPEAKING_EUROPE: FrameworkRegion = {
  region: "Germany, Austria, Switzerland and Liechtenstein",
  sources: [
    {
      place: "Germany",
      aliases: "Deutschland German Kultusministerkonferenz",
      frameworks: [
        "Bildungsstandards (KMK national standards)",
        "Abitur (Allgemeine Hochschulreife)",
        "Rahmenlehrpläne for Vocational Schools (KMK)",
      ],
    },
    { place: "Germany — Baden-Württemberg", aliases: "Deutschland", frameworks: ["Bildungspläne"] },
    { place: "Germany — Bavaria", aliases: "Bayern Deutschland", frameworks: ["LehrplanPLUS"] },
    { place: "Germany — Berlin", aliases: "Deutschland", frameworks: ["Rahmenlehrpläne"] },
    { place: "Germany — Brandenburg", aliases: "Deutschland", frameworks: ["Rahmenlehrpläne"] },
    { place: "Germany — Bremen", aliases: "Deutschland", frameworks: ["Bildungspläne"] },
    { place: "Germany — Hamburg", aliases: "Deutschland", frameworks: ["Bildungspläne"] },
    { place: "Germany — Hesse", aliases: "Hessen Deutschland", frameworks: ["Kerncurricula"] },
    { place: "Germany — Lower Saxony", aliases: "Niedersachsen Deutschland", frameworks: ["Kerncurricula"] },
    { place: "Germany — Mecklenburg-Western Pomerania", aliases: "Mecklenburg-Vorpommern Deutschland", frameworks: ["Rahmenpläne"] },
    { place: "Germany — North Rhine-Westphalia", aliases: "Nordrhein-Westfalen NRW Deutschland", frameworks: ["Kernlehrpläne"] },
    { place: "Germany — Rhineland-Palatinate", aliases: "Rheinland-Pfalz Deutschland", frameworks: ["Lehrpläne"] },
    { place: "Germany — Saarland", aliases: "Deutschland", frameworks: ["Lehrpläne"] },
    { place: "Germany — Saxony", aliases: "Sachsen Deutschland", frameworks: ["Lehrpläne"] },
    { place: "Germany — Saxony-Anhalt", aliases: "Sachsen-Anhalt Deutschland", frameworks: ["Lehrpläne und Rahmenrichtlinien"] },
    { place: "Germany — Schleswig-Holstein", aliases: "Deutschland", frameworks: ["Fachanforderungen"] },
    { place: "Germany — Thuringia", aliases: "Thüringen Deutschland", frameworks: ["Lehrpläne"] },
    {
      place: "Austria",
      aliases: "Österreich Austrian Matura Gymnasium",
      frameworks: [
        "Lehrplan der Volksschule (Primary)",
        "Lehrplan der Mittelschule (Lower Secondary)",
        "Lehrplan der AHS (Academic Secondary, Lower and Upper Level)",
        "Lehrplan der Polytechnischen Schule",
        "Lehrpläne der BMHS (Vocational Secondary)",
      ],
    },
    {
      place: "Switzerland",
      aliases: "Schweiz Suisse Svizzera Swiss LP21 PER Maturité Matura",
      frameworks: [
        "Lehrplan 21 (German-speaking cantons)",
        "Plan d'études romand (French-speaking cantons)",
        "Piano di studio (Ticino)",
        "Gymnasiale Maturität / Maturité gymnasiale",
        "Fachmittelschule / École de culture générale",
        "Berufsmaturität / Maturité professionnelle",
      ],
    },
    { place: "Liechtenstein", frameworks: ["Liechtensteiner Lehrplan (LiLe)"] },
  ],
}
