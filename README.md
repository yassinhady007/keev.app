# Keev — Step 1 + 2: Capture, Upload & AI Extraction

Upload a receipt image → it's stored in Supabase → Claude reads it and
extracts merchant, date, amount, category, and (if stated) a return
deadline → all of that gets saved to the database and shown on screen.

## Setup (about 15-20 minutes)

### 1. Create a free Supabase project
Go to https://supabase.com → New Project. Wait for it to finish provisioning.

### 2. Run the SQL setup script
In your Supabase project: SQL Editor → New query → paste the contents of
`supabase-setup.sql` from this folder → Run.

This creates the `receipts` table and the `receipts` storage bucket.

### 3. Get your Supabase API keys
Project Settings → API. You need:
- **Project URL**
- **service_role key** (NOT the anon key — this route runs server-side)

### 3b. Get your Anthropic API key
- Go to console.anthropic.com → sign up (phone verification, no card needed)
- Settings → API Keys → Create Key
- Copy it — you won't be able to see it again after this screen

### 4. Set up your environment file
```
cp .env.local.example .env.local
```
Then fill in all three values you just copied (Supabase URL, Supabase
service role key, Anthropic API key).

### 5. Install dependencies and run
```
npm install
npm run dev
```

Open http://localhost:3000 — you should see the Keev upload page.

### 6. Test it
Upload a **real receipt screenshot** (not a random photo — you want to
see how it handles actual messy receipt formatting). You should see:
- "Uploaded. Consider it Keeved."
- The image preview
- A card showing Merchant, Item, Date, Amount, Category, Deadline, and
  Confidence — filled in by Claude reading the image

Check your Supabase dashboard — Table Editor → receipts — the new row
should have those same fields populated, not blank.

### If extraction seems wrong
This is expected to need tuning. Try a few different receipts and note
where it gets things wrong (wrong category, missed amount, etc.) — the
fix is almost always in the prompt in `lib/claude.ts`, not the plumbing
around it. Small, specific instructions in the prompt fix most issues.

## What's NOT built yet (on purpose)
- No auth (uploads use a placeholder "demo-user" — real auth comes later)
- No dashboard/list view of past receipts
- No merchant-policy lookup or fallback search for un-stated deadlines
  (only receipts that explicitly print a deadline get one right now —
  see section 3 of the engineering breakdown for that logic)
- No reminders/notifications

Each of those is its own step — build and test them one at a time
rather than all at once.

## Next step
Once extraction is working reliably on your real receipts, next up is
section 3: the deadline resolution engine (merchant policy database +
fallback search) for receipts that don't print a deadline themselves.
