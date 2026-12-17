# Assignments

## Lists and panels

`AssignmentsPanel` is shared by the admin batch page, the admin assignments
list, the teacher assignments list, and the teacher assignment detail route.
It takes either a `batchId` (batch endpoint) or an `endpoint` URL, fetches with
`useAssignmentsData`, and renders one expandable section per assignment with the
submissions inside.

Deep links (`?id=`, `?submissionId=`, `?student_id=`) narrow the API response
and auto-expand the linked assignment. `student_id` also scrolls to and
highlights that student's submission row.

## Submission table

Each row shows the student, file, turned-in time, received flag, review status
(`inreview`, `accepted`, `turneddown`), and the **published module score**.

The score is not stored on the submission: `score_board` is keyed by
`(student_id, module_id)`. The assignment services join it on after fetching
(`attachSubmissionScores` in `services/assignments/services.ts`) and attach
`score` and `credit` to every submission. A score lookup failure only drops the
scores, never the submissions.

The review menu (teacher endpoints only) can accept or turn down a submission
and open the score dialog, prefilled with the current score. Saving a score
revalidates the page so the new score and band appear immediately.

## Creation

Assignments are created from a timetable session's actions on the batch detail
page (`BatchTimetable` → `AssignmentCreatePanel` → `POST
/api/batches/[id]/assignments`). After the row is saved, the students enrolled
in that module within the batch and the module's teacher are notified; a
notification failure never fails the creation.

## Submission notifications

Turning work in notifies the teacher and admins. The teacher link opens
`/teacher/dashboard/assignments/<assignmentId>?student_id=<studentId>`; the
admin link keeps the list with `?id=&submissionId=`.
