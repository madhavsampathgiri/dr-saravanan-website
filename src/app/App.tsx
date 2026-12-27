import { useEffect, useState } from "react";
import { PublicNav, navLinks } from "./components/layout/PublicNav";
import { HomePage, AboutPage, ConsultationsPage, EnquiryPage, PublicFooter } from "./components/public/ConsultPublic";
import { site } from "../content";

const pages = navLinks.map(l => l.page);
const readPage = () => {
  const p = window.location.hash.replace(/^#\/?/, "");
  return pages.includes(p) ? p : "home";
};

export default function App() {
  const [page, setPage] = useState(readPage);

  useEffect(() => {
    const onHash = () => { setPage(readPage()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const label = navLinks.find(l => l.page === page)?.label;
    document.title = page === "home" ? `${site.name} · ${site.tagline}` : `${label} · ${site.name}`;
  }, [page]);

  const navigate = (p: string) => { window.location.hash = p === "home" ? "/" : `/${p}`; };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <PublicNav currentPage={page} />
      <main className="flex-1">
        {page === "about" ? <AboutPage onNavigate={navigate} />
          : page === "consultations" ? <ConsultationsPage onNavigate={navigate} />
          : page === "enquiry" ? <EnquiryPage />
          : <HomePage onNavigate={navigate} />}
      </main>
      <PublicFooter />
    </div>
  );
}
