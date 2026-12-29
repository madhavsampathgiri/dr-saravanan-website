import { Languages } from "lucide-react";
import { getTextSize, setLang, setTextSize, t, useLang } from "../../../lib/i18n";

/**
 * English / தமிழ் switch and text-size switch. Shown at the top of every
 * screen. Switching only changes the words on screen: anything typed into a
 * form stays where it is.
 */
export function LanguageSwitch({ dark = false, compact = false }: { dark?: boolean; compact?: boolean }) {
  const lang = useLang();
  const base = dark ? "bg-white/10 ring-1 ring-white/20" : "bg-secondary/70 ring-1 ring-border";
  const on = dark ? "bg-white text-primary shadow-sm" : "bg-primary text-primary-foreground shadow-sm";
  const off = dark ? "text-white/85 hover:bg-white/10" : "text-foreground hover:bg-white";
  return (
    <div className={`inline-flex items-center gap-1 rounded-full p-1 ${base}`} role="group" aria-label="Language / மொழி">
      {!compact && <Languages className={`w-4 h-4 mx-1 ${dark ? "text-white/80" : "text-primary"}`} aria-hidden />}
      <button type="button" onClick={() => setLang("en")} aria-pressed={lang === "en"} lang="en"
        className={`px-3 py-1.5 rounded-full text-sm leading-none ${lang === "en" ? on : off}`}>English</button>
      <button type="button" onClick={() => setLang("ta")} aria-pressed={lang === "ta"} lang="ta"
        className={`px-3 py-1.5 rounded-full text-sm leading-none ${lang === "ta" ? on : off}`}>தமிழ்</button>
    </div>
  );
}

/** "A / A+" switch for larger text everywhere. */
export function TextSizeSwitch({ dark = false }: { dark?: boolean }) {
  useLang();
  const large = getTextSize() === "large";
  const base = dark ? "bg-white/10 ring-1 ring-white/20 text-white" : "bg-secondary/70 ring-1 ring-border text-foreground";
  return (
    <button type="button" onClick={() => setTextSize(large ? "normal" : "large")} aria-pressed={large}
      title={large ? t("Normal text size") : t("Larger text")}
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm leading-none ${base} ${large ? (dark ? "bg-white/25" : "bg-primary/15") : ""}`}>
      <span aria-hidden style={{ fontWeight: 700 }}>A</span><span aria-hidden className="text-xs" style={{ fontWeight: 700 }}>{large ? "−" : "+"}</span>
      <span className="sr-only">{large ? t("Normal text size") : t("Larger text")}</span>
    </button>
  );
}
