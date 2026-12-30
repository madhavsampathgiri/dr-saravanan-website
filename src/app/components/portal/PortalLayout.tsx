import { useState, type ElementType, type ReactNode } from "react";
import { LayoutDashboard, User, FileText, Upload, Calendar, Users, ClipboardList, Leaf, LogOut, Menu, Globe, CreditCard, ChevronLeft, X } from "lucide-react";
import { useAuth } from "../../../lib/auth";
import { portal, site } from "../../../content";
import { t, tShort, useLang } from "../../../lib/i18n";
import { LanguageSwitch, TextSizeSwitch } from "../layout/Prefs";

/** `label` is English and translated when shown; `short` is the label in the phone tab bar. */
interface NavItem { icon: ElementType; label: string; short?: string; route: string; locked?: boolean; tab?: boolean }

const patientNav = (declined: boolean): NavItem[] => [
  { icon: LayoutDashboard, label: "Dashboard", short: "Home", route: "patient", tab: true },
  { icon: Calendar, label: "Appointments", route: "patient/appointments", tab: true },
  { icon: FileText, label: "Health questionnaire", short: "Health form", route: "patient/questionnaire", locked: declined, tab: true },
  { icon: Upload, label: "Medical reports", short: "Reports", route: "patient/reports", locked: declined },
  { icon: CreditCard, label: "Payments", route: "patient/payments", tab: true },
  { icon: User, label: "My details", route: "patient/profile" },
];

const doctorNav: NavItem[] = [
  { icon: LayoutDashboard, label: "Dashboard", short: "Home", route: "doctor", tab: true },
  { icon: Users, label: "Patients", route: "doctor/patients", tab: true },
  { icon: ClipboardList, label: "Appointments", route: "doctor/appointments", tab: true },
  { icon: Calendar, label: "Weekly availability", short: "Availability", route: "doctor/availability", tab: true },
];

