import { useState, type FormEvent } from "react";
import { Calendar, CheckCircle, Circle, Video, X, Lock, PhoneCall } from "lucide-react";
import { db } from "../../../lib/supabase";
import { useAuth } from "../../../lib/auth";
import { when, isPast, istLongDay } from "../../../lib/time";
import { kindLabel, type Booking, type Slot } from "../../../lib/types";
import { consultation, discoveryCall, fees } from "../../../content";
import { useLedger, consultationFee, currencyFor, money } from "../../../lib/payments";
import { SlotPicker } from "../portal/SlotPicker";
import { notifyClinic } from "../public/BookDiscovery";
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
    <div className="surface rounded-2xl p-4 flex flex-wrap items-center gap-3">
      {b.kind === "discovery" ? <PhoneCall className="w-5 h-5 text-primary" aria-hidden /> : <Calendar className="w-5 h-5 text-primary" aria-hidden />}
      <div className="flex-1 min-w-0">
        <div className="text-sm text-foreground">{when(b.starts_at)}</div>
        <div className="text-xs text-muted-foreground">{kindLabel(b.kind)} · {b.minutes} minutes</div>
      </div>
      <StatusPill status={b.status} />
      {upcoming && b.meeting_link && (
        <a href={b.meeting_link} target="_blank" rel="noreferrer" className="text-xs bg-primary text-white px-3 py-1.5 rounded-lg inline-flex items-center gap-1"><Video className="w-3 h-3" aria-hidden />Join Zoom</a>
      )}
      {upcoming && !b.meeting_link && <span className="text-xs text-muted-foreground">Zoom link coming soon</span>}
      {upcoming && onCancel && <button onClick={onCancel} className={btnSmall}><X className="w-3 h-3" aria-hidden />Cancel</button>}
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
  const first = profile.full_name.split(" ")[0];
  const declined = profile.status === "declined";
  const subActive = Boolean(ledger.subscription && new Date(ledger.subscription.renewsAt) > new Date());
  const unpaid = subActive ? 0 : (bookings ?? []).filter(b => b.kind === "consultation" && (b.status === "booked" || b.status === "completed") && !ledger.receipts.some(r => r.bookingId === b.id)).length;
  const cur = currencyFor(profile.country);

  return (
    <Page>
      <PageTitle eyebrow={istLongDay(new Date())} title={first ? `Welcome, ${first}` : "Welcome"} sub="Your appointments and what to do next." />

      {profile.status === "declined" && (
        <div className="mb-4"><Notice>Dr. Saravanan's clinic has let you know by email about the next steps. Please contact the clinic if you have questions.</Notice></div>
      )}

      <div className="grid md:grid-cols-[1.3fr_1fr] gap-4 mb-4">
        <Card>
          <div className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Next appointment</div>
          {loading && !bookings ? <Spinner /> : next ? (
            <>
              <div className="text-xl text-foreground mb-1" style={display}>{when(next.starts_at)}</div>
              <div className="text-sm text-muted-foreground mb-4">{kindLabel(next.kind)} · {next.minutes} minutes</div>
              <div className="flex flex-wrap gap-2">
                {next.meeting_link
                  ? <a href={next.meeting_link} target="_blank" rel="noreferrer" className={`${btnPrimary} inline-flex items-center gap-2`}><Video className="w-4 h-4" aria-hidden />Join Zoom call</a>
                  : <p className="text-xs text-muted-foreground">{next.kind === "discovery" ? discoveryCall.how : "The Zoom link will appear here before your consultation."}</p>}
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground mb-4">You have no upcoming appointments.</p>
              {!hadDiscovery && profile.status === "new" && <a href="#/book" className={btnPrimary + " inline-block"}>Book a discovery call</a>}
              {profile.status === "confirmed" && <a href="#/patient/appointments" className={btnPrimary + " inline-block"}>Book a consultation</a>}
            </>
          )}
        </Card>
        <Card>
          <div className="text-xs uppercase tracking-wide text-muted-foreground mb-3">Your steps</div>
          <ol className="space-y-2 text-sm">
            <Step done={Boolean(hadDiscovery)} label="Book a discovery call" href={hadDiscovery ? undefined : "#/book"} />
            <Step done={Boolean(progress?.questionnaire)} locked={declined} label="Fill in the health questionnaire" href="#/patient/questionnaire" />
            <Step done={Boolean(progress?.reports)} locked={declined} label="Upload recent medical reports" href="#/patient/reports" />
            <Step done={profile.status === "confirmed"} label="Dr. Saravanan confirms you as a patient" note={profile.status === "new" ? "after your call" : undefined} />
            <Step done={Boolean(bookings?.some(b => b.kind === "consultation" && b.status !== "cancelled"))} locked={profile.status !== "confirmed"} label="Book a consultation" href="#/patient/appointments" />
          </ol>
        </Card>
      </div>

      {unpaid > 0 && (
        <div className="mb-4"><Notice>
          You have {money(unpaid * consultationFee(cur).total, cur)} to pay for {unpaid} consultation{unpaid > 1 ? "s" : ""}.{" "}
          <a href="#/patient/payments" className="text-primary underline">Pay now</a>
        </Notice></div>
      )}

      {profile.status === "new" && (
        <Notice>You can fill in the health questionnaire and upload recent reports now, so Dr. Saravanan can read them before your call. After the call, Dr. Saravanan confirms whether a consultation is right for you, and consultation booking opens here.</Notice>
      )}
    </Page>
  );
}

