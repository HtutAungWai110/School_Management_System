/** The `public.credit_status` enum. Derived from `score` in the database, so a
 *  stored row can never say "merit" for a score of 85. */
export type CreditStatus = "distinction" | "merit" | "pass" | "failed";

/** A `score_board` row. `score` is numeric and can arrive as a string from
 *  PostgREST, so callers normalise it before displaying. */
export type ScoreBoardRow = {
  id: string;
  student_id: string;
  module_id: string;
  teacher_id: string;
  score: number | string;
  credit: CreditStatus;
};

/** One student in a module's scoring list. */
export type ModuleScoreStudent = {
  id: string;
  full_name: string;
  email: string;
  score: number | null;
  credit: CreditStatus | null;
};

export type ModuleScoresResponse = {
  module: {
    id: string;
    code: string;
    title: string;
  };
  students: ModuleScoreStudent[];
};
