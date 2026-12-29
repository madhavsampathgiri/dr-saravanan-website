import { useState, type FormEvent } from "react";
import { CheckCircle, Info, PhoneCall } from "lucide-react";
import { db, friendlyError } from "../../../lib/supabase";
import { useAuth } from "../../../lib/auth";
import { when } from "../../../lib/time";
import type { Slot } from "../../../lib/types";
import { discoveryCall, enquiry, site } from "../../../content";
import { SlotPicker } from "../portal/SlotPicker";
import { PasswordInput, ErrorNote, display, inputCls, btnPrimary } from "../portal/ui";
import { siteHome } from "../auth/AuthPages";
import { CountryOptions, bookCallLabel } from "./ConsultPublic";
import { t, inEnglish } from "../../../lib/i18n";

/** Let the clinic know by email (via the enquiry form service). No health details are sent. */
export async function notifyClinic(subject: string, fields: Record<string, string>) {
  if (!enquiry.formEndpoint) return;
  try {
    await fetch(enquiry.formEndpoint, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ _subject: subject, ...fields }),
    });
  } catch { /* the booking is saved either way */ }
}

export function BookDiscoveryPage() {
  const { session, profile } = useAuth();
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [done, setDone] = useState<null | { at: string; needsEmailConfirm: boolean }>(null);

  function failed(e: unknown) {
    setError(e);
    if (/taken|no longer available/i.test(inEnglish(() => friendlyError(e)))) { setSlot(null); setReloadKey(k => k + 1); }
  }

  async function bookAsSignedIn() {
    if (!slot) return;
    setBusy(true); setError(null);
    const { error } = await db().rpc("book_slot", { p_slot: slot.id });
    setBusy(false);
    if (error) return failed(error);
    notifyClinic("New discovery call booked", { name: profile?.full_name ?? "", email: profile?.email ?? "", phone: profile?.phone ?? "", country: profile?.country ?? "", time: inEnglish(() => when(slot.starts_at, false)) });
    setDone({ at: slot.starts_at, needsEmailConfirm: false });
  }

  async function signUpAndBook(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!slot) { setError(t("Please choose a time first.")); return; }
    const f = new FormData(e.currentTarget);
    const fields = {
      full_name: String(f.get("name")).trim(),
      phone: String(f.get("phone")).trim(),
      country: String(f.get("country")),
    };
    const email = String(f.get("email")).trim();
    setBusy(true); setError(null);
    const { data, error } = await db().auth.signUp({
      email,
      password: String(f.get("password")),
      options: { emailRedirectTo: siteHome(), data: { ...fields, slot_id: slot.id } },
    });
    setBusy(false);
    if (error) return failed(error);
    // Supabase hides whether an email is already registered: no new identity means it was.
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      setError(t("This email already has a login. Please log in, then book your call from your dashboard."));
      return;
    }
    notifyClinic("New discovery call booked", { name: fields.full_name, email, phone: fields.phone, country: fields.country, time: inEnglish(() => when(slot.starts_at, false)) });
    setDone({ at: slot.starts_at, needsEmailConfirm: !data.session });
  }

  if (done) {
    return (
      <section className="py-14 sm:py-16">
        <div className="max-w-xl mx-auto px-4">
          <div className="surface rounded-2xl p-8 text-center" role="status">
            <CheckCircle className="w-10 h-10 text-primary mx-auto mb-3" aria-hidden />
            <h1 className="text-foreground mb-2" style={{ ...display, fontSize: "1.6rem" }}>{t("Your discovery call is booked")}</h1>
            <p className="text-lg text-foreground mb-4">{when(done.at)}</p>
            <p className="text-base text-muted-foreground mb-4">{t(discoveryCall.how)}</p>
            {done.needsEmailConfirm ? (
              <p className="text-base text-foreground">{t("We've emailed you a link to confirm your email address. Open it to activate your patient login.")}</p>
            ) : (
              <a href="#/patient" className={btnPrimary + " inline-block text-lg px-6 py-3"}>{t("Go to my dashboard")}</a>
            )}
          </div>
        </div>
      </section>
    );
  }

  const signedInPatient = session && profile?.role === "patient";

  return (
    <section className="py-14 sm:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <h1 className="text-foreground mb-2" style={{ ...display, fontSize: "2rem" }}>{bookCallLabel()}</h1>
        <p className="text-base text-muted-foreground mb-6 max-w-2xl">{t(discoveryCall.summary)}</p>

        <div className="surface rounded-2xl p-6 mb-6">
          <h2 className="text-lg mb-4 flex items-center gap-2" style={{ fontWeight: 600 }}><span className="w-8 h-8 rounded-full bg-primary text-white text-base flex items-center justify-center">1</span>{t("Choose a time")}<PhoneCall className="w-4 h-4 text-primary" aria-hidden /></h2>
          <SlotPicker kind="discovery" selected={slot} onSelect={s => { setSlot(s); setError(null); }} reloadKey={reloadKey} />
        </div>

        {signedInPatient ? (
          <div className="surface rounded-2xl p-6 space-y-4">
            <p className="text-base">{t("Booking as")} <strong>{profile?.full_name || profile?.email}</strong>.</p>
            <ErrorNote error={error} />
            <button onClick={bookAsSignedIn} disabled={!slot || busy} className={btnPrimary}>{busy ? t("Booking…") : slot ? t("Book {time}", { time: when(slot.starts_at, false) }) : t("Choose a time above")}</button>
          </div>
        ) : session ? (
          <p className="text-base text-muted-foreground">{t("You're logged in as the doctor. Patients book from this page.")}</p>
        ) : (
          <form className="surface rounded-2xl p-6 space-y-4" onSubmit={signUpAndBook}>
            <h2 className="text-lg flex items-center gap-2" style={{ fontWeight: 600 }}><span className="w-8 h-8 rounded-full bg-primary text-white text-base flex items-center justify-center">2</span>{t("Your details")}</h2>
            <p className="text-sm text-muted-foreground -mt-2">{t("This creates your patient login.")} <a href="#/login" className="text-primary underline">{t("Already have one? Log in first.")}</a></p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div><label htmlFor="b-name" className="block text-base mb-1.5">{t("Full name")}</label><input id="b-name" name="name" required maxLength={120} autoComplete="name" className={inputCls} /></div>
              <div><label htmlFor="b-phone" className="block text-base mb-1.5">{t("Phone (with country code)")}</label><input id="b-phone" name="phone" type="tel" required maxLength={40} autoComplete="tel" placeholder="+91 …" className={inputCls} /></div>
              <div><label htmlFor="b-email" className="block text-base mb-1.5">{t("Email")}</label><input id="b-email" name="email" type="email" required autoComplete="email" className={inputCls} /></div>
              <div>
                <label htmlFor="b-country" className="block text-base mb-1.5">{t("Country of residence")}</label>
                <select id="b-country" name="country" className={inputCls}><CountryOptions /></select>
              </div>
              <div className="sm:col-span-2"><label htmlFor="b-pw" className="block text-base mb-1.5">{t("Choose a password (at least 8 characters)")}</label><PasswordInput id="b-pw" name="password" minLength={8} required autoComplete="new-password" /></div>
            </div>
            <label className="flex gap-3 text-sm text-muted-foreground">
              <input type="checkbox" required className="mt-0.5 w-5 h-5 accent-primary shrink-0" />
              <span>{t("I agree that {name}'s clinic may store these details to arrange my call and contact me.", { name: t(site.name) })}
                {enquiry.privacyNoticeUrl && <> <a href={enquiry.privacyNoticeUrl} className="underline" target="_blank" rel="noreferrer">{t("Privacy notice")}</a>.</>}</span>
            </label>
            <ErrorNote error={error} />
            <button disabled={busy || !slot} className={`w-full ${btnPrimary} py-3 text-lg`}>{busy ? t("Booking…") : slot ? t("Book {time}", { time: when(slot.starts_at, false) }) : t("Choose a time above")}</button>
          </form>
        )}

        <div className="mt-6 flex gap-2 text-sm text-muted-foreground">
          <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
          {t("A discovery call is not for medical emergencies. In an emergency, contact your local emergency services.")}
        </div>
      </div>
    </section>
  );
}
