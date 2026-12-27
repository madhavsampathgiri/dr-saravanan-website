import { useState } from "react";
import { Menu, X, Leaf } from "lucide-react";
import { site } from "../../../content";

export const navLinks = [
  { label: "Home", page: "home" },
  { label: "About", page: "about" },
  { label: "Consultations", page: "consultations" },
  { label: "Enquiry", page: "enquiry" },
];

export function PublicNav({ currentPage }: { currentPage: string }) {
  const [open, setOpen] = useState(false);
  const href = (p: string) => (p === "home" ? "#/" : `#/${p}`);
  return (
    <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-border" aria-label="Main">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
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
        <a href="#/enquiry" className="hidden md:inline-block bg-primary text-primary-foreground text-sm px-4 py-2 rounded-lg hover:bg-primary/90">Send Enquiry</a>
        <button className="md:hidden p-2 text-muted-foreground" onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>
      {open && (
        <div className="md:hidden border-t border-border bg-white px-4 pb-4 pt-2">
          {navLinks.map(l => (
            <a key={l.page} href={href(l.page)} onClick={() => setOpen(false)} className="block px-3 py-2 text-sm text-foreground hover:bg-muted rounded-md">{l.label}</a>
          ))}
        </div>
      )}
    </nav>
  );
}
