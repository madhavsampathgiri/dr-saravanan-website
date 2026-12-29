import { useState } from "react";
import { Menu, X, Leaf } from "lucide-react";
import { site, discoveryCall } from "../../../content";
import { portalReady } from "../../../lib/supabase";
import { useAuth } from "../../../lib/auth";
import { getTextSize, t, useLang } from "../../../lib/i18n";
import { LanguageSwitch, TextSizeSwitch } from "./Prefs";

/** Labels are English and translated when shown. */
export const navLinks = [
  { label: "Home", page: "home" },
  { label: "About", page: "about" },
  { label: "Consultations", page: "consultations" },
  { label: "Enquiry", page: "enquiry" },
];

export function PublicNav({ currentPage }: { currentPage: string }) {
  const [open, setOpen] = useState(false);
  // Tamil labels are longer, so the full row of links needs a wider screen.
  const ta = useLang() === "ta";
  const bp = (en: string, tam: string) => (ta ? tam : en);
  // On narrow phones, Tamil or large text puts the language and text-size buttons on their own row.
  const ownRow = ta || getTextSize() === "large";
  const { session, profile } = useAuth();
  const myPage = profile?.role === "doctor" ? "#/doctor" : "#/patient";
  const account = !portalReady ? null : session
    ? { label: profile?.role === "doctor" ? t("Doctor portal") : t("My dashboard"), href: myPage }
    : { label: t("Log in"), href: "#/login" };
  const cta = portalReady
    ? { label: discoveryCall.free ? t("Book a free call") : t("Book a call"), href: "#/book" }
    : { label: t("Send Enquiry"), href: "#/enquiry" };
  const href = (p: string) => (p === "home" ? "#/" : `#/${p}`);
  return (
    <nav className="sticky top-0 z-50 bg-white/85 backdrop-blur-md border-b border-border shadow-[0_1px_12px_-6px_rgba(18,53,45,0.12)]" aria-label="Main">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 h-[72px]">
        <a href="#/" className="flex items-center gap-2 min-w-0 shrink-0">
          <span className="w-9 h-9 rounded-full bg-primary flex items-center justify-center shrink-0"><Leaf className="w-4 h-4 text-primary-foreground" aria-hidden /></span>
          <span className="text-base text-foreground truncate hidden sm:inline" style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}>{site.name}</span>
        </a>
        <div className={`hidden ${bp("xl:flex", "2xl:flex")} items-center gap-1`}>
          {navLinks.map(l => (
            <a key={l.page} href={href(l.page)} aria-current={currentPage === l.page ? "page" : undefined}
              className={`px-3 py-2 rounded-lg text-base whitespace-nowrap transition-colors ${currentPage === l.page ? "bg-secondary text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}>
              {t(l.label)}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={ownRow ? "hidden sm:inline-flex" : "inline-flex"}><LanguageSwitch compact /></span>
          <span className="hidden sm:inline-flex"><TextSizeSwitch /></span>
          {account && <a href={account.href} className={`hidden ${bp("xl:inline-block", "2xl:inline-block")} whitespace-nowrap px-3 py-2 rounded-lg text-base text-muted-foreground hover:text-foreground hover:bg-muted`}>{account.label}</a>}
          <a href={cta.href} aria-current={currentPage === "book" ? "page" : undefined} className={`hidden xl:inline-block whitespace-nowrap btn-primary bg-primary text-primary-foreground text-base px-4 py-2.5 rounded-xl`}>{cta.label}</a>
          <button className={`${bp("xl:hidden", "2xl:hidden")} inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-foreground bg-white`} onClick={() => setOpen(!open)} aria-expanded={open}>
            {open ? <X className="w-5 h-5" aria-hidden /> : <Menu className="w-5 h-5" aria-hidden />}
            <span className="text-sm">{open ? t("Close") : t("Menu")}</span>
          </button>
        </div>
      </div>
      {ownRow && (
        <div className="sm:hidden flex items-center justify-center gap-3 border-t border-border px-3 py-2">
          <LanguageSwitch compact /><TextSizeSwitch />
        </div>
      )}
      {open && (
        <div className={`${bp("xl:hidden", "2xl:hidden")} border-t border-border bg-white px-4 pb-5 pt-2`}>
          {navLinks.map(l => (
            <a key={l.page} href={href(l.page)} onClick={() => setOpen(false)} aria-current={currentPage === l.page ? "page" : undefined}
              className={`block px-3 py-3 text-lg rounded-xl ${currentPage === l.page ? "bg-secondary text-primary" : "text-foreground hover:bg-muted"}`}>{t(l.label)}</a>
          ))}
          {account && <a href={account.href} onClick={() => setOpen(false)} className="block px-3 py-3 text-lg text-foreground hover:bg-muted rounded-xl">{account.label}</a>}
          <a href={cta.href} onClick={() => setOpen(false)} className="block mt-3 text-center bg-primary text-primary-foreground text-lg px-4 py-3 rounded-xl">{cta.label}</a>
          <div className={`mt-4 items-center gap-2 text-sm text-muted-foreground sm:hidden ${ownRow ? "hidden" : "flex"}`}>{t("Text size")}: <TextSizeSwitch /></div>
        </div>
      )}
    </nav>
  );
}
