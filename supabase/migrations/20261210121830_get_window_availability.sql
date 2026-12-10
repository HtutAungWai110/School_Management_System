-- Cross-teacher availability for one day/time window.
--
-- RLS on timetables narrows a teacher to their own rows, which hides every
-- other room occupant (and the session being edited is excluded anyway, so the
-- list came back empty). This SECURITY DEFINER function reads across owners
-- after checking that the caller is signed in, and returns only what the
-- scheduling wizard needs.
create or replace function public.get_window_availability(
  p_day_of_week integer,
  p_start time,
  p_end time,
  p_teacher_id uuid default null,
  p_batch_id uuid default null,
  p_exclude_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_class_slots jsonb;
  v_teacher_conflict jsonb;
  v_batch_conflict jsonb;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_day_of_week is null or p_day_of_week < 1 or p_day_of_week > 7 then
    raise exception 'Day of week must be between 1 and 7';
  end if;

  if p_start is null or p_end is null or p_end <= p_start then
    raise exception 'End time must be after start time';
  end if;

  -- Strict overlap: a session ending exactly when this one starts is free.
  with overlapping as (
    select
      t.id,
      t.class_id,
      t.teacher_id,
      t.batch_id,
      t.day_of_week,
      t.start_time,
      t.end_time,
      (select jsonb_build_object('id', m.id, 'code', m.code, 'title', m.title)
         from modules m where m.id = t.module_id) as modules,
      (select jsonb_build_object('id', b.id, 'batch_name', b.batch_name)
         from batches b where b.id = t.batch_id) as batches,
      (select jsonb_build_object('id', p.id, 'full_name', p.full_name)
         from profiles p where p.id = t.teacher_id) as profiles
    from timetables t
    where t.day_of_week = p_day_of_week
      and t.status = 'ongoing'
      and t.start_time < p_end
      and t.end_time > p_start
      and (p_exclude_id is null or t.id <> p_exclude_id)
  )
  select
    coalesce(
      (select jsonb_agg(to_jsonb(o) order by o.start_time) from overlapping o),
      '[]'::jsonb
    ),
    (select to_jsonb(o) from overlapping o
      where p_teacher_id is not null and o.teacher_id = p_teacher_id
      order by o.start_time
      limit 1),
    (select to_jsonb(o) from overlapping o
      where p_batch_id is not null and o.batch_id = p_batch_id
      order by o.start_time
      limit 1)
  into v_class_slots, v_teacher_conflict, v_batch_conflict;

  return jsonb_build_object(
    'classSlots', v_class_slots,
    'teacherConflict', v_teacher_conflict,
    'batchConflict', v_batch_conflict
  );
end;
$function$;

revoke execute on function public.get_window_availability(integer, time, time, uuid, uuid, uuid) from public;
grant execute on function public.get_window_availability(integer, time, time, uuid, uuid, uuid) to authenticated;
