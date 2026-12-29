import { useSyncExternalStore } from "react";
import { tamil } from "../i18n/ta";

/**
 * English / Tamil switch.
 *
 * English text in the code is the source. `t("English text")` returns the
 * Tamil wording from src/i18n/ta.ts when Tamil is chosen, and the English
 * text when no Tamil wording exists yet, so nothing is ever blank.
 *
 * Only what the website itself shows is translated. What patients type, and
 * every value that is saved or sent (questionnaire answers, the copy to the
 * doctor's Google Form, country, emails to the clinic), stays exactly as it
 * is in English, whichever language is on screen.
 */
export type Lang = "en" | "ta";

const LANG_KEY = "site-lang";
const SIZE_KEY = "site-text-size";
export type TextSize = "normal" | "large";

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

let lang: Lang = read(LANG_KEY) === "ta" ? "ta" : "en";
let size: TextSize = read(SIZE_KEY) === "large" ? "large" : "normal";

const dict: Record<string, string> = {};
for (const s of tamil) Object.assign(dict, s.entries);

const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

function apply() {
  const el = document.documentElement;
  el.lang = lang;
  el.dataset.textSize = size;
}
apply();

export const getLang = () => lang;
export function setLang(l: Lang) {
  if (l === lang) return;
  lang = l; write(LANG_KEY, l); apply(); listeners.forEach(f => f());
}
export const getTextSize = () => size;
export function setTextSize(s: TextSize) {
  if (s === size) return;
  size = s; write(SIZE_KEY, s); apply(); listeners.forEach(f => f());
}

/** Re-renders the component when the language or text size changes. */
export function useLang(): Lang {
  useSyncExternalStore(subscribe, getTextSize);
  return useSyncExternalStore(subscribe, getLang);
}

/** Translate English text. `{name}` in the text is replaced from `vars`. */
export function t(en: string, vars?: Record<string, string | number>): string {
  let s = lang === "ta" ? (dict[en] || en) : en;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
  return s;
}

/** Shorter Tamil for tight spaces (phone tabs): uses the "<English> (short)" line when there is one. */
export const tShort = (en: string) => (lang === "ta" && dict[`${en} (short)`]) || t(en);

/** True when this English text has Tamil wording (used by the review page). */
export const hasTamil = (en: string) => Boolean(dict[en]);

/** Locale for dates and numbers on screen. */
export const dateLocale = () => (lang === "ta" ? "ta-IN" : "en-IN");

/** Run `fn` with English text, e.g. for emails to the clinic and saved receipts. */
export function inEnglish<T>(fn: () => T): T {
  const prev = lang;
  lang = "en";
  try { return fn(); } finally { lang = prev; }
}
