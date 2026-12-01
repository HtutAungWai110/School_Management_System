-- Whether the teacher has taken receipt of a turned-in submission. Defaulting
-- to false leaves every existing row unreceived until someone acts on it.
ALTER TABLE "public"."student_assignments"
  ADD COLUMN IF NOT EXISTS "received" boolean NOT NULL DEFAULT false;

-- Teachers could only SELECT submissions, so an UPDATE matched no row and the
-- mark-received action silently did nothing. The predicate is the same one the
-- select policy uses: the teacher owns the assignment.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'student_assignments'
      AND policyname = 'Teacher Update Policy'
  ) THEN
    CREATE POLICY "Teacher Update Policy" ON "public"."student_assignments"
      FOR UPDATE
      TO "authenticated"
      USING ((public.is_teacher() AND public.can_teacher_access_student_assignment(assignment_id)))
      WITH CHECK ((public.is_teacher() AND public.can_teacher_access_student_assignment(assignment_id)));
  END IF;
END
$$;
