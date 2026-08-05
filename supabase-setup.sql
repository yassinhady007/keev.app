-- Run this in your Supabase project's SQL Editor before starting the app.
-- This sets up just what step 1 (upload) needs. The rest of the schema
-- from keev-engineering-breakdown.md (merchant_policies, reminders,
-- extra receipt columns) gets added in later steps.

create table if not exists receipts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  image_url text not null,
  merchant text,
  category text,
  item_description text,
  purchase_date date,
  amount numeric,
  deadline_date date,
  deadline_source text,
  confidence text,
  created_at timestamptz default now()
);

-- Create the storage bucket for receipt images.
-- (You can also do this from the Supabase dashboard: Storage → New bucket → "receipts" → Public)
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', true)
on conflict (id) do nothing;
