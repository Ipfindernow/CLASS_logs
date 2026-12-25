# ClassLog

A private digital school notebook: subjects → lessons → photos of your notes.
React, TypeScript, Tailwind CSS, Supabase (Auth, Postgres, Storage, Realtime), Lucide icons.

## Setup (about 10 minutes)

You need Node.js 22.12 or newer and a free [Supabase](https://supabase.com) account.

1. **Create a Supabase project.**
2. **Create the backend.** In the dashboard open *SQL Editor*, paste all of
   `supabase/migrations/001_init.sql` and click *Run*. This creates the tables, Row Level Security
   policies, the private `lesson-images` bucket, its policies, and enables Realtime.
3. **Add your keys.** `cp .env.example .env`, then fill in the Project URL and the **anon /
   publishable** key (*Project Settings → API*). Never use the `service_role` / secret key.
4. **Set the auth URLs** (*Authentication → URL Configuration*):
   - Site URL: `http://localhost:5173` (later, your live address)
   - Redirect URLs: `http://localhost:5173/**` (and `https://your-site.example/**`)
5. **Run it.**
   ```bash
   npm install
   npm run dev
   ```

## Emails: read this before inviting anyone

Supabase's built-in email sender only delivers to members of your own Supabase team and allows only a
few messages per hour. So sign-up confirmations and password resets will **not** reach other people.
Before real use, add an SMTP provider under *Authentication → Emails → SMTP Settings*
([guide](https://supabase.com/docs/guides/auth/auth-smtp)).
While trying the app alone, you can turn off *Confirm email* in the Email sign-in provider settings.

## Check privacy on your own project

With *Confirm email* off, run:

```bash
npm run test:security
```

It creates two users and checks that one cannot read, change or delete anything of the other's
(database and files), plus uploads, limits and cascading deletes. Afterwards delete the two test
users under *Authentication → Users*, and turn *Confirm email* back on.

## Put it online (so it works on your phone)

`npm run build` produces `dist/`. Deploy to Vercel or Netlify (config for both is included), set the
two `VITE_…` variables there, then add the live address to the auth URLs from step 4.
To try it on a phone first, run `npm run dev -- --host` and add `http://<computer-ip>:5173/**`
to the redirect URLs.

## How it works

```
src/
  api/          database and Storage calls
  context/      session, background upload queue
  hooks/        data fetching and caching, realtime sync
  components/   ui, layout, subjects, lessons, photos
  pages/        one file per screen
supabase/migrations/001_init.sql   schema, triggers, RLS, Storage policies
```

- **Tables:** `profiles`, `subjects`, `lessons`, `lesson_images`, plus `storage_cleanup`.
  `subjects.last_opened_at` powers "Recently opened".
- **Files:** `user_id/subject_id/lesson_id/<random>.jpg` in a private bucket, shown through
  temporary signed links.
- **Deleting:** a trigger queues the file paths of every deleted photo record (including cascades).
  The app removes them from Storage and retries on the next start if that fails.
- **Photo size:** large photos are resized to at most 2600 px before upload. The download button
  gives you this stored version, not the camera original. Limit: 10 MB after resizing.

## Known limits

- Needs an internet connection (no offline mode).
- iPhone HEIC files are not accepted as such; pick JPG, PNG or WEBP.
- Rotation in the photo viewer is for viewing only and is not saved.
- If the tab is closed in the split second between a file upload and saving its record, an unused
  file can remain in Storage.
- Deleting a user in the Supabase dashboard removes their records but not their files; delete the
  folder named after their user ID in the bucket too.

## MyClass (setup)

SQL Editor: paste all of `supabase/migrations/006_myclass_repair.sql` and click *Run*. It sets up
MyClass, or repairs an older or half-finished setup, without deleting data. Safe to run again.

## Scan with phone (setup)

1. SQL Editor: run `supabase/migrations/002_scanner.sql`, then `003_drafts.sql` (additive; keeps existing data).
2. Deploy the function (the phone has no login, so the function checks access itself):
   ```bash
   npx supabase login
   npx supabase functions deploy scan --no-verify-jwt --project-ref YOUR_PROJECT_REF
   ```
3. Run `npm install`, then deploy the site over HTTPS (for example Vercel) and open a lesson there.

Test on your phone: scan, take a few pages, rotate, crop, set categories, upload. Also check that
scanning a used or cancelled code shows an error.

## Phone scanning over your own Wi-Fi

`npm run dev` now serves HTTPS on your network. Open the `https://` address. The certificate is
self-signed, so accept the warning once on the computer and once on the phone
(Safari: Show Details → visit this website; Chrome: Advanced → Proceed).
On Windows, allow Node.js on *Private networks* when the firewall asks. Phone and computer must be
on the same Wi-Fi. Add `https://localhost:5173/**` to Supabase *Authentication → URL Configuration*.
If the QR shows the wrong network address, set `VITE_PUBLIC_URL=https://YOUR-IP:5173` in `.env`.
