import { useState, type FormEvent, type ReactNode } from "react";
import { db } from "../../../lib/supabase";
import { useAuth } from "../../../lib/auth";
import { ErrorNote, SuccessNote, display, inputCls, btnPrimary } from "../portal/ui";

/** Where Supabase email links send people back to. */
export const siteHome = () => window.location.origin + window.location.pathname;

function AuthCard({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) {
  return (
    <section className="py-14 sm:py-16">
      <div className="max-w-md mx-auto px-4">
        <h1 className="text-foreground mb-2" style={{ ...display, fontSize: "2rem" }}>{title}</h1>
        {sub && <p className="text-sm text-muted-foreground mb-6">{sub}</p>}
        <div className="bg-card border border-border rounded-2xl p-6">{children}</div>
      </div>
    </section>
  );
}

export function LoginPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(null);
    const { error } = await db().auth.signInWithPassword({ email: String(f.get("email")).trim(), password: String(f.get("password")) });
    setBusy(false);
    if (error) setError(error);
    // On success the app moves to the patient or doctor page by itself.
  }

  return (
    <AuthCard title="Log in" sub={<>For patients and the doctor. New here? <a href="#/book" className="text-primary underline">Book a discovery call</a> to create your login.</>}>
      <form className="space-y-4" onSubmit={onSubmit}>
        <div><label htmlFor="l-email" className="block text-sm mb-1.5">Email</label><input id="l-email" name="email" type="email" required autoComplete="email" className={inputCls} /></div>
        <div><label htmlFor="l-pw" className="block text-sm mb-1.5">Password</label><input id="l-pw" name="password" type="password" required autoComplete="current-password" className={inputCls} /></div>
        <ErrorNote error={error} />
        <button disabled={busy} className={`w-full ${btnPrimary}`}>{busy ? "Logging in…" : "Log in"}</button>
        <a href="#/forgot-password" className="block text-center text-sm text-primary hover:underline">Forgot your password?</a>
      </form>
    </AuthCard>
  );
}

export function ForgotPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    setBusy(true); setError(null);
    const { error } = await db().auth.resetPasswordForEmail(email, { redirectTo: siteHome() });
    setBusy(false);
    if (error) setError(error); else setSent(true);
  }

  return (
    <AuthCard title="Reset your password" sub="We'll email you a link to choose a new password.">
      {sent ? <SuccessNote>If that email has a login, a reset link is on its way. Please check your inbox and spam folder.</SuccessNote> : (
        <form className="space-y-4" onSubmit={onSubmit}>
          <div><label htmlFor="r-email" className="block text-sm mb-1.5">Email</label><input id="r-email" name="email" type="email" required autoComplete="email" className={inputCls} /></div>
          <ErrorNote error={error} />
          <button disabled={busy} className={`w-full ${btnPrimary}`}>{busy ? "Sending…" : "Send reset link"}</button>
        </form>
      )}
    </AuthCard>
  );
}

/** Shown after someone opens a password-reset link, and from "My details". */
export function NewPasswordForm({ onDone }: { onDone?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const pw = String(f.get("password"));
    if (pw !== String(f.get("confirm"))) { setError("The two passwords don't match."); return; }
    setBusy(true); setError(null);
    const { error } = await db().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { setError(error); return; }
    setDone(true); form.reset(); onDone?.();
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <div><label htmlFor="n-pw" className="block text-sm mb-1.5">New password</label><input id="n-pw" name="password" type="password" minLength={8} required autoComplete="new-password" className={inputCls} /></div>
      <div><label htmlFor="n-pw2" className="block text-sm mb-1.5">Type it again</label><input id="n-pw2" name="confirm" type="password" minLength={8} required autoComplete="new-password" className={inputCls} /></div>
      <ErrorNote error={error} />
      {done && <SuccessNote>Your password has been changed.</SuccessNote>}
      <button disabled={busy} className={btnPrimary}>{busy ? "Saving…" : "Save new password"}</button>
    </form>
  );
}

export function SetNewPasswordPage({ onDone }: { onDone: () => void }) {
  const { session } = useAuth();
  if (!session) return <AuthCard title="Link expired">This reset link has expired. Please <a className="text-primary underline" href="#/forgot-password">ask for a new one</a>.</AuthCard>;
  return <AuthCard title="Choose a new password"><NewPasswordForm onDone={onDone} /></AuthCard>;
}
