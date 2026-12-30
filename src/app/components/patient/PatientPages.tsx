import { useState, type FormEvent } from "react";
import { Calendar, CheckCircle, Circle, Video, X, Lock, PhoneCall, ArrowRight, ChevronRight, FileText, Upload, CreditCard, User } from "lucide-react";
import { t, inEnglish } from "../../../lib/i18n";
import { db, friendlyError } from "../../../lib/supabase";
import { useAuth } from "../../../lib/auth";
import { when, isPast, istLongDay } from "../../../lib/time";
import { kindLabel, type Booking, type Slot } from "../../../lib/types";
import { consultation, discoveryCall, fees } from "../../../content";
import { useLedger, consultationFee, currencyFor, money } from "../../../lib/payments";
import { SlotPicker } from "../portal/SlotPicker";
import { notifyClinic } from "../public/BookDiscovery";
import { CountryOptions } from "../public/ConsultPublic";
import { NewPasswordForm } from "../auth/AuthPages";
import {
  Card, Empty, ErrorNote, Notice, Page, PageTitle, Spinner, StatusPill, SuccessNote,
  btnOutline, btnPrimary, btnSmall, display, inputCls, must, useLoad,
} from "../portal/ui";

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

export function useMyBookings() {
  const { profile } = useAuth();
  return useLoad(async () => {
    if (!profile) return [] as Booking[];
    return must(await db().from("bookings").select("*").eq("patient_id", profile.id).order("starts_at")) as Booking[];
  }, [profile?.id], `pt:bookings:${profile?.id}`);
}

function useMyProgress() {
  const { profile } = useAuth();
  return useLoad(async () => {
    if (!profile || profile.status === "declined") return { questionnaire: false, reports: 0 };
    const [q, r] = await Promise.all([
      db().from("questionnaires").select("submitted_at").eq("patient_id", profile.id).maybeSingle(),
      db().from("reports").select("id", { count: "exact", head: true }).eq("patient_id", profile.id),
    ]);
    return { questionnaire: Boolean(q.data?.submitted_at), reports: r.count ?? 0 };
  }, [profile?.id, profile?.status], `pt:progress:${profile?.id}:${profile?.status}`);
}

function BookingRow({ b, onCancel }: { b: Booking; onCancel?: () => void }) {
  const upcoming = b.status === "booked" && !isPast(b.starts_at);
  return (
    <div className="surface rounded-2xl p-4 flex flex-wrap items-center gap-3 text-base">
      {b.kind === "discovery" ? <PhoneCall className="w-5 h-5 text-primary" aria-hidden /> : <Calendar className="w-5 h-5 text-primary" aria-hidden />}
      <div className="flex-1 min-w-[min(12rem,100%)] break-words">
        <div className="text-base text-foreground">{when(b.starts_at)}</div>
        <div className="text-sm text-muted-foreground">{kindLabel(b.kind)} · {t("{n} minutes", { n: b.minutes })}</div>
      </div>
      <StatusPill status={b.status} />
      {upcoming && b.meeting_link && (
        <a href={b.meeting_link} target="_blank" rel="noreferrer" className="text-base bg-primary text-white px-4 py-2 rounded-xl inline-flex items-center gap-1.5"><Video className="w-4 h-4" aria-hidden />{t("Join Zoom")}</a>
      )}
      {upcoming && !b.meeting_link && <span className="text-sm text-muted-foreground">{t("Zoom link coming soon")}</span>}
      {upcoming && onCancel && <button onClick={onCancel} className={btnSmall}><X className="w-3 h-3" aria-hidden />{t("Cancel")}</button>}
    </div>
  );
}