export function PortalLayout({ route, children }: { route: string; children: ReactNode }) {
  const { profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  // Tamil words are longer, so in Tamil the side menu appears only from laptop width
  // (tablets get the phone layout with tabs). English keeps its tablet layout.
  const ta = useLang() === "ta";
  const bp = (en: string, tam: string) => (ta ? tam : en);
  const isDoctor = profile?.role === "doctor";
  const nav = isDoctor ? doctorNav : patientNav(profile?.status === "declined");
  const name = profile?.full_name || profile?.email || "";
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(n => n[0]?.toUpperCase()).join("") || "•";
  const active = (r: string) => route === r || (r !== "patient" && r !== "doctor" && route.startsWith(r + "/"));
  const home = isDoctor ? "doctor" : "patient";
  const current = nav.find(i => active(i.route));
  const portalName = isDoctor ? t("Doctor portal") : t("Patient portal");

  const sidebar = (
    <div className="flex flex-col h-full relative z-10">
      <div className="px-4 py-4 border-b border-sidebar-border flex items-center gap-2.5">
        <div className="w-10 h-10 rounded-full bg-white/10 ring-1 ring-white/20 flex items-center justify-center shrink-0"><Leaf className="w-4 h-4 text-white" aria-hidden /></div>
        <div className="flex-1 min-w-0">
          <div className="text-sm text-sidebar-foreground/75 leading-none">{portalName}</div>
          <div className="text-base text-sidebar-foreground leading-tight mt-1" style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}>{site.name}</div>
        </div>
        <button className={`${bp("md:hidden", "lg:hidden")} p-2 rounded-lg text-white/80 hover:bg-white/10`} onClick={() => setOpen(false)} aria-label={t("Close")}><X className="w-5 h-5" /></button>
      </div>
      <div className="mx-3 my-3 px-3 py-2.5 rounded-xl bg-white/[0.07] ring-1 ring-white/10 flex items-center gap-2.5">
        <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center shrink-0 text-sm text-white shadow-sm">{initials}</div>
        <div className="min-w-0">
          <div className="text-base text-sidebar-foreground truncate">{name}</div>
          <div className="text-sm text-sidebar-foreground/65">{isDoctor ? t("Doctor") : t("Patient")}</div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto py-2 px-3" aria-label="Portal">
        {nav.map(item => (
          <a key={item.route} href={`#/${item.route}`} onClick={() => setOpen(false)} aria-current={active(item.route) ? "page" : undefined}
            className="nav-item w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-base mb-1 leading-snug text-sidebar-foreground/85 hover:bg-white/5 hover:text-sidebar-foreground">
            <item.icon className="w-5 h-5 shrink-0" aria-hidden />
            <span className="flex-1">{t(item.label)}</span>
            {item.locked && <span className="text-xs text-sidebar-foreground/55">{t("locked")}</span>}
          </a>
        ))}
      </nav>
      <div className="px-3 py-3 border-t border-sidebar-border space-y-1">
        <a href="#/" className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-base text-sidebar-foreground/80 hover:bg-white/5"><Globe className="w-5 h-5" aria-hidden />{t("Public website")}</a>
        <button onClick={async () => { await signOut(); window.location.hash = "/"; }}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-base text-sidebar-foreground/80 hover:bg-white/5"><LogOut className="w-5 h-5" aria-hidden />{t("Log out")}</button>
      </div>
    </div>
  );

  const tabs = nav.filter(i => i.tab);

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <aside className={`hidden ${bp("md:flex", "lg:flex")} w-64 shrink-0 flex-col hero-panel`}>{sidebar}</aside>
      {open && (
        <div className={`fixed inset-0 z-50 ${bp("md:hidden", "lg:hidden")}`}>
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-[85%] max-w-xs hero-panel flex flex-col">{sidebar}</aside>
        </div>
      )}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar on every screen: menu (phones), back to the dashboard, language and text size. */}
        <header className="bg-card/90 backdrop-blur border-b border-border min-h-16 flex items-center px-3 sm:px-6 gap-2 shrink-0">
          <button className={`${bp("md:hidden", "lg:hidden")} inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-white shrink-0`} onClick={() => setOpen(true)}>
            <Menu className="w-5 h-5" aria-hidden /><span className="text-sm">{t("Menu")}</span>
          </button>
          {route !== home ? (
            <a href={`#/${home}`} className={`hidden ${bp("md:inline-flex", "lg:inline-flex")} items-center gap-1 text-base text-primary hover:underline underline-offset-4`}>
              <ChevronLeft className="w-5 h-5" aria-hidden />{t("Back to dashboard")}
            </a>
          ) : (
            <span className={`hidden ${bp("md:inline", "lg:inline")} text-base text-muted-foreground`}>{portalName}</span>
          )}
          <div className="ml-auto flex items-center gap-2 shrink-0">
            <LanguageSwitch compact />
            <TextSizeSwitch />
          </div>
        </header>
        {portal.testMode && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-sm px-4 py-2 text-center">
            {t("Test version: please use made-up details only, not real health information.")}
          </div>
        )}
        <main className={`flex-1 overflow-y-auto pb-20 ${bp("md:pb-0", "lg:pb-0")}`} key={route}>
          {route !== home && current && (
            <a href={`#/${home}`} className={`${bp("md:hidden", "lg:hidden")} inline-flex items-center gap-1 text-base text-primary px-4 pt-4`}><ChevronLeft className="w-5 h-5" aria-hidden />{t("Back to dashboard")}</a>
          )}
          {children}
        </main>
        {/* Phones: large tabs along the bottom for the main pages. */}
        <nav className={`tabbar ${bp("md:hidden", "lg:hidden")} fixed bottom-0 inset-x-0 z-40 bg-card border-t border-border grid shadow-[0_-4px_16px_-8px_rgba(18,53,45,0.2)]`}
          style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`, paddingBottom: "env(safe-area-inset-bottom)" }} aria-label={t("Main pages")}>
          {tabs.map(item => (
            <a key={item.route} href={`#/${item.route}`} aria-current={active(item.route) ? "page" : undefined}
              className="flex flex-col items-center justify-center gap-0.5 py-2 text-muted-foreground min-h-16">
              <span className="tab-dot rounded-full px-3 py-1"><item.icon className="w-5 h-5" aria-hidden /></span>
              <span className="text-xs leading-tight text-center px-0.5">{tShort(item.short ?? item.label)}</span>
            </a>
          ))}
        </nav>
      </div>
    </div>
  );
}
