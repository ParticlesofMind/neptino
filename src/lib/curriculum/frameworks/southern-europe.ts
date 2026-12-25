import type { FrameworkRegion } from "./types"

export const SOUTHERN_EUROPE: FrameworkRegion = {
  region: "Southern Europe",
  sources: [
    {
      place: "Spain",
      aliases: "España Spanish LOMLOE currículo",
      frameworks: [
        "Educación Infantil (LOMLOE)",
        "Educación Primaria (LOMLOE)",
        "Educación Secundaria Obligatoria, ESO (LOMLOE)",
        "Bachillerato (LOMLOE)",
        "Formación Profesional",
      ],
    },
    { place: "Spain — Andalusia", aliases: "Andalucía España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Aragon", aliases: "Aragón España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Asturias", aliases: "España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Balearic Islands", aliases: "Illes Balears Islas Baleares España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Basque Country", aliases: "País Vasco Euskadi España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Canary Islands", aliases: "Canarias España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Cantabria", aliases: "España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Castile and León", aliases: "Castilla y León España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Castilla-La Mancha", aliases: "España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Catalonia", aliases: "Catalunya Cataluña España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Ceuta and Melilla", aliases: "España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Extremadura", aliases: "España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Galicia", aliases: "España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — La Rioja", aliases: "España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Madrid", aliases: "España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Murcia", aliases: "España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Navarre", aliases: "Navarra España currículo", frameworks: ["Regional Curriculum"] },
    { place: "Spain — Valencian Community", aliases: "Comunitat Valenciana España currículo", frameworks: ["Regional Curriculum"] },
    {
      place: "Portugal",
      aliases: "Portuguese",
      frameworks: [
        "Orientações Curriculares para a Educação Pré-Escolar",
        "Aprendizagens Essenciais (Ensino Básico)",
        "Aprendizagens Essenciais (Ensino Secundário)",
        "Cursos Profissionais",
      ],
    },
    {
      place: "Italy",
      aliases: "Italia Italian maturità",
      frameworks: [
        "Indicazioni nazionali (Infanzia e primo ciclo)",
        "Indicazioni nazionali (Licei)",
        "Linee guida (Istituti tecnici)",
        "Linee guida (Istituti professionali)",
      ],
    },
    { place: "Italy — Trento", aliases: "Trentino", frameworks: ["Piani di studio provinciali"] },
    { place: "Italy — South Tyrol", aliases: "Alto Adige Südtirol Bolzano Bozen", frameworks: ["Indicazioni provinciali / Rahmenrichtlinien"] },
    {
      place: "Greece",
      aliases: "Elláda Ελλάδα Greek",
      frameworks: [
        "National Curriculum (Primary and Gymnasio)",
        "National Curriculum (General Lykeio)",
        "National Curriculum (Vocational Lykeio, EPAL)",
      ],
    },
    { place: "Cyprus", aliases: "Κύπρος Cypriot", frameworks: ["National Curriculum"] },
    {
      place: "Malta",
      aliases: "Maltese MATSEC",
      frameworks: [
        "National Curriculum Framework and Learning Outcomes Framework",
        "Secondary Education Certificate (SEC)",
        "Matriculation Certificate",
      ],
    },
    { place: "Andorra", frameworks: ["Andorran Education System Curriculum"] },
    { place: "San Marino", frameworks: ["Indicazioni curricolari"] },
  ],
}