export function PatientDashboard() {
  const { profile } = useAuth();
  const { data: bookings, loading } = useMyBookings();
  const { data: progress } = useMyProgress();
  const { ledger } = useLedger(profile?.id);
  if (!profile) return null;
  const next = bookings?.find(b => b.status === "booked" && !isPast(b.starts_at));
  const hadDiscovery = bookings?.some(b => b.kind === "discovery" && b.status !== "cancelled");
  const hadConsultation = bookings?.some(b => b.kind === "consultation" && b.status !== "cancelled");
  const first = profile.full_name.split(" ")[0];
  const declined = profile.status === "declined";
  const subActive = Boolean(ledger.subscription && new Date(ledger.subscription.renewsAt) > new Date());
  const unpaid = subActive ? 0 : (bookings ?? []).filter(b => b.kind === "consultation" && (b.status === "booked" || b.status === "completed") && !ledger.receipts.some(r => r.bookingId === b.id)).length;
  const cur = currencyFor(profile.country);

  // The one thing to do next, shown large at the top.
  const todo: null | { title: string; text: string; href?: string; button?: string } =
    declined ? null
    : !hadDiscovery && profile.status === "new" ? { title: t("Book your discovery call"), text: t("Choose a time that suits you for a short first call with Dr. Saravanan."), href: "#/book", button: t("Choose a time") }
    : progress && !progress.questionnaire ? { title: t("Fill in your health questionnaire"), text: t("A few questions about your health, so Dr. Saravanan can prepare. You can save it and finish later."), href: "#/patient/questionnaire", button: t("Open the questionnaire") }
    : progress && !progress.reports ? { title: t("Upload your medical reports"), text: t("If you have recent test results, scans or prescriptions, add them here. A clear photo from your phone is fine."), href: "#/patient/reports", button: t("Upload reports") }
    : profile.status === "new" ? { title: t("Dr. Saravanan will confirm you after your call"), text: t("Nothing to do for now. After your discovery call, consultation booking opens here.") }
    : profile.status === "confirmed" && !hadConsultation ? { title: t("Book your consultation"), text: t("You are confirmed. Choose a time for your consultation."), href: "#/patient/appointments", button: t("Choose a time") }
    : unpaid > 0 ? { title: t("Pay for your consultation"), text: t("You have {amount} to pay.", { amount: money(unpaid * consultationFee(cur).total, cur) }), href: "#/patient/payments", button: t("Pay now") }
    : null;

  const tiles = [
    { icon: Calendar, title: t("Appointments"), text: t("See, book or cancel your calls"), href: "#/patient/appointments" },
    { icon: FileText, title: t("Health questionnaire"), text: t("Questions about your health"), href: "#/patient/questionnaire", locked: declined },
    { icon: Upload, title: t("Medical reports"), text: t("Send your test results"), href: "#/patient/reports", locked: declined },
    { icon: CreditCard, title: t("Payments"), text: t("Fees and receipts"), href: "#/patient/payments" },
    { icon: User, title: t("My details"), text: t("Name, phone and password"), href: "#/patient/profile" },
  ].filter(x => !x.locked);

  return (
    <Page>
      <PageTitle eyebrow={istLongDay(new Date())} title={first ? t("Welcome, {name}", { name: first }) : t("Welcome")} sub={t("Your appointments and what to do next.")} />

      {profile.status === "declined" && (
        <div className="mb-4"><Notice>{t("Dr. Saravanan's clinic has let you know by email about the next steps. Please contact the clinic if you have questions.")}</Notice></div>
      )}

      {todo && (
        <div className="surface rounded-2xl p-5 sm:p-6 mb-4 ring-2 ring-accent/40 flex flex-wrap items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-accent/15 text-accent flex items-center justify-center shrink-0"><ArrowRight className="w-6 h-6" aria-hidden /></div>
          <div className="flex-1 min-w-[min(14rem,100%)]">
            <div className="text-sm text-accent mb-0.5" style={{ fontWeight: 600 }}>{t("What to do next")}</div>
            <div className="text-xl text-foreground mb-1" style={display}>{todo.title}</div>
            <p className="text-base text-muted-foreground">{todo.text}</p>
          </div>
          {todo.href && <a href={todo.href} className={`${btnPrimary} inline-flex items-center gap-2 text-lg px-6 py-3`}>{todo.button}<ArrowRight className="w-5 h-5" aria-hidden /></a>}
        </div>
      )}

      <div className="grid md:grid-cols-[1.3fr_1fr] gap-4 mb-4">
        <Card>
          <div className="text-sm text-muted-foreground mb-2" style={{ fontWeight: 600 }}>{t("Next appointment")}</div>
          {loading && !bookings ? <Spinner /> : next ? (
            <>
              <div className="text-xl text-foreground mb-1" style={display}>{when(next.starts_at)}</div>
              <div className="text-base text-muted-foreground mb-4">{kindLabel(next.kind)} · {t("{n} minutes", { n: next.minutes })}</div>
              <div className="flex flex-wrap gap-2">
                {next.meeting_link
                  ? <a href={next.meeting_link} target="_blank" rel="noreferrer" className={`${btnPrimary} inline-flex items-center gap-2 text-lg px-6 py-3`}><Video className="w-5 h-5" aria-hidden />{t("Join Zoom call")}</a>
                  : <p className="text-sm text-muted-foreground">{next.kind === "discovery" ? t(discoveryCall.how) : t("The Zoom link will appear here before your consultation.")}</p>}
              </div>
            </>
          ) : (
            <>
              <p className="text-base text-muted-foreground mb-4">{t("You have no upcoming appointments.")}</p>
              {!hadDiscovery && profile.status === "new" && <a href="#/book" className={btnPrimary + " inline-block"}>{t("Book a discovery call")}</a>}
              {profile.status === "confirmed" && <a href="#/patient/appointments" className={btnPrimary + " inline-block"}>{t("Book a consultation")}</a>}
            </>
          )}
        </Card>
        <Card>
          <div className="text-sm text-muted-foreground mb-3" style={{ fontWeight: 600 }}>{t("Your steps")}</div>
          <ol className="space-y-2.5 text-base">
            <Step done={Boolean(hadDiscovery)} label={t("Book a discovery call")} href={hadDiscovery ? undefined : "#/book"} />
            <Step done={Boolean(progress?.questionnaire)} locked={declined} label={t("Fill in the health questionnaire")} href="#/patient/questionnaire" />
            <Step done={Boolean(progress?.reports)} locked={declined} label={t("Upload recent medical reports")} href="#/patient/reports" />
            <Step done={profile.status === "confirmed"} label={t("Dr. Saravanan confirms you as a patient")} note={profile.status === "new" ? t("after your call") : undefined} />
            <Step done={Boolean(hadConsultation)} locked={profile.status !== "confirmed"} label={t("Book a consultation")} href="#/patient/appointments" />
          </ol>
        </Card>
      </div>

      {unpaid > 0 && (
        <div className="mb-4"><Notice>
          {t(unpaid > 1 ? "You have {amount} to pay for {n} consultations." : "You have {amount} to pay for {n} consultation.", { amount: money(unpaid * consultationFee(cur).total, cur), n: unpaid })}{" "}
          <a href="#/patient/payments" className="text-primary underline">{t("Pay now")}</a>
        </Notice></div>
      )}

      {profile.status === "new" && (
        <div className="mb-4"><Notice>{t("You can fill in the health questionnaire and upload recent reports now, so Dr. Saravanan can read them before your call. After the call, Dr. Saravanan confirms whether a consultation is right for you, and consultation booking opens here.")}</Notice></div>
      )}

      <h2 className="text-base mt-6 mb-3" style={{ fontWeight: 600 }}>{t("Go to")}</h2>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3">
        {tiles.map(x => (
          <a key={x.href} href={x.href} className="surface lift rounded-2xl p-4 flex items-center gap-3">
            <span className="w-11 h-11 rounded-full bg-secondary text-primary flex items-center justify-center shrink-0"><x.icon className="w-5 h-5" aria-hidden /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-base text-foreground" style={{ fontWeight: 600 }}>{x.title}</span>
              <span className="block text-sm text-muted-foreground">{x.text}</span>
            </span>
            <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" aria-hidden />
          </a>
        ))}
      </div>
    </Page>
  );
}

