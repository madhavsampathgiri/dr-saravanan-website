/**
 * Lists every English text the site shows, and which have no Tamil wording yet.
 * Run: npm run check:tamil
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import * as content from "../src/content";
import { questionnaire, consentText } from "../src/lib/questionnaire";
import { tamil } from "../src/i18n/ta";

export function contentTexts(): string[] {
  const c = content;
  const out: (string | null | undefined)[] = [
    c.site.tagline, c.welcome.heading, c.welcome.text,
    c.doctor.name, c.doctor.fullName, c.doctor.qualificationsLine, c.doctor.registration, ...c.doctor.intro, c.doctor.vision,
    ...[...c.doctor.education, ...c.doctor.training].flatMap(e => [e.degree, e.institution, e.note]),
    ...c.doctor.memberships,
    c.consultation.mode, c.consultation.summary, c.consultation.title, c.consultation.intro,
    ...c.consultation.approach.flatMap(a => [a.title, a.text]), ...c.consultation.areas.flatMap(a => [a.name, a.text]),
    c.disclaimer, c.discoveryCall.how, c.discoveryCall.summary,
    ...c.payments.plans.flatMap(p => [p.name, p.per, ...p.points]),
    ...questionnaire.flatMap(s => [s.title, s.description, ...s.questions.flatMap(q => [q.label, q.hint, ...("options" in q ? q.options : [])])]),
    consentText,
  ];
  return out.filter((x): x is string => Boolean(x));
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap(f => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(p) ? [p] : []; });
}

export function codeTexts(): string[] {
  const found = new Set<string>();
  for (const f of files("src")) {
    if (f.includes("i18n")) continue;
    const s = readFileSync(f, "utf8");
    for (const m of s.matchAll(/\b(?:t|tr)\(\s*"((?:[^"\\]|\\.)*)"/g)) found.add(JSON.parse(`"${m[1]}"`));
    for (const m of s.matchAll(/\b(?:t|tr)\(\s*[^()]*?\?\s*"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"/g)) { found.add(JSON.parse(`"${m[1]}"`)); found.add(JSON.parse(`"${m[2]}"`)); }
    // Labels kept in lists and translated when shown.
    for (const m of s.matchAll(/\b(?:label|short): "([^"]+)"/g)) found.add(m[1]);
    for (const m of s.matchAll(/\bshort: "([^"]+)"|\{ icon: \w+, label: "([^"]+)", route: "[^"]+", tab: true/g)) found.add(`${m[1] ?? m[2]} (short)`);
  }
  for (const x of ["Booked", "Completed", "Cancelled", "Missed", "Awaiting confirmation", "Confirmed", "Declined",
    "Card", "UPI", "Net banking", "Name", "Contact", "Country", "Joined", "Next appointment", "Status", "India", "Outside India"]) found.add(x);
  return [...found];
}

const dict: Record<string, string> = Object.assign({}, ...tamil.map(s => s.entries));
const all = [...new Set([...codeTexts(), ...contentTexts()])];
const missing = all.filter(k => !dict[k]);
const unused = Object.keys(dict).filter(k => !all.includes(k));
console.log(`${all.length} texts, ${all.length - missing.length} have Tamil, ${missing.length} missing.`);
if (process.argv.includes("--list")) for (const k of missing) console.log(JSON.stringify(k) + ",");
else for (const k of missing) console.log("  missing: " + k);
if (unused.length) console.log(`${unused.length} Tamil entries no longer used:\n` + unused.map(k => "  " + k).join("\n"));
process.exitCode = missing.length ? 1 : 0;
