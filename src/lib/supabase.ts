import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { portal } from "../content";
import { t } from "./i18n";

/**
 * The Supabase connection. The URL and publishable ("anon") key are safe to
 * ship in the website: what each visitor can read or change is enforced by
 * the security rules in supabase/schema.sql. Never put the secret
 * ("service_role") key here.
 */
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || portal.supabaseUrl;
const key = (import.meta.env.VITE_SUPABASE_KEY as string | undefined) || portal.supabaseKey;

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

/** True once Supabase is connected; until then the site shows only the public pages. */
export const portalReady = supabase !== null;

export function db(): SupabaseClient {
  if (!supabase) throw new Error("The patient portal is not connected yet.");
  return supabase;
}

/** Turn a Supabase/Postgres error into a sentence for the screen. */
export function friendlyError(e: unknown): string {
  const msg = (e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : String(e)) || "";
  if (/SLOT_TAKEN|Database error saving new user/i.test(msg)) return t("Sorry, that time was just taken or is no longer available. Please choose another.");
  if (/Invalid login credentials/i.test(msg)) return t("That email and password don't match. Please try again, or reset your password.");
  if (/Email not confirmed/i.test(msg)) return t("Please confirm your email first: open the link we emailed you.");
  if (/rate limit/i.test(msg)) return t("Too many attempts. Please wait a few minutes and try again.");
  if (/Failed to fetch|NetworkError/i.test(msg)) return t("Couldn't reach the server. Please check your connection and try again.");
  return (msg && t(msg)) || t("Something went wrong. Please try again.");
}
