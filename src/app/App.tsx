import { useEffect, useState } from "react";
import { PublicNav, navLinks } from "./components/layout/PublicNav";
import { HomePage, AboutPage, ConsultationsPage, EnquiryPage, PublicFooter } from "./components/public/ConsultPublic";
import { BookDiscoveryPage } from "./components/public/BookDiscovery";
import { LoginPage, ForgotPasswordPage, SetNewPasswordPage } from "./components/auth/AuthPages";
import { PortalLayout } from "./components/portal/PortalLayout";
import { Spinner } from "./components/portal/ui";
import { prefetchSlots } from "./components/portal/SlotPicker";
import { PatientDashboard, PatientAppointments, PatientProfile } from "./components/patient/PatientPages";
import { HealthQuestionnairePage, ReportsPage } from "./components/patient/HealthPages";
import { PaymentsPage } from "./components/patient/PaymentsPage";
import { DoctorDashboard, DoctorPatients, DoctorPatientRecord, DoctorAvailability, DoctorAppointments } from "./components/doctor/DoctorPages";
import { AuthProvider, useAuth } from "../lib/auth";
import { portalReady } from "../lib/supabase";
import { site } from "../content";
import { t, useLang } from "../lib/i18n";
import { TamilReviewPage } from "./components/public/TamilReview";

/** The route is the part of the address after "#/", without any "?…". */
const readRoute = () => {
  const h = window.location.hash.replace(/^#\/?/, "");
  // Supabase email links come back as "#access_token=…"; that is not a route.
  if (/^(access_token|error|type)=/.test(h)) return "";
  return h.split("?")[0].replace(/\/+$/, "");
};
/** Set by index.html before Supabase reads (and clears) the link's tokens. */
let fromEmailLink = Boolean((window as unknown as { __fromEmailLink?: boolean }).__fromEmailLink);
const go = (r: string) => { window.location.hash = r ? `/${r}` : "/"; };

const publicTitles: Record<string, string> = Object.fromEntries(navLinks.map(l => [l.page, l.label]));
Object.assign(publicTitles, { book: "Book a discovery call", login: "Log in", "forgot-password": "Reset password", "reset-password": "New password" });
const portalRoutes = ["login", "book", "forgot-password", "reset-password"];

function Router() {
  const [route, setRoute] = useState(readRoute);
  const { ready, session, profile, recovering, endRecovery } = useAuth();
  // Re-draws every screen when English/Tamil or text size changes. Nothing
  // is remounted, so whatever someone has typed stays in place.
  const lang = useLang();

  useEffect(() => {
    const onHash = () => { setRoute(readRoute()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const home = profile?.role === "doctor" ? "doctor" : "patient";

  // Find open times in the background so the booking pages open without waiting.
  useEffect(() => {
    if (!portalReady || !ready || profile?.role === "doctor") return;
    prefetchSlots(profile?.status === "confirmed" ? "consultation" : "discovery");
  }, [ready, profile?.role, profile?.status]);
  const area = route.split("/")[0];

  // Move people to the right place once we know who they are.
  useEffect(() => {
    if (!ready) return;
    if (recovering && route !== "reset-password") return go("reset-password");
    if (session && profile && (route === "login" || fromEmailLink)) { fromEmailLink = false; return go(home); }
    if (session && profile && (area === "patient" || area === "doctor") && area !== home) return go(home);
    if (!session && (area === "patient" || area === "doctor")) return go("login");
  }, [ready, session, profile, recovering, route, area, home]);

  useEffect(() => {
    const label = publicTitles[route] ?? (area === "doctor" ? "Doctor portal" : area === "patient" ? "Patient portal" : undefined);
    document.title = !route || route === "home" || !label ? `${site.name} · ${t(site.tagline)}` : `${t(label)} · ${site.name}`;
  }, [route, area, lang]);

  if (portalReady && (area === "patient" || area === "doctor")) {
    if (!ready || (session && !profile)) return <div className="p-8"><Spinner /></div>;
    if (!session || profile?.role !== (area === "doctor" ? "doctor" : "patient")) return null;
    const sub = route.split("/").slice(1);
    let page;
    if (area === "doctor") {
      page = sub[0] === "patients" && sub[1] ? <DoctorPatientRecord id={sub[1]} />
        : sub[0] === "patients" ? <DoctorPatients />
        : sub[0] === "availability" ? <DoctorAvailability />
        : sub[0] === "appointments" ? <DoctorAppointments />
        : <DoctorDashboard />;
    } else {
      page = sub[0] === "appointments" ? <PatientAppointments />
        : sub[0] === "questionnaire" ? <HealthQuestionnairePage />
        : sub[0] === "reports" ? <ReportsPage />
        : sub[0] === "profile" ? <PatientProfile />
        : sub[0] === "payments" ? <PaymentsPage />
        : <PatientDashboard />;
    }
    return <PortalLayout route={route}>{page}</PortalLayout>;
  }

  const p = portalReady || !portalRoutes.includes(route) ? route : "home";
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <PublicNav currentPage={p || "home"} />
      <main className="flex-1 page-in" key={p}>
        {p === "about" ? <AboutPage onNavigate={go} />
          : p === "consultations" ? <ConsultationsPage onNavigate={go} />
          : p === "enquiry" ? <EnquiryPage />
          : p === "book" ? <BookDiscoveryPage />
          : p === "login" ? (ready ? <LoginPage /> : <div className="p-8"><Spinner /></div>)
          : p === "forgot-password" ? <ForgotPasswordPage />
          : p === "tamil-check" ? <TamilReviewPage />
          : p === "reset-password" ? <SetNewPasswordPage onDone={() => { endRecovery(); setTimeout(() => go(home), 1200); }} />
          : <HomePage onNavigate={go} />}
      </main>
      <PublicFooter />
    </div>
  );
}

export default function App() {
  return <AuthProvider><Router /></AuthProvider>;
}
