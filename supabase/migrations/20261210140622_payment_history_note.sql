-- Free-text note an admin can attach to a recorded payment.
alter table public.payment_histories
  add column additional_note text default null;
