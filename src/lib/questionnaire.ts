/**
 * The health questionnaire. Edit questions here; the patient form and the
 * doctor's view both read this list. Each answer is saved under its `id`,
 * so keep ids stable once real answers exist.
 * DRAFT wording: to be reviewed by Dr. Saravanan.
 */
export type Question =
  | { id: string; label: string; type: "text" | "textarea" | "number"; hint?: string; required?: boolean }
  | { id: string; label: string; type: "select" | "radio"; options: string[]; required?: boolean }
  | { id: string; label: string; type: "checkboxes"; options: string[] };

export interface QuestionSection { title: string; questions: Question[] }

export const questionnaire: QuestionSection[] = [
  {
    title: "Your health concern",
    questions: [
      { id: "concern", label: "What would you like help with?", type: "textarea", required: true },
      { id: "concern_since", label: "How long have you had it?", type: "text" },
      { id: "goals", label: "What would you like from the consultation?", type: "textarea" },
    ],
  },
  {
    title: "Medical history",
    questions: [
      {
        id: "conditions", label: "Do you have any of these? (tick all that apply)", type: "checkboxes",
        options: ["Type 2 diabetes", "High blood pressure", "Thyroid condition", "PCOS / PCOD", "Heart disease", "Asthma", "Kidney disease", "Digestive problems"],
      },
      { id: "conditions_other", label: "Other diagnosed conditions", type: "textarea" },
      { id: "medications", label: "Current medicines and supplements, with doses", type: "textarea", hint: "Write \"none\" if you take none." },
      { id: "allergies", label: "Allergies (medicines, foods, other)", type: "text" },
      { id: "surgeries", label: "Past operations or hospital stays", type: "textarea" },
      { id: "family_history", label: "Health conditions in your close family", type: "textarea" },
    ],
  },
  {
    title: "Lifestyle",
    questions: [
      { id: "height_cm", label: "Height (cm)", type: "number" },
      { id: "weight_kg", label: "Weight (kg)", type: "number" },
      { id: "diet", label: "Diet (tick all that apply)", type: "checkboxes", options: ["Vegetarian (with dairy)", "Eggetarian", "Non-vegetarian", "Pescatarian (fish, no meat)", "Vegan", "Jain", "Sattvic", "No onion or garlic", "Gluten-free", "Diabetic diet", "Low-salt diet", "Keto / low-carb", "Intermittent fasting", "Mixed / no fixed pattern", "Other"] },
      { id: "diet_notes", label: "Anything else about how you eat (fasting days, food restrictions, meal times)", type: "textarea" },
      { id: "activity", label: "Physical activity", type: "select", options: ["Mostly sitting", "Light (walks)", "Moderate (3–4 days a week)", "Active (5+ days a week)"] },
      { id: "sleep", label: "Sleep per night", type: "select", options: ["Less than 5 hours", "5–6 hours", "6–7 hours", "7–8 hours", "More than 8 hours"] },
      { id: "stress", label: "Stress level", type: "radio", options: ["Low", "Moderate", "High"] },
      { id: "smoking", label: "Smoking or tobacco", type: "radio", options: ["Never", "Former", "Current"] },
      { id: "alcohol", label: "Alcohol", type: "radio", options: ["Never", "Occasionally", "Regularly"] },
    ],
  },
];

export const consentText =
  "I consent to an online (tele)consultation with Dr. Saravanan, and confirm that the information I have given is accurate to the best of my knowledge.";
