CREATE TYPE "public"."assignment_status" AS ENUM (
  'inreview',
  'accepted',
  'turneddown'
);

-- Existing submissions start in review, which is also the state a fresh turn-in
-- gets. Accepting or turning down is an explicit teacher action.
ALTER TABLE "public"."student_assignments"
  ADD COLUMN "status" "public"."assignment_status" NOT NULL DEFAULT 'inreview'::"public"."assignment_status";
