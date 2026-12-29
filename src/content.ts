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
  tagline: "Holistic Health & Wellness Portal",

  /** e.g. "https://drsaravanan.in" — used for search/sharing tags. */
  url: null as string | null,

  /** Set to true only once the doctor has approved the site for search engines. */
  allowSearchEngines: false,
};

/** Opening words on the Home page (from Dr. Saravanan's content, Dec 2026). */
export const welcome = {
  heading: "Welcome to Dr. Saravanan's Holistic Health & Wellness Portal",
  text: "Experience a personalized path to lasting vitality. Dr. Saravanan's practice brings together holistic, individualistic and integrative care to support overall health, resilience, and long-term well-being.",
};

export const doctor = {
  name: "Dr. Saravanan",
  /** Full name used as the About page heading. */
  fullName: "Dr. R. Saravanan",
  /** e.g. "MBBS, MD (General Medicine)" */
  qualificationsLine: "BHMS · PG Diploma in Health Science (Applied Nutrition)" as string | null,
  /** e.g. "Reg. No. 12345, Tamil Nadu Medical Council" */
  registration: null as string | null,
  /** Put the photo file in the /public folder and give its name, e.g. "doctor.jpg". */
  photo: "/dr-saravanan.jpg" as string | null,
  /** Introduction paragraphs, in the doctor's own words. */
  intro: [
    "Dr. Saravanan is a holistic physician with 17 years of clinical experience, seamlessly blending integrative, functional, holistic, and culinary nutrition alongside Homeopathy. By tailoring therapeutic nutrition plans to each person's biology, lifestyle, and goals, he helps clients address root contributors to chronic health challenges and move from illness to vibrant, enduring wellness.",
  ] as string[],
  /** Closing paragraph on the About page. */
  vision: "Beyond his formal qualifications, Dr. Saravanan has learned several holistic health and healing modalities from various masters. His vision is to create a dedicated holistic wellness centre where time-tested holistic approaches are brought together under one roof." as string | null,
  /** e.g. { degree: "MBBS", institution: "Madras Medical College", year: "2005" } */
  education: [
    { degree: "BHMS (Bachelor of Homoeopathic Medicine and Surgery)", institution: "The Tamil Nadu Dr. M.G.R. Medical University", note: "Foundational training in homoeopathic medicine" },
    { degree: "PG Diploma in Health Science (Applied Nutrition)", institution: "Annamalai University" },
  ] as { degree: string; institution: string; year?: string; note?: string }[],
  /** Additional credentials & training. */
  training: [
    { degree: "Fellowship in Clinical Nutrition", institution: "Medvarsity" },
    { degree: "Advanced Certificate in Lifestyle Medicine", institution: "Medvarsity" },
    { degree: "Certificate in Plant-based Nutrition", institution: "The University of Winchester, UK" },
    { degree: "Practical Training in Whole Food Plant-Based Nutrition", institution: "SHARAN" },
  ] as { degree: string; institution: string; year?: string; note?: string }[],
  memberships: [] as string[],
};

export const consultation = {
  durationMinutes: 30,
  mode: "online on Zoom",
  /** Short line shown on Home under the welcome text. */
  summary:
    "One-on-one holistic health consultations, 30 minutes, held online on Zoom.",
  title: "One-on-One Holistic Health Consultations",
  intro:
    "Dr. Saravanan offers individualized consultations focused on lifestyle-related illnesses and chronic health conditions, including:",
  approach: [
    { title: "History first", text: "Each consultation begins with your health questionnaire, past history and current medication." },
    { title: "Reports reviewed in advance", text: "Reports you share before the appointment are read beforehand." },
    { title: "Clear next steps", text: "You leave with a written summary of the advice given and any tests suggested." },
  ],
  areas: [
    { name: "Obesity & Metabolic Disorders", text: null as string | null },
    { name: "Diabetes & Insulin Resistance", text: null },
    { name: "Cholesterol Imbalance & High Blood Pressure", text: null },
    { name: "Digestive Disorders", text: null },
    { name: "Thyroid Imbalance", text: null },
    { name: "Autoimmune Disorders", text: null },
  ],
};

/** Shown on Home, Consultations and the enquiry/booking pages. */
export const disclaimer =
  "This wellness portal and its consultations are designed to support and complement your holistic health journey through individualized nutrition and lifestyle guidance. They are not intended to replace personal medical evaluation, diagnosis, or ongoing treatment with your primary care physician or specialist.";

export const fees = {
  domestic: { consultation: 1500, platform: 500 }, // INR, total ₹2,000
  /** PLACEHOLDER until the doctor confirms the international fee (USD, total $35). */
  international: { consultation: 30, platform: 5 } as null | { consultation: number; platform: number },
};

/**
 * Patient payments page. While `testMode` is true it is a simulation only:
 * nothing typed into the payment boxes is saved or sent anywhere, and only
 * the test card numbers below are accepted. All prices are PLACEHOLDERS.
 */
export const payments = {
  testMode: true,
  /** Subscription plans offered beside pay-per-consultation. Placeholder prices. */
  plans: [
    {
      id: "monthly",
      name: "Monthly care plan",
      consultations: 2,
      per: "month",
      inr: 3600,
      usd: 60,
      points: ["2 consultations a month", "Messages with the clinic between visits", "Cancel any time"],
    },
    {
      id: "quarterly",
      name: "3-month programme",
      consultations: 6,
      per: "3 months",
      inr: 10000,
      usd: 170,
      points: ["6 consultations over 3 months", "Diet and lifestyle plan reviewed each month", "Cancel any time"],
    },
  ],
  /** Test details shown on the checkout. Anything else is refused. */
  testCards: { success: "4242 4242 4242 4242", declined: "4000 0000 0000 0002" },
  testUpi: { success: "success@test", declined: "failure@test" },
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
  how: "Calls are held on Zoom. The Zoom link will appear on your patient dashboard before the call.",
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
