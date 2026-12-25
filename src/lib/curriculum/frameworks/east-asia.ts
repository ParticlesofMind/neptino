import type { FrameworkRegion } from "./types"

export const EAST_ASIA: FrameworkRegion = {
  region: "Japan, South Korea, Singapore and Taiwan",
  sources: [
    {
      place: "Japan",
      aliases: "MEXT gakushu shido yoryo 日本 学習指導要領 Japanese",
      frameworks: [
        "Course of Study for Kindergarten",
        "Course of Study for Elementary School",
        "Course of Study for Lower Secondary School",
        "Course of Study for Upper Secondary School (General)",
        "Course of Study for Upper Secondary School (Specialized and Integrated)",
        "Course of Study for Special Needs Education",
      ],
    },
    {
      place: "South Korea",
      aliases: "Korean 한국 대한민국 교육과정 누리과정",
      frameworks: [
        "Nuri Curriculum (Ages 3-5)",
        "2022 Revised National Curriculum (Elementary School)",
        "2022 Revised National Curriculum (Middle School)",
        "2022 Revised National Curriculum (High School)",
        "2022 Revised National Curriculum (Special Education)",
        "2015 Revised National Curriculum",
      ],
    },
    {
      place: "Singapore",
      aliases: "MOE SEAB FSBB Singaporean",
      frameworks: [
        "Nurturing Early Learners (NEL) Framework",
        "Primary Syllabuses (PSLE)",
        "Secondary Syllabuses G1 (Full Subject-Based Banding)",
        "Secondary Syllabuses G2 (Full Subject-Based Banding)",
        "Secondary Syllabuses G3 (Full Subject-Based Banding)",
        "Singapore-Cambridge Secondary Education Certificate (SEC, from 2027)",
        "Singapore-Cambridge GCE O-Level",
        "Singapore-Cambridge GCE N(A)-Level",
        "Singapore-Cambridge GCE N(T)-Level",
        "Singapore-Cambridge GCE A-Level (H1, H2, H3)",
        "Integrated Programme (IP)",
      ],
    },
    {
      place: "Taiwan",
      aliases: "Taiwanese 108 curriculum 臺灣 台灣 十二年國教 課綱",
      frameworks: [
        "Preschool Curriculum Framework",
        "12-Year Basic Education Curriculum Guidelines (Elementary School)",
        "12-Year Basic Education Curriculum Guidelines (Junior High School)",
        "12-Year Basic Education Curriculum Guidelines (General Senior High School)",
        "12-Year Basic Education Curriculum Guidelines (Vocational Senior High School)",
        "12-Year Basic Education Curriculum Guidelines (Comprehensive Senior High School)",
        "12-Year Basic Education Curriculum Guidelines (Specialized Senior High School)",
      ],
    },
  ],
}
