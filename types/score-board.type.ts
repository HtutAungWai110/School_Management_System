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

/** One enrolled module inside a batch's score board. Every module the student
 *  is enrolled in at the batch's levels appears, scored or not: `score` and
 *  `credit` stay null until a teacher publishes a number. */
export type BatchScoreModule = {
  id: string;
  code: string;
  title: string;
  score: number | null;
  credit: CreditStatus | null;
};

/** A batch student and every module they are enrolled in. */
export type BatchScoreStudent = {
  id: string;
  full_name: string;
  email: string;
  modules: BatchScoreModule[];
};

export type BatchScoresResponse = {
  students: BatchScoreStudent[];
};
