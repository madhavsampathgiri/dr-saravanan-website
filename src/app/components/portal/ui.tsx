import { useCallback, useEffect, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { friendlyError } from "../../../lib/supabase";
import type { BookingStatus, PatientStatus } from "../../../lib/types";
import { bookingStatusLabel } from "../../../lib/types";

export const display = { fontFamily: "var(--font-display)", fontWeight: 500 } as const;
export const inputCls =
  "w-full bg-input-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
export const btnPrimary = "bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm hover:bg-primary/90 disabled:opacity-50";
export const btnOutline = "border border-border px-4 py-2 rounded-lg text-sm hover:bg-muted disabled:opacity-50";
export const btnSmall = "text-xs border border-border px-3 py-1.5 rounded-lg hover:bg-muted disabled:opacity-50 inline-flex items-center gap-1";

export function PageTitle({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-foreground mb-1" style={{ ...display, fontSize: "1.7rem" }}>{title}</h1>
        {sub && <p className="text-muted-foreground text-sm">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`bg-card border border-border rounded-2xl p-5 ${className}`}>{children}</div>;
}

export function Page({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <div className={`p-4 sm:p-6 mx-auto ${wide ? "max-w-6xl" : "max-w-4xl"}`}>{children}</div>;
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground py-6" role="status">
      <Loader2 className="w-4 h-4 animate-spin" aria-hidden />{label}
    </div>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <div className="flex gap-2 text-sm text-destructive" role="alert">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden /><span>{friendlyError(error)}</span>
    </div>
  );
}

export function SuccessNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-2 text-sm text-primary" role="status">
      <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden /><span>{children}</span>
    </div>
  );
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) {
  const cls = tone === "warn" ? "bg-amber-50 border-amber-300 text-amber-900" : "bg-secondary/60 border-border text-foreground";
  return (
    <div className={`border rounded-xl px-4 py-3 text-sm flex gap-2 ${cls}`}>
      {tone === "warn" && <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />}
      <div>{children}</div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="text-sm text-muted-foreground border border-dashed border-border rounded-xl p-6 text-center">{children}</div>;
}

const statusTone: Record<string, string> = {
  booked: "bg-secondary text-primary",
  completed: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground line-through",
  no_show: "bg-amber-50 text-amber-800",
  new: "bg-amber-50 text-amber-800",
  confirmed: "bg-secondary text-primary",
  declined: "bg-muted text-muted-foreground",
};
const patientStatusLabel: Record<PatientStatus, string> = { new: "Awaiting confirmation", confirmed: "Confirmed", declined: "Declined" };

export function StatusPill({ status }: { status: BookingStatus | PatientStatus }) {
  const label = (bookingStatusLabel as Record<string, string>)[status] ?? patientStatusLabel[status as PatientStatus] ?? status;
  return <span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${statusTone[status] ?? "bg-muted"}`}>{label}</span>;
}

/** Load data once (and again on reload()). */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);
  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setData(await run()); } catch (e) { setError(e); } finally { setLoading(false); }
  }, [run]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload, setData };
}

/** Throw Supabase errors so callers can use try/catch. */
export function must<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data;
}

/** A password box with a Show/Hide button. Takes the same props as <input>. */
export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={shown ? "text" : "password"} className={`${inputCls} pr-16`} autoCapitalize="none" spellCheck={false} />
      <button type="button" onClick={() => setShown(s => !s)} aria-pressed={shown} aria-label={shown ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 px-3 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        {shown ? <EyeOff className="w-4 h-4" aria-hidden /> : <Eye className="w-4 h-4" aria-hidden />}{shown ? "Hide" : "Show"}
      </button>
    </div>
  );
}
