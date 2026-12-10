-- The 30/30/45 plan is 105% of tuition (the 5% increase baked into the split);
-- the enum was first created with the earlier 30/30/40 shorthand.
alter type public.payment_plan_type rename value '30/30/40' to '30/30/45';
