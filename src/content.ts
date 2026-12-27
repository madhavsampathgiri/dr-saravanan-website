/**
 * ALL WEBSITE TEXT AND SETTINGS LIVE HERE.
 *
 * Anything left as null or [] is simply not shown on the site, so the site
 * can go live before every detail is ready. Fill a field in and rebuild to
 * make it appear. Nothing here is invented: replace the draft wording with
 * Dr. Saravanan's own before launch.
 */

export const site = {
  /** Shown in the header, browser tab and search results. */
  name: "Dr. Saravanan",
  tagline: "Online consultations by appointment",

  /** e.g. "https://drsaravanan.in" — used for search/sharing tags. */
  url: null as string | null,

  /** Set to true only once the doctor has approved the site for search engines. */
  allowSearchEngines: false,
};

export const doctor = {
  name: "Dr. Saravanan",
  /** e.g. "MBBS, MD (General Medicine)" */
  qualificationsLine: null as string | null,
  /** e.g. "Reg. No. 12345, Tamil Nadu Medical Council" */
  registration: null as string | null,
  /** Put the photo file in the /public folder and give its name, e.g. "doctor.jpg". */
  photo: null as string | null,
  /** Introduction paragraphs, in the doctor's own words. */
  intro: [] as string[],
  /** e.g. { degree: "MBBS", institution: "Madras Medical College", year: "2005" } */
  education: [] as { degree: string; institution: string; year?: string }[],
  memberships: [] as string[],
};

export const consultation = {
  durationMinutes: 30,
  mode: "online",
  /** Short intro sentence shown on Home. */
  summary:
    "Individual medical consultations that start from your history, your reports and your daily routine. Consultations are 30 minutes and take place online.",
  approach: [
    { title: "History first", text: "Each consultation begins with your health questionnaire, past history and current medication." },
    { title: "Reports reviewed in advance", text: "Reports you share before the appointment are read beforehand." },
    { title: "Clear next steps", text: "You leave with a written summary of the advice given and any tests suggested." },
  ],
  /** DRAFT list carried over from the first mockup: confirm with the doctor. */
  areas: [
    { name: "Type 2 diabetes", text: null as string | null },
    { name: "Blood pressure", text: null },
    { name: "Weight management", text: null },
    { name: "PCOS / PCOD", text: null },
    { name: "Thyroid conditions", text: null },
    { name: "Digestive health", text: null },
    { name: "Lifestyle-related conditions", text: null },
  ],
};

export const fees = {
  domestic: { consultation: 1500, platform: 500 }, // INR, total ₹2,000
  /** Set once confirmed, e.g. { consultation: 30, platform: 5 } (USD). */
  international: null as null | { consultation: number; platform: number },
};

export const enquiry = {
  /**
   * Where the enquiry form is sent. Create a free form at https://formspree.io
   * (or Web3Forms / Getform) that forwards to the clinic email, and paste its
   * endpoint here, e.g. "https://formspree.io/f/abcdwxyz".
   * While this is null, the form opens the visitor's email app addressed to
   * `email` below instead.
   */
  formEndpoint: "https://formspree.io/f/maejarpy" as string | null,
  /** Clinic email that receives enquiries. */
  email: null as string | null,
  /** Link to the privacy notice page or PDF, once written. */
  privacyNoticeUrl: null as string | null,
};

export const discoveryCall = {
  /** Length of a discovery call, in minutes. */
  minutes: 15,
  /** Set to false if discovery calls are charged for. */
  free: true,
  /** How the call happens; shown on the booking page. */
  how: "Dr. Saravanan's clinic will call you on the phone number you give, or send a video link to your patient dashboard before the call.",
  /** Short description on the booking page. */
  summary:
    "A short introductory call to talk about your health concern and whether a consultation is right for you. Booking one also creates your patient login.",
};

export const portal = {
  /**
   * Supabase connection (Supabase dashboard -> Project Settings -> API).
   * These two values are public by design and safe to put here. Never use
   * the secret "service_role" key. While either is null, the website shows
   * only the public pages, exactly as before.
   */
  supabaseUrl: "https://dhpdiopcscrmqdwfljkb.supabase.co" as string | null,
  supabaseKey: "sb_publishable_9AJWysERRhbXyg_g676yug_pIaIxDK7" as string | null,

  /**
   * While true, every patient page shows a notice asking people to use
   * made-up details only. Turn it off only once the privacy notice and
   * data-protection checks are done and the doctor approves real use.
   */
  testMode: true,

  /** Hours shown on the doctor's weekly availability grid (India time). */
  dayStart: "08:00",
  dayEnd: "21:00",
};
