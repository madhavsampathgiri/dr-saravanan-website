# Dr. Saravanan · public website

Public website for Dr. Saravanan's online consultations: Home, About, Consultations and an enquiry form.
Built with React + Vite + Tailwind, with Supabase for logins and data.

Three views: the public website, the patient portal (`#/patient`) and the doctor portal (`#/doctor`).
Until Supabase is connected, only the public website shows, exactly as before.

## Editing the content

All text, fees and settings are in **`src/content.ts`**. Anything left `null` or `[]` is hidden on the site,
so you can fill details in as they arrive (qualifications, registration, photo, bio, international fee).
Put the doctor's photo in `public/` and set `doctor.photo` to its file name.

## English / Tamil

Every screen has an English / தமிழ் switch and an "A+" larger-text button at the top; the choice is remembered.
The Tamil wording is in **`src/i18n/ta.ts`** (English on the left, Tamil on the right). If an English text has no
Tamil line, the English is shown. After changing any English text, run `npm run check:tamil` to list lines that
need Tamil. Open `#/tamil-check` on the site to read all of it side by side; the health, consent and profile
sections are marked for the doctor to check. Only the words on screen change: what patients type, and the
answers saved and copied to the doctor's Google Form, always stay in English.

## Making the enquiry form send email

1. Create a free form at https://formspree.io that forwards to the clinic's email.
2. Paste its endpoint into `enquiry.formEndpoint` in `src/content.ts` and set `enquiry.email`.

Until then the form shows "Online enquiries are still being set up".

## Patient and doctor portals (Supabase)

How it works: a visitor books a discovery call (`#/book`), which creates their patient login.
The doctor confirms them after the call; that opens the health questionnaire, report uploads
and consultation booking. The doctor opens bookable times each week on the availability grid.
Discovery call length and whether it is free are in `discoveryCall` in `src/content.ts`.

To connect a Supabase project (or set up a new one):

1. In the Supabase dashboard, open **SQL Editor**, paste all of `supabase/schema.sql` and run it.
2. **Authentication → URL Configuration**: set Site URL to the website address and add it to Redirect URLs.
3. **Authentication → Users → Add user**: create the doctor's login, then run the SQL at the bottom of `schema.sql`
   with the doctor's email to make it the doctor account.
4. **Project Settings → API**: copy the Project URL and the publishable (anon) key into `portal.supabaseUrl`
   and `portal.supabaseKey` in `src/content.ts` (or Vercel env vars `VITE_SUPABASE_URL` / `VITE_SUPABASE_KEY`).
   Never use the secret service_role key.
5. Emails: Supabase's built-in email only sends a few messages an hour. Before real patients, set up
   custom SMTP (Authentication → Emails → SMTP), or turn off "Confirm email" while testing.

`portal.testMode` shows a "use made-up details only" notice on every portal page. Leave it on until the
privacy notice and data-protection checks are done.

The clinic is emailed (through the Formspree form) when someone books, cancels, sends the questionnaire
or uploads reports. Those emails carry names and times only, never health details.

## Search engines

The site carries a `noindex` tag until `site.allowSearchEngines` is set to `true` in `src/content.ts`.
Turn it on once the details are final and the doctor has approved the wording.

## Deploying on Vercel

Import this repository at https://vercel.com/new. Vercel detects Vite automatically
(build command `npm run build`, output folder `dist`). Every push to `main` redeploys.
To use a domain later: Vercel project → Settings → Domains → Add.

## Running locally

```
npm install
npm run dev
```
