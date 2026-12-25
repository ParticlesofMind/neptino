import type { FrameworkRegion } from "./types"

export const UK_IRELAND: FrameworkRegion = {
  region: "United Kingdom and Ireland",
  sources: [
    {
      place: "United Kingdom — England",
      aliases: "UK British English KS1 KS2 KS3 KS4 DfE",
      frameworks: [
        "Early Years Foundation Stage (EYFS)",
        "National Curriculum (Key Stages 1 and 2)",
        "National Curriculum (Key Stages 3 and 4)",
        "GCSE",
        "AS and A Level",
        "T Levels",
        "BTEC Nationals",
      ],
    },
    {
      place: "United Kingdom — Scotland",
      aliases: "UK British Scottish SQA CfE",
      frameworks: [
        "Curriculum for Excellence (Early Level to S3)",
        "National Qualifications (National 1 to 5)",
        "Higher and Advanced Higher",
      ],
    },
    {
      place: "United Kingdom — Wales",
      aliases: "UK British Welsh WJEC CBAC Cymru",
      frameworks: [
        "Curriculum for Wales (Ages 3 to 16)",
        "GCSE (Wales)",
        "AS and A Level (Wales)",
        "Advanced Skills Baccalaureate Wales",
      ],
    },
    {
      place: "United Kingdom — Northern Ireland",
      aliases: "UK British NI",
      frameworks: [
        "Northern Ireland Curriculum (Foundation Stage to Key Stage 4)",
        "GCSE (CCEA)",
        "AS and A Level (CCEA)",
      ],
    },
    {
      place: "Ireland",
      aliases: "Irish Éire NCCA LCA LCVP TY",
      frameworks: [
        "Aistear (Early Childhood)",
        "Primary Curriculum",
        "Junior Cycle",
        "Transition Year",
        "Leaving Certificate",
        "Leaving Certificate Applied",
      ],
    },
  ],
}