function Step({ done, label, href, locked, note }: { done: boolean; label: string; href?: string; locked?: boolean; note?: string }) {
  const icon = done ? <CheckCircle className="w-5 h-5 text-primary shrink-0" aria-hidden /> : locked ? <Lock className="w-5 h-5 text-muted-foreground/60 shrink-0" aria-hidden /> : <Circle className="w-5 h-5 text-accent shrink-0" aria-hidden />;
  const text = <span className={done || locked ? "text-muted-foreground" : "text-foreground"}>{label}{note && <span className="text-sm text-muted-foreground"> ({note})</span>}</span>;
  return (
    <li className="flex items-center gap-2.5">
      {icon}
      {href && !done && !locked ? <a href={href} className="underline decoration-primary/30 underline-offset-4 hover:decoration-primary">{text}</a> : text}
      <span className="sr-only">{done ? t("done") : locked ? t("not yet available") : t("to do")}</span>
    </li>
  );
}

export function PatientAppointments() {
  const { profile } = useAuth();
  const { data: bookings, loading, error, reload } = useMyBookings();
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [bookError, setBookError] = useState<unknown>(null);
  const [booked, setBooked] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  if (!profile) return null;
  const confirmed = profile.status === "confirmed";
  const upcoming = (bookings ?? []).filter(b => b.status === "booked" && !isPast(b.starts_at));
  const past = (bookings ?? []).filter(b => !(b.status === "booked" && !isPast(b.starts_at))).reverse();
  const intl = profile.country && profile.country !== "India";

  async function book() {
    if (!slot) return;
    setBusy(true); setBookError(null);
    const { error } = await db().rpc("book_slot", { p_slot: slot.id });
    setBusy(false);
    if (error) { setBookError(error); setSlot(null); setReloadKey(k => k + 1); return; }
    notifyClinic("New consultation booked", { name: profile!.full_name, email: profile!.email ?? "", time: inEnglish(() => when(slot.starts_at, false)) });
    setBooked(slot.starts_at); setSlot(null); setReloadKey(k => k + 1); reload();
  }

  async function cancel(b: Booking) {
    if (!window.confirm(t(b.kind === "discovery" ? "Cancel your discovery call on {time}?" : "Cancel your consultation on {time}?", { time: when(b.starts_at, false) }))) return;
    const { error } = await db().rpc("cancel_my_booking", { p_booking: b.id });
    if (error) { alert(friendlyError(error)); return; }
    notifyClinic("Appointment cancelled by patient", { name: profile!.full_name, email: profile!.email ?? "", time: inEnglish(() => when(b.starts_at, false)) });
    reload(); setReloadKey(k => k + 1);
  }

  return (
    <Page>
      <PageTitle eyebrow={t("Your visits")} title={t("Appointments")} sub={t("Consultations are {n} minutes and take place {mode}. Times are in India time (IST).", { n: consultation.durationMinutes, mode: t(consultation.mode) })} />

      <Card className="mb-6">
        <h2 className="text-lg mb-4" style={{ fontWeight: 600 }}>{t("Book a consultation")}</h2>
        {!confirmed ? (
          <p className="text-base text-muted-foreground flex gap-2"><Lock className="w-4 h-4 shrink-0 mt-1" aria-hidden />{t("Consultations can be booked once Dr. Saravanan has confirmed you after your discovery call.")}</p>
        ) : (
          <>
            <SlotPicker kind="consultation" selected={slot} onSelect={s => { setSlot(s); setBooked(null); setBookError(null); }} reloadKey={reloadKey} />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 mt-4">
              <div className="text-base text-muted-foreground">
                {t("Fee:")} {intl ? (fees.international ? `US$${fees.international.consultation + fees.international.platform}` : t("the clinic will confirm the fee")) : inr(fees.domestic.consultation + fees.domestic.platform)}.
                {" "}<a href="#/patient/payments" className="text-primary hover:underline">{t("You can pay on the Payments page.")}</a>
              </div>
              <button disabled={!slot || busy} onClick={book} className={btnPrimary}>{busy ? t("Booking…") : slot ? t("Book {time}", { time: when(slot.starts_at, false) }) : t("Choose a time above")}</button>
            </div>
            <div className="mt-3"><ErrorNote error={bookError} />{booked && <SuccessNote>{t("Booked for {time}.", { time: when(booked) })}</SuccessNote>}</div>
          </>
        )}
      </Card>

      {loading && !bookings ? <Spinner /> : error ? <ErrorNote error={error} /> : (
        <>
          <h2 className="text-base mb-2" style={{ fontWeight: 600 }}>{t("Upcoming")}</h2>
          <div className="space-y-2 mb-6">
            {upcoming.length ? upcoming.map(b => <BookingRow key={b.id} b={b} onCancel={() => cancel(b)} />) : <Empty>{t("No upcoming appointments.")}</Empty>}
          </div>
          {past.length > 0 && (
            <>
              <h2 className="text-base mb-2" style={{ fontWeight: 600 }}>{t("Past and cancelled")}</h2>
              <div className="space-y-2">{past.map(b => <BookingRow key={b.id} b={b} />)}</div>
            </>
          )}
        </>
      )}
    </Page>
  );
}

