-- Tracks the invoice email for each payment-plan instalment, so a retried or
-- duplicated job does not send the same bill twice.
alter table public.payments
  add column invoice_sent boolean not null default false,
  add column invoice_sent_date timestamptz;
