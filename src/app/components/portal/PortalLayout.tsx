import { useState, type ElementType, type ReactNode } from "react";
import { LayoutDashboard, User, FileText, Upload, Calendar, Users, ClipboardList, Leaf, LogOut, Menu, Globe, CreditCard } from "lucide-react";
import { useAuth } from "../../../lib/auth";
import { portal, site } from "../../../content";

interface NavItem { icon: ElementType; label: string; route: string; locked?: boolean }

const patientNav = (declined: boolean): NavItem[] => [
  { icon: LayoutDashboard, label: "Dashboard", route: "patient" },
  { icon: Calendar, label: "Appointments", route: "patient/appointments" },
  { icon: FileText, label: "Health questionnaire", route: "patient/questionnaire", locked: declined },
  { icon: Upload, label: "Medical reports", route: "patient/reports", locked: declined },
  { icon: CreditCard, label: "Payments", route: "patient/payments" },
  { icon: User, label: "My details", route: "patient/profile" },
];

const doctorNav: NavItem[] = [
  { icon: LayoutDashboard, label: "Dashboard", route: "doctor" },
  { icon: Users, label: "Patients", route: "doctor/patients" },
  { icon: Calendar, label: "Weekly availability", route: "doctor/availability" },
  { icon: ClipboardList, label: "Appointments", route: "doctor/appointments" },
];

export function PortalLayout({ route, children }: { route: string; children: ReactNode }) {
  const { profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const isDoctor = profile?.role === "doctor";
  const nav = isDoctor ? doctorNav : patientNav(profile?.status === "declined");
  const name = profile?.full_name || profile?.email || "";
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(n => n[0]?.toUpperCase()).join("") || "•";
  const active = (r: string) => route === r || (r !== "patient" && r !== "doctor" && route.startsWith(r + "/"));

  const sidebar = (
    <div className="flex flex-col h-full relative z-10">
      <div className="px-5 py-5 border-b border-sidebar-border flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-full bg-white/10 ring-1 ring-white/20 flex items-center justify-center shrink-0"><Leaf className="w-4 h-4 text-white" aria-hidden /></div>
        <div>
          <div className="text-xs text-sidebar-foreground/70 leading-none">{isDoctor ? "Doctor portal" : "Patient portal"}</div>
          <div className="text-sm text-sidebar-foreground leading-tight mt-0.5" style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}>{site.name}</div>
        </div>
      </div>
      <div className="mx-3 my-3 px-3 py-2.5 rounded-xl bg-white/5 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center shrink-0 text-xs text-white shadow-sm">{initials}</div>
        <div className="min-w-0">
          <div className="text-sm text-sidebar-foreground truncate">{name}</div>
          <div className="text-xs text-sidebar-foreground/60">{isDoctor ? "Doctor" : "Patient"}</div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto py-2 px-3" aria-label="Portal">
        {nav.map(item => (
          <a key={item.route} href={`#/${item.route}`} onClick={() => setOpen(false)} aria-current={active(item.route) ? "page" : undefined}
            className="nav-item w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm mb-1 text-sidebar-foreground/75 hover:bg-white/5 hover:text-sidebar-foreground">
            <item.icon className="w-4 h-4 shrink-0" aria-hidden />
            <span className="flex-1">{item.label}</span>
            {item.locked && <span className="text-[10px] text-sidebar-foreground/50">locked</span>}
          </a>
        ))}
      </nav>
      <div className="px-2 py-2 border-t border-sidebar-border space-y-1">
        <a href="#/" className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-sm text-sidebar-foreground/70 hover:bg-white/5"><Globe className="w-4 h-4" aria-hidden />Public website</a>
        <button onClick={async () => { await signOut(); window.location.hash = "/"; }}
          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-sm text-sidebar-foreground/70 hover:bg-white/5"><LogOut className="w-4 h-4" aria-hidden />Log out</button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <aside className="hidden md:flex w-64 shrink-0 flex-col hero-panel">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-64 hero-panel flex flex-col">{sidebar}</aside>
        </div>
      )}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="md:hidden bg-card/90 backdrop-blur border-b border-border h-14 flex items-center px-4 gap-3 shrink-0">
          <button className="p-1.5 rounded-md hover:bg-muted" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="w-5 h-5" /></button>
          <span className="text-sm" style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}>{isDoctor ? "Doctor portal" : "Patient portal"}</span>
        </header>
        {portal.testMode && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-xs px-4 py-2 text-center">
            Test version: please use made-up details only, not real health information.
          </div>
        )}
        <main className="flex-1 overflow-y-auto" key={route}>{children}</main>
      </div>
    </div>
  );
}
