import { useCallback, useEffect, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { friendlyError } from "../../../lib/supabase";
import type { BookingStatus, PatientStatus } from "../../../lib/types";
import { bookingStatusLabel } from "../../../lib/types";
import { t } from "../../../lib/i18n";

export const display = { fontFamily: "var(--font-display)", fontWeight: 500 } as const;
export const inputCls =
  "w-full bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-ring";
export const btnPrimary = "btn-primary bg-primary text-primary-foreground px-5 py-2.5 rounded-xl text-base hover:bg-primary/95 disabled:opacity-50";
export const btnOutline = "bg-card border border-border px-5 py-2.5 rounded-xl text-base hover:bg-muted hover:border-primary/30 disabled:opacity-50";
export const btnSmall = "text-sm bg-card border border-border px-3.5 py-2 rounded-lg hover:bg-muted hover:border-primary/30 disabled:opacity-50 inline-flex items-center gap-1.5";

export function PageTitle({ title, sub, eyebrow, children }: { title: string; sub?: ReactNode; eyebrow?: string; children?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h1 className="text-foreground mb-1 tracking-tight" style={{ ...display, fontSize: "1.9rem", lineHeight: 1.2 }}>{title}</h1>
        {sub && <p className="text-muted-foreground text-base">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`surface rounded-2xl p-5 sm:p-6 ${className}`}>{children}</div>;
}

export function Page({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <div className={`page-in px-4 py-6 sm:px-8 sm:py-10 mx-auto ${wide ? "max-w-6xl" : "max-w-4xl"}`}>{children}</div>;
}

export function Spinner({ label, skeleton = true }: { label?: string; skeleton?: boolean }) {
  if (skeleton) return <Skeleton />;
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground py-6" role="status">
      <Loader2 className="w-4 h-4 animate-spin" aria-hidden />{label ?? t("Loading…")}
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
    <div className={`border rounded-2xl px-4 py-3.5 text-sm flex gap-2 leading-relaxed ${cls}`}>
      {tone === "warn" && <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />}
      <div>{children}</div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="text-sm text-muted-foreground border border-dashed border-primary/20 bg-secondary/20 rounded-2xl p-6 text-center">{children}</div>;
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
// Labels are English here and translated when shown.

export function StatusPill({ status }: { status: BookingStatus | PatientStatus }) {
  const label = (bookingStatusLabel as Record<string, string>)[status] ?? patientStatusLabel[status as PatientStatus] ?? status;
  return <span className={`text-xs px-2.5 py-1 rounded-full whitespace-nowrap ${statusTone[status] ?? "bg-muted"}`}>{t(label)}</span>;
}

/**
 * Data already fetched in this visit, by key. Pages show it straight away
 * and refresh it quietly in the background, so going back to a page is
 * instant. Cleared on log out.
 */
const cache = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();
export const clearCache = () => { cache.clear(); inflight.clear(); };

/** Start loading something before the page that needs it opens. */
export function prefetch<T>(key: string, fn: () => Promise<T>) {
  if (cache.has(key) || inflight.has(key)) return;
  const p = fn().then(v => { cache.set(key, v); return v; }).finally(() => inflight.delete(key));
  p.catch(() => {});
  inflight.set(key, p);
}

/** Load data once (and again on reload()). Give a cacheKey to reuse it across pages. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = [], cacheKey?: string) {
  const cached = cacheKey !== undefined && cache.has(cacheKey) ? (cache.get(cacheKey) as T) : null;
  const [data, setDataState] = useState<T | null>(cached);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(cached === null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);
  const reload = useCallback(async () => {
    if (cacheKey !== undefined && cache.has(cacheKey)) setDataState(cache.get(cacheKey) as T);
    else setLoading(true);
    setError(null);
    try {
      const pending = cacheKey !== undefined ? inflight.get(cacheKey) as Promise<T> | undefined : undefined;
      const v = pending ? await pending : await run();
      if (cacheKey !== undefined) cache.set(cacheKey, v);
      setDataState(v);
    } catch (e) { setError(e); } finally { setLoading(false); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, cacheKey]);
  useEffect(() => { reload(); }, [reload]);
  const setData = useCallback((u: T | null | ((d: T | null) => T | null)) => {
    setDataState(prev => {
      const next = typeof u === "function" ? (u as (d: T | null) => T | null)(prev) : u;
      if (cacheKey !== undefined) { if (next === null) cache.delete(cacheKey); else cache.set(cacheKey, next); }
      return next;
    });
  }, [cacheKey]);
  return { data, error, loading, reload, setData };
}

/** Grey placeholder lines shown while a list loads the first time. */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3 py-2" role="status" aria-label={t("Loading…")}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-12 rounded-xl bg-gradient-to-r from-muted via-secondary/60 to-muted bg-[length:200%_100%] animate-[shimmer_1.4s_ease-in-out_infinite]" style={{ opacity: 1 - i * 0.18 }} />
      ))}
    </div>
  );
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
      <input {...props} type={shown ? "text" : "password"} className={`${inputCls} pr-20`} autoCapitalize="none" spellCheck={false} />
      <button type="button" onClick={() => setShown(s => !s)} aria-pressed={shown} aria-label={shown ? t("Hide password") : t("Show password")}
        className="absolute inset-y-0 right-0 px-3 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        {shown ? <EyeOff className="w-4 h-4" aria-hidden /> : <Eye className="w-4 h-4" aria-hidden />}{shown ? t("Hide") : t("Show")}
      </button>
    </div>
  );
}
