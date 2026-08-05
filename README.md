# Keev — Step 1: Capture & Upload

This is the first working slice of Keev: upload a receipt image, it lands
in storage, a bare row is created in the database. No AI extraction yet —
that's step 2.

## Setup (about 15-20 minutes)

### 1. Create a free Supabase project
Go to https://supabase.com → New Project. Wait for it to finish provisioning.

### 2. Run the SQL setup script
In your Supabase project: SQL Editor → New query → paste the contents of
`supabase-setup.sql` from this folder → Run.

This creates the `receipts` table and the `receipts` storage bucket.

### 3. Get your API keys
Project Settings → API. You need:
- **Project URL**
- **service_role key** (NOT the anon key — this route runs server-side)

### 4. Set up your environment file
```
cp .env.local.example .env.local
```
Then fill in the two values you just copied.

### 5. Install dependencies and run
```
npm install
npm run dev
```

Open http://localhost:3000 — you should see the Keev upload page.

### 6. Test it
Upload any image. If it works, you'll see "Uploaded. Consider it Keeved."
and the image preview. Check your Supabase dashboard — Table Editor →
receipts — you should see a new row, and Storage → receipts bucket
should have the file.

## What's NOT built yet (on purpose)
- No AI extraction (merchant/category/deadline are all null right now)
- No auth (uploads use a placeholder "demo-user" — real auth comes later)
- No dashboard/list view of past receipts
- No reminders/notifications

Each of those is its own step from `keev-engineering-breakdown.md` —
build and test them one at a time rather than all at once.

## Next step
Once this is working end-to-end, we wire in the AI extraction call
(section 2 of the engineering breakdown) so uploading a real receipt
actually pulls out the merchant, date, and amount instead of leaving
them blank.
