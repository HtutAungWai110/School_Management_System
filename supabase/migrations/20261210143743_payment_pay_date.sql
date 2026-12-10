-- Due date for each payment-plan instalment.
-- Nullable for plans recorded before this column existed.
alter table public.payments
  add column pay_date date;
