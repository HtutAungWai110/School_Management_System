-- Scores belong to a student, not to a module. The table was created without
-- that column, so every row was effectively a module-wide score.
ALTER TABLE "public"."score_board"
  ADD COLUMN "student_id" uuid NOT NULL;

ALTER TABLE "public"."score_board"
  ADD CONSTRAINT "score_board_student_id_fkey"
    FOREIGN KEY (student_id) REFERENCES public.profiles(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- One score per student per module. The unique index is also what makes the
-- teacher's upsert deterministic instead of silently writing duplicates, and
-- its leading column already serves per-student lookups.
CREATE UNIQUE INDEX score_board_student_module_key
  ON public.score_board USING btree (student_id, module_id);

-- A student may read only their own scores. Admins keep the read-only policy
-- from the previous migration; they still have no write policy, so they cannot
-- give or change a score.
CREATE POLICY "Student read policy" ON "public"."score_board"
  FOR SELECT
  TO "authenticated"
  USING ((public.is_student() AND student_id = (SELECT auth.uid())));

-- A teacher may only touch a student they actually teach in this module. The
-- helper joins timetables to batch_assignments, so being assigned the module
-- alone is not enough to score someone outside their classes.
DROP POLICY IF EXISTS "Teacher insert policy" ON "public"."score_board";
CREATE POLICY "Teacher insert policy" ON "public"."score_board"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((
    public.is_teacher()
    AND teacher_id = (SELECT auth.uid())
    AND public.can_teacher_score_module(module_id)
    AND public.can_teacher_access_student_enrollment(student_id, module_id)
  ));

DROP POLICY IF EXISTS "Teacher update policy" ON "public"."score_board";
CREATE POLICY "Teacher update policy" ON "public"."score_board"
  FOR UPDATE
  TO "authenticated"
  USING ((
    public.is_teacher()
    AND public.can_teacher_score_module(module_id)
    AND public.can_teacher_access_student_enrollment(student_id, module_id)
  ))
  WITH CHECK ((
    public.is_teacher()
    AND teacher_id = (SELECT auth.uid())
    AND public.can_teacher_score_module(module_id)
    AND public.can_teacher_access_student_enrollment(student_id, module_id)
  ));

DROP POLICY IF EXISTS "Teacher delete policy" ON "public"."score_board";
CREATE POLICY "Teacher delete policy" ON "public"."score_board"
  FOR DELETE
  TO "authenticated"
  USING ((
    public.is_teacher()
    AND public.can_teacher_score_module(module_id)
    AND public.can_teacher_access_student_enrollment(student_id, module_id)
  ));
