import { Printer, Stethoscope } from "lucide-react";
import { tamil } from "../../../i18n/ta";

/**
 * Not linked from the menus. Open #/tamil-check to read every English text
 * beside its Tamil wording, with the health and consent wording first, so
 * Dr. Saravanan can check it before real patients use the Tamil version.
 */
export function TamilReviewPage() {
  const sections = [...tamil].sort((a, b) => Number(Boolean(b.doctorCheck)) - Number(Boolean(a.doctorCheck)));
  const toCheck = sections.filter(s => s.doctorCheck).reduce((n, s) => n + Object.keys(s.entries).length, 0);
  return (
    <section className="py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <h1 className="text-foreground mb-2" style={{ fontFamily: "var(--font-display)", fontWeight: 500, fontSize: "2rem" }}>Tamil wording check · தமிழ் சொற்கள் சரிபார்ப்பு</h1>
        <p className="text-base text-muted-foreground mb-2 max-w-3xl">
          Every English text on the website, with the Tamil shown when a visitor chooses தமிழ். The {toCheck} lines in the sections marked
          "Doctor to check" are health, consent and professional wording: please read these before real patients use the Tamil version,
          and send any changes (section name, English line, corrected Tamil).
        </p>
        <p className="text-sm text-muted-foreground mb-6">What patients type is never translated, and answers are always saved and sent to the doctor's Google Form in English.</p>
        <button onClick={() => window.print()} className="mb-8 inline-flex items-center gap-2 bg-card border border-border px-4 py-2.5 rounded-xl text-base hover:bg-muted print:hidden">
          <Printer className="w-4 h-4" aria-hidden />Print or save as PDF
        </button>
        {sections.map(s => (
          <div key={s.title} className="mb-10 break-inside-avoid-page">
            <h2 className="text-xl text-foreground mb-3 flex flex-wrap items-center gap-2" style={{ fontWeight: 600 }}>
              {s.title}
              {s.doctorCheck && <span className="text-sm bg-amber-100 text-amber-900 rounded-full px-3 py-1 inline-flex items-center gap-1"><Stethoscope className="w-4 h-4" aria-hidden />Doctor to check</span>}
            </h2>
            <div className="surface rounded-2xl overflow-hidden">
              <table className="w-full text-base">
                <thead className="bg-secondary/50 text-sm text-muted-foreground text-left">
                  <tr><th className="p-3 w-10 font-normal">#</th><th className="p-3 font-normal w-1/2">English</th><th className="p-3 font-normal">தமிழ்</th></tr>
                </thead>
                <tbody>
                  {Object.entries(s.entries).map(([en, ta], i) => (
                    <tr key={en} className="border-t border-border align-top">
                      <td className="p-3 text-sm text-muted-foreground">{i + 1}</td>
                      <td className="p-3" lang="en">{en}</td>
                      <td className="p-3" lang="ta">{ta}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