function Step({ done, label, href, locked, note }: { done: boolean; label: string; href?: string; locked?: boolean; note?: string }) {
  const icon = done ? <CheckCircle className="w-4 h-4 text-primary shrink-0" aria-hidden /> : locked ? <Lock className="w-4 h-4 text-muted-foreground/60 shrink-0" aria-hidden /> : <Circle className="w-4 h-4 text-accent shrink-0" aria-hidden />;
  const text = <span className={done || locked ? "text-muted-foreground" : "text-foreground"}>{label}{note && <span className="text-xs text-muted-foreground"> ({note})</span>}</span>;
  return (
    <li className="flex items-center gap-2">
      {icon}
      {href && !done && !locked ? <a href={href} className="hover:underline">{text}</a> : text}
      <span className="sr-only">{done ? "done" : locked ? "not yet available" : "to do"}</span>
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
    notifyClinic("New consultation booked", { name: profile!.full_name, email: profile!.email ?? "", time: when(slot.starts_at, false) });
    setBooked(slot.starts_at); setSlot(null); setReloadKey(k => k + 1); reload();
  }

  async function cancel(b: Booking) {
    if (!window.confirm(`Cancel your ${kindLabel(b.kind).toLowerCase()} on ${when(b.starts_at, false)}?`)) return;
    const { error } = await db().rpc("cancel_my_booking", { p_booking: b.id });
    if (error) { alert(error.message); return; }
    notifyClinic("Appointment cancelled by patient", { name: profile!.full_name, email: profile!.email ?? "", time: when(b.starts_at, false) });
    reload(); setReloadKey(k => k + 1);
  }

  return (
    <Page>
      <PageTitle eyebrow="Your visits" title="Appointments" sub={`Consultations are ${consultation.durationMinutes} minutes and take place ${consultation.mode}. Times are in India time (IST).`} />

      <Card className="mb-6">
        <h2 className="text-sm mb-4" style={{ fontWeight: 600 }}>Book a consultation</h2>
        {!confirmed ? (
          <p className="text-sm text-muted-foreground flex gap-2"><Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />Consultations can be booked once Dr. Saravanan has confirmed you after your discovery call.</p>
        ) : (
          <>
            <SlotPicker kind="consultation" selected={slot} onSelect={s => { setSlot(s); setBooked(null); setBookError(null); }} reloadKey={reloadKey} />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 mt-4">
              <div className="text-sm text-muted-foreground">
                Fee: {intl ? (fees.international ? `US$${fees.international.consultation + fees.international.platform}` : "the clinic will confirm the fee") : inr(fees.domestic.consultation + fees.domestic.platform)}.
                {" "}You can pay on the <a href="#/patient/payments" className="text-primary hover:underline">Payments</a> page.
              </div>
              <button disabled={!slot || busy} onClick={book} className={btnPrimary}>{busy ? "Booking…" : slot ? `Book ${when(slot.starts_at, false)}` : "Choose a time"}</button>
            </div>
            <div className="mt-3"><ErrorNote error={bookError} />{booked && <SuccessNote>Booked for {when(booked)}.</SuccessNote>}</div>
          </>
        )}
      </Card>

      {loading && !bookings ? <Spinner /> : error ? <ErrorNote error={error} /> : (
        <>
          <h2 className="text-sm mb-2" style={{ fontWeight: 600 }}>Upcoming</h2>
          <div className="space-y-2 mb-6">
            {upcoming.length ? upcoming.map(b => <BookingRow key={b.id} b={b} onCancel={() => cancel(b)} />) : <Empty>No upcoming appointments.</Empty>}
          </div>
          {past.length > 0 && (
            <>
              <h2 className="text-sm mb-2" style={{ fontWeight: 600 }}>Past and cancelled</h2>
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
      <PageTitle eyebrow="Account" title="My details" />
      <Card className="mb-6 max-w-2xl">
        <form className="space-y-4" onSubmit={save}>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label htmlFor="p-name" className="block text-sm mb-1.5">Full name</label><input id="p-name" name="name" defaultValue={profile.full_name} required maxLength={120} className={inputCls} /></div>
            <div><label htmlFor="p-email" className="block text-sm mb-1.5">Email</label><input id="p-email" value={profile.email ?? ""} readOnly className={`${inputCls} opacity-70`} /></div>
            <div><label htmlFor="p-phone" className="block text-sm mb-1.5">Phone</label><input id="p-phone" name="phone" defaultValue={profile.phone ?? ""} maxLength={40} className={inputCls} /></div>
            <div>
              <label htmlFor="p-country" className="block text-sm mb-1.5">Country of residence</label>
              <select id="p-country" name="country" defaultValue={profile.country ?? "India"} className={inputCls}><option>India</option><option>Outside India</option></select>
            </div>
          </div>
          <ErrorNote error={error} />
          {saved && <SuccessNote>Saved.</SuccessNote>}
          <button disabled={busy} className={btnPrimary}>{busy ? "Saving…" : "Save changes"}</button>
        </form>
      </Card>
      <Card className="max-w-2xl">
        <h2 className="text-sm mb-4" style={{ fontWeight: 600 }}>Change password</h2>
        <NewPasswordForm />
      </Card>
      <p className="text-xs text-muted-foreground mt-4">Your information is visible only to you and Dr. Saravanan.</p>
    </Page>
  );
}

/** Shown in place of the questionnaire and reports for a patient the doctor has declined. */
export function LockedUntilConfirmed({ what }: { what: string }) {
  return (
    <Page>
      <PageTitle title={what} />
      <Card>
        <div className="flex gap-3 text-sm">
          <Lock className="w-5 h-5 text-muted-foreground shrink-0" aria-hidden />
          <div>
            <p className="text-foreground mb-1">This isn't available for your account.</p>
            <p className="text-muted-foreground">Please contact Dr. Saravanan's clinic if you have questions.</p>
          </div>
        </div>
      </Card>
      <div className="mt-4 flex gap-2">
        <a href="#/patient" className={btnOutline}>Back to dashboard</a>
      </div>
    </Page>
  );
}