export function PatientProfile() {
  const { profile, refreshProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<unknown>(null);
  if (!profile) return null;

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(null); setSaved(false);
    const { error } = await db().from("profiles").update({
      full_name: String(f.get("name")).trim(), phone: String(f.get("phone")).trim(), country: String(f.get("country")),
    }).eq("id", profile!.id);
    setBusy(false);
    if (error) { setError(error); return; }
    setSaved(true); refreshProfile();
  }

  return (
    <Page>
      <PageTitle eyebrow={t("Account")} title={t("My details")} />
      <Card className="mb-6 max-w-2xl">
        <form className="space-y-4" onSubmit={save}>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label htmlFor="p-name" className="block text-base mb-1.5">{t("Full name")}</label><input id="p-name" name="name" defaultValue={profile.full_name} required maxLength={120} className={inputCls} /></div>
            <div><label htmlFor="p-email" className="block text-base mb-1.5">{t("Email")}</label><input id="p-email" value={profile.email ?? ""} readOnly className={`${inputCls} opacity-70`} /></div>
            <div><label htmlFor="p-phone" className="block text-base mb-1.5">{t("Phone")}</label><input id="p-phone" name="phone" defaultValue={profile.phone ?? ""} maxLength={40} className={inputCls} /></div>
            <div>
              <label htmlFor="p-country" className="block text-base mb-1.5">{t("Country of residence")}</label>
              <select id="p-country" name="country" defaultValue={profile.country ?? "India"} className={inputCls}><CountryOptions /></select>
            </div>
          </div>
          <ErrorNote error={error} />
          {saved && <SuccessNote>{t("Saved.")}</SuccessNote>}
          <button disabled={busy} className={btnPrimary}>{busy ? t("Saving…") : t("Save changes")}</button>
        </form>
      </Card>
      <Card className="max-w-2xl">
        <h2 className="text-base mb-4" style={{ fontWeight: 600 }}>{t("Change password")}</h2>
        <NewPasswordForm />
      </Card>
      <p className="text-sm text-muted-foreground mt-4">{t("Your information is visible only to you and Dr. Saravanan.")}</p>
    </Page>
  );
}

/** Shown in place of the questionnaire and reports for a patient the doctor has declined. */
export function LockedUntilConfirmed({ what }: { what: string }) {
  return (
    <Page>
      <PageTitle title={t(what)} />
      <Card>
        <div className="flex gap-3 text-base">
          <Lock className="w-5 h-5 text-muted-foreground shrink-0" aria-hidden />
          <div>
            <p className="text-foreground mb-1">{t("This isn't available for your account.")}</p>
            <p className="text-muted-foreground">{t("Please contact Dr. Saravanan's clinic if you have questions.")}</p>
          </div>
        </div>
      </Card>
      <div className="mt-4 flex gap-2">
        <a href="#/patient" className={btnOutline}>{t("Back to dashboard")}</a>
      </div>
    </Page>
  );
}

