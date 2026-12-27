# Dr. Saravanan · public website

Public website for Dr. Saravanan's online consultations: Home, About, Consultations and an enquiry form.
Built with React + Vite + Tailwind. Phase 1 of the consultation portal (patient and doctor portals come later).

## Editing the content

All text, fees and settings are in **`src/content.ts`**. Anything left `null` or `[]` is hidden on the site,
so you can fill details in as they arrive (qualifications, registration, photo, bio, international fee).
Put the doctor's photo in `public/` and set `doctor.photo` to its file name.

## Making the enquiry form send email

1. Create a free form at https://formspree.io that forwards to the clinic's email.
2. Paste its endpoint into `enquiry.formEndpoint` in `src/content.ts` and set `enquiry.email`.

Until then the form shows "Online enquiries are still being set up".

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
