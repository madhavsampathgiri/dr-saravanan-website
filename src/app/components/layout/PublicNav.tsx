import { useState } from "react";
import { Menu, X, Leaf } from "lucide-react";
import { site, discoveryCall } from "../../../content";
import { portalReady } from "../../../lib/supabase";
import { useAuth } from "../../../lib/auth";

export const navLinks = [
  { label: "Home", page: "home" },
  { label: "About", page: "about" },
  { label: "Consultations", page: "consultations" },
  { label: "Enquiry", page: "enquiry" },
];

export function PublicNav({ currentPage }: { currentPage: string }) {
  const [open, setOpen] = useState(false);
  const { session, profile } = useAuth();
  const myPage = profile?.role === "doctor" ? "#/doctor" : "#/patient";
  const account = !portalReady ? null : session
    ? { label: profile?.role === "doctor" ? "Doctor portal" : "My dashboard", href: myPage }
    : { label: "Log in", href: "#/login" };
  const cta = portalReady
    ? { label: discoveryCall.free ? "Book a free call" : "Book a call", href: "#/book" }
    : { label: "Send Enquiry", href: "#/enquiry" };
  const href = (p: string) => (p === "home" ? "#/" : `#/${p}`);
  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-border shadow-[0_1px_12px_-6px_rgba(18,53,45,0.12)]" aria-label="Main">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-[68px]">
        <a href="#/" className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-full bg-primary flex items-center justify-center"><Leaf className="w-4 h-4 text-primary-foreground" aria-hidden /></span>
          <span className="text-sm text-foreground" style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}>{site.name}</span>
        </a>
        <div className="hidden md:flex items-center gap-1">
          {navLinks.map(l => (
            <a key={l.page} href={href(l.page)} aria-current={currentPage === l.page ? "page" : undefined}
              className={`px-3 py-1.5 rounded-md text-sm transition-colors ${currentPage === l.page ? "bg-secondary text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}>
              {l.label}
            </a>
          ))}
        </div>
        <div className="hidden md:flex items-center gap-2">
          {account && <a href={account.href} className="px-3 py-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-muted">{account.label}</a>}
          <a href={cta.href} aria-current={currentPage === "book" ? "page" : undefined} className="btn-primary bg-primary text-primary-foreground text-sm px-4 py-2 rounded-lg">{cta.label}</a>
        </div>
        <button className="md:hidden p-2 text-muted-foreground" onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>
      {open && (
        <div className="md:hidden border-t border-border bg-white px-4 pb-4 pt-2">
          {navLinks.map(l => (
            <a key={l.page} href={href(l.page)} onClick={() => setOpen(false)} className="block px-3 py-2 text-sm text-foreground hover:bg-muted rounded-md">{l.label}</a>
          ))}
          {account && <a href={account.href} onClick={() => setOpen(false)} className="block px-3 py-2 text-sm text-foreground hover:bg-muted rounded-md">{account.label}</a>}
          {portalReady && <a href={cta.href} onClick={() => setOpen(false)} className="block mt-2 text-center bg-primary text-primary-foreground text-sm px-4 py-2 rounded-lg">{cta.label}</a>}
        </div>
      )}
    </nav>
  );
}
