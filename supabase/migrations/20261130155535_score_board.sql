-- The band a score falls into. Kept as its own enum so a stored row can never
-- say "merit" for a score of 85, and so the API can type it exactly.
CREATE TYPE "public"."credit_status" AS ENUM (
  'distinction',
  'merit',
  'pass',
  'failed'
);

CREATE TABLE "public"."score_board" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "module_id"  uuid                     NOT NULL,
  "teacher_id" uuid                     NOT NULL,
  "score"      numeric(5, 2)            NOT NULL,
  -- Derived, never written directly:
  --   80+          -> distinction
  --   60 to 79.99  -> merit
  --   40 to 59.99  -> pass
  --   below 40     -> failed
  "credit"     "public"."credit_status" NOT NULL GENERATED ALWAYS AS (
    CASE
      WHEN score >= 80 THEN 'distinction'::"public"."credit_status"
      WHEN score >= 60 THEN 'merit'::"public"."credit_status"
      WHEN score >= 40 THEN 'pass'::"public"."credit_status"
      ELSE 'failed'::"public"."credit_status"
    END
  ) STORED,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "score_board_pkey" PRIMARY KEY (id),
  CONSTRAINT "score_board_score_check" CHECK (score >= 0 AND score <= 100),
  CONSTRAINT "score_board_module_id_fkey"
    FOREIGN KEY (module_id) REFERENCES public.modules(id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT "score_board_teacher_id_fkey"
    FOREIGN KEY (teacher_id) REFERENCES public.profiles(id) ON UPDATE CASCADE ON DELETE CASCADE
);

ALTER TABLE "public"."score_board"
  ENABLE ROW LEVEL SECURITY;

-- Both columns are used by the policies and by joins; Postgres does not index
-- foreign keys on its own.
CREATE INDEX score_board_module_id_idx ON public.score_board USING btree (module_id);
CREATE INDEX score_board_teacher_id_idx ON public.score_board USING btree (teacher_id);

-- A teacher may only score a module they are assigned to. SECURITY DEFINER so
-- the check reads teacher_modules directly instead of inheriting its RLS, with
-- auth.uid() resolved inside the function.
CREATE OR REPLACE FUNCTION public.can_teacher_score_module (p_module_id uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.teacher_modules tm
    WHERE tm.module_id = p_module_id
      AND tm.teacher_id = (SELECT auth.uid())
  );
$function$;

REVOKE ALL ON FUNCTION "public"."can_teacher_score_module"(uuid) FROM PUBLIC, "anon";
GRANT EXECUTE ON FUNCTION "public"."can_teacher_score_module"(uuid) TO "authenticated", "service_role";

/* Admins may read the board, but are explicitly not allowed to give a score or
   change one: there is no INSERT, UPDATE or DELETE policy for them, and RLS is
   permissive only through the policies below. */

CREATE POLICY "Admin read policy" ON "public"."score_board"
  FOR SELECT
  TO "authenticated"
  USING (public.is_admin());

CREATE POLICY "Teacher read policy" ON "public"."score_board"
  FOR SELECT
  TO "authenticated"
  USING ((public.is_teacher() AND public.can_teacher_score_module(module_id)));

CREATE POLICY "Teacher insert policy" ON "public"."score_board"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((
    public.is_teacher()
    AND teacher_id = (SELECT auth.uid())
    AND public.can_teacher_score_module(module_id)
  ));

CREATE POLICY "Teacher update policy" ON "public"."score_board"
  FOR UPDATE
  TO "authenticated"
  USING ((
    public.is_teacher()
    AND teacher_id = (SELECT auth.uid())
    AND public.can_teacher_score_module(module_id)
  ))
  WITH CHECK ((
    public.is_teacher()
    AND teacher_id = (SELECT auth.uid())
    AND public.can_teacher_score_module(module_id)
  ));

CREATE POLICY "Teacher delete policy" ON "public"."score_board"
  FOR DELETE
  TO "authenticated"
  USING ((
    public.is_teacher()
    AND teacher_id = (SELECT auth.uid())
    AND public.can_teacher_score_module(module_id)
  ));

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "public"."score_board" TO "authenticated";
GRANT ALL ON TABLE "public"."score_board" TO "service_role";
REVOKE ALL ON TABLE "public"."score_board" FROM "anon";

-- Supabase's default privileges also hand authenticated TRUNCATE (which RLS
-- does not police) plus TRIGGER/REFERENCES. None of those are needed from the
-- API, so they are removed rather than left as unused surface.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE "public"."score_board" FROM "authenticated";

