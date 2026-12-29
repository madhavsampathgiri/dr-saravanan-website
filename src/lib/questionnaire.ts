/**
 * The health questionnaire. The first two sections follow Dr. Saravanan's
 * Google Form ("Health Questionnaire") question for question, so every
 * submission can also be copied into that form's responses (see
 * `googleFormCopy` below). The patient form and the doctor's view both read
 * this list. Each answer is saved under its `id`: keep ids stable once real
 * answers exist.
 *
 * `gform` is the question's field name in the Google Form. If the doctor
 * edits the Google Form, these names may change: open the form, and in the
 * browser console run
 *   FB_PUBLIC_LOAD_DATA_[1][1].map(i => [i[1], "entry." + i[4][0][0]])
 * to list them again.
 */

type Base = { id: string; label: string; gform?: string; required?: boolean; hint?: string };
/** Fills the answer from the patient's profile when it is still empty. */
type Prefill = { prefill?: "full_name" | "phone" };

export type Question =
  | (Base & Prefill & { type: "text" | "textarea" | "number" })
  | (Base & { type: "select" | "radio"; options: string[]; other?: boolean })
  | (Base & { type: "checkboxes"; options: string[]; other?: boolean });

export interface QuestionSection { title: string; description?: string; questions: Question[] }

/** Label shown for the free-text "Other" choice. Its text is saved as `<id>_other`. */
export const OTHER = "Other";

export const questionnaire: QuestionSection[] = [
  {
    title: "About you",
    questions: [
      { id: "name", label: "Name", type: "text", gform: "entry.1308399205", required: true, prefill: "full_name" },
      { id: "age", label: "Age", type: "number", gform: "entry.1845704898", required: true },
      { id: "gender", label: "Gender", type: "radio", options: ["Female", "Male"], other: true, gform: "entry.1319591453" },
      { id: "height", label: "Height", type: "text", gform: "entry.142630955", hint: "For example 165 cm or 5 ft 5 in" },
      { id: "weight", label: "Weight", type: "text", gform: "entry.798079151", hint: "For example 68 kg" },
      { id: "address", label: "Address", type: "textarea", gform: "entry.651770879" },
      { id: "phone", label: "Phone number", type: "text", gform: "entry.56643688", prefill: "phone" },
      { id: "occupation", label: "Occupation", type: "text", gform: "entry.1562621591", required: true },
      { id: "referred_by", label: "Referred by", type: "text", gform: "entry.242022418", required: true, hint: "A person's name, or how you heard about Dr. Saravanan" },
    ],
  },
  {
    title: "Your health",
    questions: [
      { id: "concern", label: "List the current health problems", type: "textarea", gform: "entry.382336010", required: true },
      { id: "past_history", label: "Past history of illness", type: "textarea", gform: "entry.177730593" },
      { id: "medications", label: "Medications and supplements currently consuming", type: "textarea", gform: "entry.2067098060", required: true, hint: "Write \"none\" if you take none." },
      { id: "diet", label: "Diet preference", type: "radio", options: ["Non Veg", "Veg", "Flexitarian"], other: true, gform: "entry.1674004425" },
      { id: "allergies", label: "Food allergies, if any", type: "textarea", gform: "entry.1707819843" },
      { id: "diet_plan", label: "Current diet plan", type: "textarea", gform: "entry.1161956311", hint: "Explain in detail your breakfast, lunch, snack and dinner options." },
      { id: "consume", label: "Which of the following do you consume?", type: "checkboxes", options: ["Coffee", "Tea", "Alcohol", "Soft drinks"], other: true, gform: "entry.1557847610" },
      { id: "exercise", label: "Do you exercise regularly?", type: "radio", options: ["Yes", "No", "Sometimes"], gform: "entry.478704592" },
      { id: "stress", label: "Do you feel stressed?", type: "radio", options: ["Yes", "No", "Sometimes"], gform: "entry.1101708312" },
    ],
  },
  {
    title: "A few more details",
    description: "Optional. These help Dr. Saravanan prepare, and are kept in the portal only.",
    questions: [
      {
        id: "conditions", label: "Have you been diagnosed with any of these? (tick all that apply)", type: "checkboxes",
        options: ["Type 2 diabetes", "High blood pressure", "High cholesterol", "Thyroid condition", "PCOS / PCOD", "Heart disease", "Kidney disease", "Autoimmune condition"],
      },
      { id: "family_history", label: "Health conditions in your close family", type: "textarea" },
      { id: "sleep", label: "Sleep per night", type: "select", options: ["Less than 5 hours", "5–6 hours", "6–7 hours", "7–8 hours", "More than 8 hours"] },
      { id: "smoking", label: "Smoking or tobacco", type: "radio", options: ["Never", "Former", "Current"] },
      { id: "goals", label: "What would you like from the consultation?", type: "textarea" },
    ],
  },
];

/** Same wording as the consent question in the Google Form. */
export const consentText =
  "By filling this form, I give my consent for the consultation with Dr R Saravanan. I understand that it is my responsibility to provide accurate details about my health. I agree to follow the recommended nutritional/dietary and lifestyle changes.";

/**
 * Copy each sent questionnaire into the doctor's Google Form, so it also
 * appears in the form's Responses tab and linked Sheet. Copies are sent only
 * while `portal.testMode` is false, so test entries never reach the real form.
 * The form must stay open to anyone (no Google sign-in, no file uploads).
 */
export const googleFormCopy = {
  enabled: true,
  action: "https://docs.google.com/forms/d/e/1FAIpQLScK-aTJEjIRCQtKOI6LFTvBdjynC5_eurldIeCkRFcVRuLBBw/formResponse",
  /** The form collects email as a typed answer. */
  emailField: "emailAddress",
  consentField: "entry.543958388",
  consentValue: "Yes I AGREE",
};

type Answers = Record<string, string | string[]>;

/** Builds the Google Form submission body from saved answers. */
export function googleFormBody(answers: Answers, email: string): URLSearchParams {
  const body = new URLSearchParams();
  body.append(googleFormCopy.emailField, email);
  for (const s of questionnaire) for (const q of s.questions) {
    if (!q.gform) continue;
    const v = answers[q.id];
    const values = Array.isArray(v) ? v : v ? [v] : [];
    for (const one of values) {
      if (one === OTHER && "other" in q && q.other) {
        body.append(q.gform, "__other_option__");
        body.append(`${q.gform}.other_option_response`, String(answers[`${q.id}_other`] ?? ""));
      } else {
        body.append(q.gform, one);
      }
    }
  }
  body.append(googleFormCopy.consentField, googleFormCopy.consentValue);
  return body;
}

/** Fire-and-forget: Google does not let the website read the reply, so this cannot confirm delivery. */
export async function copyToGoogleForm(answers: Answers, email: string): Promise<void> {
  try {
    await fetch(googleFormCopy.action, { method: "POST", mode: "no-cors", body: googleFormBody(answers, email) });
  } catch {
    // The portal copy is the record of truth; a failed copy must not block the patient.
  }
}

/** Shows an answer as text, including the "Other" free text. */
export function answerText(q: Question, answers: Answers): string {
  const v = answers[q.id];
  const values = Array.isArray(v) ? v : v ? [v] : [];
  return values.map(x => (x === OTHER && "other" in q && q.other ? `Other: ${answers[`${q.id}_other`] ?? ""}` : x)).join(", ");
}
