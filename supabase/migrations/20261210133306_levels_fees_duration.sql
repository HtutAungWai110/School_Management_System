-- Fees and duration for a course level.
-- Nullable rather than defaulting to 0: an unset fee is not the same as a free
-- one, and 0 is still a valid explicit value.
alter table public.levels
  add column tuition_fees numeric(12, 2),
  add column exam_fees numeric(10, 2),
  add column duration integer;

comment on column public.levels.tuition_fees is 'Tuition fee in MMK (Myanmar Kyat).';
comment on column public.levels.exam_fees is 'Exam fee in GBP (sterling pound).';
comment on column public.levels.duration is 'Level duration in months.';
