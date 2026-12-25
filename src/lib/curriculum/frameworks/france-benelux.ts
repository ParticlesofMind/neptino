import type { FrameworkRegion } from "./types"

export const FRANCE_BENELUX: FrameworkRegion = {
  region: "France, Belgium, Netherlands and Luxembourg",
  sources: [
    {
      place: "France",
      aliases: "French Éducation nationale bac",
      frameworks: [
        "École maternelle (Cycle 1)",
        "Cycle 2 (CP to CE2)",
        "Cycle 3 (CM1 to 6e)",
        "Cycle 4 (5e to 3e, Brevet)",
        "Lycée général (Baccalauréat général)",
        "Lycée technologique (Baccalauréat technologique)",
        "Lycée professionnel (CAP, Baccalauréat professionnel)",
        "Baccalauréat français international (BFI)",
      ],
    },
    {
      place: "Belgium — French Community",
      aliases: "Belgique Wallonie Bruxelles FWB Belgian",
      frameworks: [
        "Référentiels du tronc commun",
        "Upper Secondary (Référentiels de compétences terminales)",
      ],
    },
    {
      place: "Belgium — Flemish Community",
      aliases: "België Vlaanderen Flanders Belgian Dutch eindtermen",
      frameworks: [
        "Minimumdoelen (Primary Education)",
        "Minimumdoelen (Secondary Education)",
      ],
    },
    { place: "Belgium — German-speaking Community", aliases: "Belgien Ostbelgien Belgian", frameworks: ["Rahmenpläne"] },
    {
      place: "Netherlands",
      aliases: "Nederland Dutch Holland SLO",
      frameworks: [
        "Kerndoelen (Primary Education)",
        "Kerndoelen (Lower Secondary Education)",
        "Examenprogramma vmbo",
        "Examenprogramma havo",
        "Examenprogramma vwo",
        "Kwalificatiestructuur mbo (Vocational)",
      ],
    },
    {
      place: "Luxembourg",
      aliases: "Lëtzebuerg Luxemburg",
      frameworks: [
        "Plan d'études (Enseignement fondamental)",
        "Enseignement secondaire classique",
        "Enseignement secondaire général",
        "Formation professionnelle",
      ],
    },
    { place: "Monaco", aliases: "Monégasque", frameworks: ["French National Programmes (as applied in Monaco)"] },
  ],
}
