import type { Level } from "@/types/module.type";
import type { Profile } from "@/types/profile.type";
import type { EnrollmentModule } from "@/types/enrollment.type";
import type { AssignmentStatus } from "@/types/assignment.type";
import type { CreditStatus } from "@/types/score-board.type";
import type { TimetableStatus } from "@/types/timetable.type";

export type BatchLevel = {
  id: string;
  level_id: string;
  batch_id: string;
  levels: Level;
};

export type BatchAssignmentProfile = Pick<Profile, "id" | "full_name" | "email" | "phone" | "avatar_url"> & {
  student_enrollments?: {
    id: string;
    level_id: string;
    modules: EnrollmentModule | null;
  }[];
};

export type BatchAssignment = {
  id: string;
  batch_id: string;
  student_id: string;
  assigned_at: string;
  profiles: BatchAssignmentProfile | null;
};

export type BatchTimetable = {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  status: TimetableStatus | null;
  modules: { id: string; code: string; title: string } | null;
  profiles: { id: string; full_name: string; email: string; avatar_url: string | null } | null;
  classes: { id: string; class_number: string | null; location: string | null } | null;
};

export type BatchStatus = "ongoing" | "completed";

export type BatchModule = {
  id: string;
  code: string;
  title: string;
};

export type BatchTeacherModule = {
  profiles: {
    id: string;
    full_name: string;
    email: string;
  } | null;
  modules: {
    id: string;
    code: string;
    title: string;
  } | null;
};

export type AssignmentTeacher = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
};

export type AssignmentStudent = {
  id: string;
  assignment_id: string;
  student_id: string;
  turned_in_at: string;
  file_path: string;
  file_name: string;
  /** Set by the teacher once they have taken receipt of the work. */
  received: boolean;
  /** Review outcome chosen by the teacher. */
  status: AssignmentStatus;
  /** Published module score for this student, joined from `score_board`. */
  score: number | null;
  /** Band derived from the score; null until a score exists. */
  credit: CreditStatus | null;
  profiles: AssignmentTeacher | null;
};

export type Assignment = {
  id: string;
  batch_id: string;
  module_id: string;
  teacher_id: string;
  created_at: string;
  deadline_at: string | null;
  modules: { id: string; code: string; title: string } | null;
  profiles: AssignmentTeacher | null;
  student_assignments: AssignmentStudent[];
};

export type Batch = {
  id: string;
  batch_name: string;
  created_at: string;
  status: BatchStatus | null;
  batch_level: BatchLevel[];
  batch_assignments: BatchAssignment[];
  timetables?: BatchTimetable[];
};

/** Summary row returned by GET /api/batches. Assignments are aggregated into
 *  `student_count` instead of being embedded as a full roster. */
export type BatchListItem = Pick<
  Batch,
  "id" | "batch_name" | "created_at" | "status" | "batch_level"
> & {
  student_count: number;
};

/** Minimal batch fields for pickers that only need an id and a label. */
export type BatchOption = Pick<Batch, "id" | "batch_name">;
