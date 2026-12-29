import { t } from "./i18n";

export type PatientStatus = "new" | "confirmed" | "declined";
export type SlotKind = "discovery" | "consultation";
export type BookingStatus = "booked" | "completed" | "cancelled" | "no_show";

export interface Profile {
  id: string;
  role: "patient" | "doctor";
  full_name: string;
  email: string | null;
  phone: string | null;
  country: string | null;
  status: PatientStatus;
  created_at: string;
  status_at: string | null;
}

export interface Slot {
  id: string;
  starts_at: string;
  kind: SlotKind;
  minutes: number;
}

export interface Booking {
  id: string;
  slot_id: string | null;
  patient_id: string;
  kind: SlotKind;
  starts_at: string;
  minutes: number;
  status: BookingStatus;
  meeting_link: string | null;
  created_at: string;
  cancelled_at: string | null;
  /** Present when selected with the patient's profile (doctor view). */
  profiles?: Pick<Profile, "full_name" | "email" | "phone" | "country" | "status"> | null;
}

export interface Questionnaire {
  patient_id: string;
  answers: Record<string, string | string[]>;
  consent_at: string | null;
  submitted_at: string | null;
  updated_at: string;
}

export interface Report {
  id: string;
  patient_id: string;
  storage_path: string;
  file_name: string;
  size_bytes: number | null;
  uploaded_at: string;
  reviewed_at: string | null;
}

export const kindLabel = (k: SlotKind) => t(k === "discovery" ? "Discovery call" : "Consultation");
export const bookingStatusLabel: Record<BookingStatus, string> = {
  booked: "Booked", completed: "Completed", cancelled: "Cancelled", no_show: "Missed",
};
