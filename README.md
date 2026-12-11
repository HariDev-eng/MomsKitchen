# Amma's Kitchen

A mobile-first meal ledger for a small home hotel. Built with Next.js, TypeScript and Supabase.

## Features

- Separate admin and student login.
- Students browse/search dishes, choose quantities, see the cost of their current selection, and submit meal entries.
- Students can view their own complete meal history, statuses, payment history and outstanding balance. They cannot access another student’s records.
- Admin sees pending entries grouped by student, date and meal period, with dish image, quantity, unit price and total.
- Meal period and price snapshot are set by a PostgreSQL trigger, not trusted from the browser.
- Meal periods use `Asia/Kolkata`: morning 05:00–10:59, afternoon 11:00–15:59, night 16:00–04:59.
- Admin manages dishes/prices, reviews meals, sees date-wise reports and all student ledgers, and records weekly/monthly payments.
- RLS policies protect the database even if someone bypasses the UI.

## 1. Create Supabase project

1. Create a project at https://supabase.com.
2. Open **SQL Editor** and run the complete `supabase/schema.sql`.
3. In **Project Settings → API**, copy Project URL and anon/public key.
4. Copy `.env.local.example` to `.env.local` and fill those two values.

Never put a Supabase `service_role` key in this frontend project.

## 2. Apply the account-history migration\n\nAfter the original schema is installed, run `supabase/migrations/20261211_student_history_and_payments.sql` in Supabase SQL Editor. This enables private student history and student-readable own payment records. Existing username setup and student account assignments should remain in place.\n\n## 3. Create admin and student accounts

In Supabase Dashboard → Authentication → Users, create the admin and 13 student users. Use a unique email/password for each account. The database trigger automatically creates their `profiles` row with role `student`.

After creating the admin user:
1. Open Authentication → Users and copy the admin user's UUID.
2. Run in SQL Editor:

```sql
update public.profiles
set role = 'admin', full_name = 'Amma'
where id = 'PASTE_ADMIN_USER_UUID_HERE';
```

Set each student's display name if needed:

```sql
update public.profiles
set full_name = 'Student Name'
where id = 'STUDENT_AUTH_USER_UUID_HERE';
```

For a small first deployment, create accounts manually in the Supabase dashboard. Do not add public signup: the 13 students should receive accounts created by the admin.

## 4. Run locally

```bash
npm install
cp .env.local.example .env.local
# Edit .env.local
npm run dev
```

Open http://localhost:3000.

## 5. Add dish images

The `dish-images` storage bucket is created by the SQL script. In Supabase → Storage → dish-images:
1. Upload a JPG/PNG/WebP image (max 5 MB).
2. Open the uploaded file and copy its public URL.
3. In the admin app → Menu & dishes, paste that URL when adding the dish.

Use photos you own or have permission to use.

## 6. Deploy to Vercel

1. Push this folder to a private GitHub repository.
2. Import that repository into https://vercel.com.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel Project → Settings → Environment Variables.
4. Deploy. Add the deployed domain to Supabase Authentication → URL Configuration → Site URL and Redirect URLs.

## Important first-launch checklist

- Confirm admin role is correct before sharing the app.
- Create only the intended student accounts; disable public signups in Supabase Auth settings.
- Test with two student accounts: confirm one cannot see the other's data.
- Test a pending entry, then verify it as admin; confirm it disappears from the student's pending view.
- Test a price change: old meal entries must retain their old unit price.
- Check the database timezone calculation against the actual IST meal cutoff.
- Keep the Supabase project URL and anon key in environment variables. The anon key is designed to be public; RLS is the security boundary.
- This MVP does not yet automatically generate a bill from all verified entries. Admin reviews verified consumption and enters the bill total manually. A future enhancement can automate period-based bill generation and reconciliation.

## Database design notes

- `profiles`: Auth user metadata and role.
- `dishes`: menu and current admin-set price.
- `meal_entries`: immutable snapshot of dish name/image/price, quantity, period and status.
- `bills`: admin-created weekly/monthly bill.
- `payments`: payment receipts recorded by Amma; students can read only their own receipts.

## Limitations to know

- The current student screen intentionally does not show historical verified meals or balances.
- The admin bill form is manual; it does not yet calculate a weekly/monthly bill from a date range.
- Dish image upload currently uses Supabase Storage dashboard, then the public URL is pasted into the app. In-app upload can be added next.
- Amma records cash payments when received. The app calculates the outstanding balance from verified meals minus recorded payments; it does not process online payments.
- No service-role secret is used in browser code.
