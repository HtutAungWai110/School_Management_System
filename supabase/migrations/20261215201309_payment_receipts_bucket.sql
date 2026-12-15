-- Private bucket for transaction screenshots uploaded by students.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment_receipts',
  'payment_receipts',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

-- Objects are stored as <student_id>/<payment_id>/<file>, so the first folder
-- is the owner. A student can only write and read inside their own folder;
-- admins can read every receipt for review.
create policy "Payment receipts: students upload their own"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'payment_receipts'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Payment receipts: students read their own"
on storage.objects for select to authenticated
using (
  bucket_id = 'payment_receipts'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Payment receipts: admins read all"
on storage.objects for select to authenticated
using (bucket_id = 'payment_receipts' and public.is_admin());
