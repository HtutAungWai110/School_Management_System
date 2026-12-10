export type Level = {
  id: string
  description: string
  created_at: string
  /** Tuition fee in MMK (Myanmar Kyat). */
  tuition_fees: number | null
  /** Exam fee in GBP (sterling pound). */
  exam_fees: number | null
  /** Level duration in months. */
  duration: number | null
  modules_level: {
    required: string
    modules: Module
  }[]
}

export type ModuleLevel = {
  required: string
  levels: Level
}

export type Module = {
  id: string
  code: string
  title: string
  modules_level: ModuleLevel[]
}
