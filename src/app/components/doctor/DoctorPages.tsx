import { useMemo, useRef, useState } from "react";
import { Calendar, Check, ChevronLeft, ChevronRight, Copy, Eye, FileText, Mail, Phone, PhoneCall, Video, X, Link as LinkIcon } from "lucide-react";
import { db } from "../../../lib/supabase";
import { useAuth } from "../../../lib/auth";
import { questionnaire, answerText } from "../../../lib/questionnaire";
import { addDays, istDate, istDay, istLongDay, istMoment, istTime, isPast, mondayOf, timeRange, when } from "../../../lib/time";
import { kindLabel, type Booking, type BookingStatus, type PatientStatus, type Profile, type Questionnaire, type Report, type Slot, type SlotKind } from "../../../lib/types";
import { consultation, discoveryCall, portal } from "../../../content";
import { openReport } from "../patient/HealthPages";
import { t } from "../../../lib/i18n";
import { Card, Empty, ErrorNote, Page, PageTitle, Spinner, StatusPill, btnOutline, btnPrimary, btnSmall, display, inputCls, must, useLoad } from "../portal/ui";

const bookingSelect = "*, profiles(full_name, email, phone, country, status)";
const minutesFor = (k: SlotKind) => (k === "discovery" ? discoveryCall.minutes : consultation.durationMinutes);

// ---------------------------------------------------------------- Dashboard

export function DoctorDashboard() {
  const { profile } = useAuth();
  const { data, loading, error } = useLoad(async () => {
    const now = new Date();
    const weekEnd = new Date(now.getTime() + 7 * 864e5);
    const [newPts, upcoming, unreviewed, slots] = await Promise.all([
      db().from("profiles").select("id", { count: "exact", head: true }).eq("role", "patient").eq("status", "new"),
      db().from("bookings").select(bookingSelect).eq("status", "booked").gte("starts_at", new Date(now.getTime() - 3600e3).toISOString()).lt("starts_at", weekEnd.toISOString()).order("starts_at"),
      db().from("reports").select("id", { count: "exact", head: true }).is("reviewed_at", null),
      db().from("slots").select("id", { count: "exact", head: true }).gte("starts_at", now.toISOString()).lt("starts_at", weekEnd.toISOString()),
    ]);
    const bookings = must(upcoming) as Booking[];
    return { newPts: newPts.count ?? 0, bookings, unreviewed: unreviewed.count ?? 0, openSlots: Math.max(0, (slots.count ?? 0) - bookings.length) };
  }, [], "doc:dashboard");
  const today = istDate(new Date());

  return (
    <Page wide>
      <PageTitle eyebrow={istLongDay(new Date())} title={t("Hello, {name}", { name: profile?.full_name || t("Doctor") })} sub={t("What's coming up in your practice.")} />
      {loading && !data ? <Spinner /> : error ? <ErrorNote error={error} /> : data && (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
            {[
              { label: "Today's appointments", value: data.bookings.filter(b => istDate(b.starts_at) === today).length, href: "#/doctor/appointments" },
              { label: "Patients to confirm", value: data.newPts, href: "#/doctor/patients", act: true },
              { label: "Reports to review", value: data.unreviewed, href: "#/doctor/patients?filter=confirmed", act: true },
              { label: "Open times, next 7 days", value: data.openSlots, href: "#/doctor/availability" },
            ].map(s => (
              <a key={s.label} href={s.href} className={`surface lift rounded-2xl p-4 sm:p-5 min-w-0 break-words ${s.act && s.value > 0 ? "ring-2 ring-accent/60" : ""}`}>
                <div className="text-3xl text-foreground" style={display}>{s.value}</div>
                <div className="text-sm text-muted-foreground">{t(s.label)}</div>
                {s.act && s.value > 0 && <div className="text-sm text-accent mt-1">{t("Open →")}</div>}
              </a>
            ))}
          </div>
          <Card>
            <h2 className="text-base mb-3" style={{ fontWeight: 600 }}>{t("Next 7 days")}</h2>
            {data.bookings.length ? <BookingList bookings={data.bookings} compact /> : <Empty>{t("No appointments in the next 7 days.")} <a className="text-primary underline" href="#/doctor/availability">{t("Open some times")}</a>.</Empty>}
          </Card>
        </>
      )}
    </Page>
  );
}

// ---------------------------------------------------------------- Payments (test)

/** Which bookings are paid, and which patients have an active plan. One fetch, shared by every row. */
function usePaymentStatus() {
  return useLoad(async () => {
    const [p, s] = await Promise.all([
      db().from("payments").select("booking_id, receipt_no, amount, currency, paid_at").not("booking_id", "is", null),
      db().from("subscriptions").select("patient_id, renews_at"),
    ]);
    if (p.error) throw p.error;
    if (s.error) throw s.error;
    const paid = new Map<string, { receipt_no: string; amount: number; currency: string; paid_at: string }>();
    for (const r of p.data ?? []) paid.set(r.booking_id as string, { ...r, amount: Number(r.amount) } as never);
    const plans = new Set((s.data ?? []).filter(r => new Date(r.renews_at as string) > new Date()).map(r => r.patient_id as string));
    return { paid, plans };
  }, [], "dr:payments");
}

function PaymentPill({ b }: { b: Booking }) {
  const { data } = usePaymentStatus();
  if (b.kind !== "consultation" || b.status === "cancelled" || !data) return null;
  const p = data.paid.get(b.id);
  const [label, cls, title] = p
    ? [t("Paid"), "bg-secondary text-primary", `${p.currency === "INR" ? "₹" : "US$"}${p.amount.toLocaleString("en-IN")} · ${t("receipt")} ${p.receipt_no}`]
    : data.plans.has(b.patient_id)
      ? [t("Covered by plan"), "bg-secondary text-primary", t("The patient has an active plan")]
      : [t("Not paid"), "bg-amber-50 text-amber-800", t("No payment recorded yet")];
  return <span title={title} className={`text-xs px-2.5 py-1 rounded-full whitespace-nowrap ${cls}`}>{label}</span>;
}

// ---------------------------------------------------------------- Bookings list (shared)

function BookingList({ bookings, compact = false, onChange }: { bookings: Booking[]; compact?: boolean; onChange?: () => void }) {
  return (
    <div className="divide-y divide-border">
      {bookings.map(b => <BookingItem key={b.id} b={b} compact={compact} onChange={onChange} />)}
    </div>
  );
}

function BookingItem({ b, compact, onChange }: { b: Booking; compact?: boolean; onChange?: () => void }) {
  const [editing, setEditing] = useState(false);
  const [link, setLink] = useState(b.meeting_link ?? "");
  const [error, setError] = useState<unknown>(null);
  const p = b.profiles;

  async function update(fields: Partial<Pick<Booking, "status" | "meeting_link">>) {
    setError(null);
    const { error } = await db().from("bookings").update(fields).eq("id", b.id);
    if (error) { setError(error); return; }
    setEditing(false); onChange?.();
  }
  const setStatus = (s: BookingStatus, ask?: string) => { if (!ask || window.confirm(ask)) update({ status: s }); };

  return (
    <div className="py-3.5 text-base">
      <div className="flex flex-wrap items-center gap-3">
        {b.kind === "discovery" ? <PhoneCall className="hidden sm:block w-4 h-4 text-primary shrink-0" aria-hidden /> : <Calendar className="hidden sm:block w-4 h-4 text-primary shrink-0" aria-hidden />}
        <div className="w-full sm:w-44 shrink-0">
          <div className="text-foreground">{istDay(b.starts_at)}, {istTime(b.starts_at)}</div>
          <div className="text-sm text-muted-foreground">{kindLabel(b.kind)} · {t("{n} min", { n: b.minutes })}</div>
        </div>
        <div className="flex-1 min-w-[min(9rem,100%)]">
          <a href={`#/doctor/patients/${b.patient_id}`} className="text-foreground hover:underline">{p?.full_name || p?.email || t("Patient")}</a>
          <div className="text-sm text-muted-foreground break-words">{[p?.country, p?.phone].filter(Boolean).join(" · ")}</div>
        </div>
        <StatusPill status={b.status} />
        <PaymentPill b={b} />
        {b.status === "booked" && (
          <div className="flex flex-wrap gap-1.5">
            {b.meeting_link && <a href={b.meeting_link} target="_blank" rel="noreferrer" className="text-sm bg-primary text-white px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5"><Video className="w-4 h-4" aria-hidden />{t("Join Zoom")}</a>}
            {p?.phone && <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className={btnSmall}><Phone className="w-3 h-3" aria-hidden />{t("Call")}</a>}
            <button onClick={() => setEditing(e => !e)} className={btnSmall}><LinkIcon className="w-3 h-3" aria-hidden />{b.meeting_link ? t("Edit Zoom link") : t("Add Zoom link")}</button>
            {!compact && isPast(b.starts_at) && <button onClick={() => setStatus("completed")} className={btnSmall}><Check className="w-3 h-3" aria-hidden />{t("Done")}</button>}
            {!compact && isPast(b.starts_at) && <button onClick={() => setStatus("no_show")} className={btnSmall}>{t("Missed")}</button>}
            {!compact && <button onClick={() => setStatus("cancelled", t(b.kind === "discovery" ? "Cancel this discovery call with {name}? Please also let them know." : "Cancel this consultation with {name}? Please also let them know.", { name: p?.full_name ?? t("the patient") }))} className={btnSmall}><X className="w-3 h-3" aria-hidden />{t("Cancel")}</button>}
          </div>
        )}
      </div>
      {editing && (
        <form className="flex flex-wrap gap-2 mt-2 sm:ml-[13rem]" onSubmit={e => {
          e.preventDefault();
          const v = link.trim();
          if (v && !/^https:\/\/\S+$/i.test(v)) { setError(new Error(t("Paste the full Zoom link, starting with https://"))); return; }
          update({ meeting_link: v || null });
        }}>
          <input value={link} onChange={e => setLink(e.target.value)} type="url" placeholder="https://zoom.us/j/…" className={`${inputCls} max-w-sm`} aria-label={t("Zoom link")} />
          <button className={btnPrimary}>{t("Save link")}</button>
          {b.meeting_link && <button type="button" onClick={() => { setLink(""); update({ meeting_link: null }); }} className={btnOutline}>{t("Remove")}</button>}
          <span className="text-sm text-muted-foreground self-center">{t("Only this patient sees it, with a Join button on their page.")}</span>
        </form>
      )}
      <ErrorNote error={error} />
    </div>
  );
}

// ---------------------------------------------------------------- Appointments

export function DoctorAppointments() {
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const { data, loading, error, reload } = useLoad(async () => {
    const cutoff = new Date(Date.now() - 3600e3).toISOString();
    const q = db().from("bookings").select(bookingSelect);
    const res = tab === "upcoming"
      ? await q.gte("starts_at", cutoff).neq("status", "cancelled").order("starts_at").limit(200)
      : await q.or(`starts_at.lt.${cutoff},status.eq.cancelled`).order("starts_at", { ascending: false }).limit(200);
    return must(res) as Booking[];
  }, [tab], `doc:appts:${tab}`);
  const needsUpdate = (data ?? []).filter(b => tab === "past" && b.status === "booked").length;

  return (
    <Page wide>
      <PageTitle eyebrow={t("Schedule")} title={t("Appointments")} sub={t("Times in India time (IST).")} />
      <div className="flex flex-wrap gap-2 mb-3">
        {(["upcoming", "past"] as const).map(k => (
          <button key={k} onClick={() => setTab(k)} className={`px-4 py-2.5 rounded-xl text-base ${tab === k ? "bg-primary text-white" : "bg-muted text-muted-foreground"}`}>{k === "upcoming" ? t("Upcoming") : t("Past and cancelled")}</button>
        ))}
      </div>
      {needsUpdate > 0 && <p className="text-sm text-muted-foreground mb-2">{t("Mark past appointments as done or missed to keep records tidy.")}</p>}
      <Card>
        {loading && !data ? <Spinner /> : error ? <ErrorNote error={error} /> : data?.length ? <BookingList bookings={data} onChange={reload} /> : <Empty>{t("Nothing here yet.")}</Empty>}
      </Card>
    </Page>
  );
}

// ---------------------------------------------------------------- Patients

const filters: { key: PatientStatus | "all"; label: string }[] = [
  { key: "new", label: "To confirm" }, { key: "confirmed", label: "Confirmed" }, { key: "declined", label: "Declined" }, { key: "all", label: "All" },
];

export function DoctorPatients() {
  const initial = new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("filter") as PatientStatus | null;
  const [filter, setFilter] = useState<PatientStatus | "all">(initial ?? "new");
  const [search, setSearch] = useState("");
  const { data, loading, error } = useLoad(async () => {
    // One trip: each patient with their bookings and reports attached.
    let q = db().from("profiles").select("*, bookings(starts_at, kind, status), reports(reviewed_at)").eq("role", "patient").order("created_at", { ascending: false }).limit(500);
    if (filter !== "all") q = q.eq("status", filter);
    type Row = Profile & { bookings: { starts_at: string; kind: SlotKind; status: BookingStatus }[]; reports: { reviewed_at: string | null }[] };
    const now = Date.now();
    return (must(await q) as Row[]).map(({ bookings, reports, ...p }) => ({
      ...p,
      next: bookings.filter(b => b.status === "booked" && new Date(b.starts_at).getTime() >= now).sort((x, y) => x.starts_at.localeCompare(y.starts_at))[0],
      unreviewed: reports.filter(r => !r.reviewed_at).length,
    }));
  }, [filter], `doc:patients:${filter}`);
  const shown = (data ?? []).filter(p => !search || `${p.full_name} ${p.email} ${p.phone}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <Page wide>
      <PageTitle eyebrow={t("Practice")} title={t("Patients")} sub={t("Everyone who has booked a discovery call. Confirming a patient lets them book consultations.")} />
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        {filters.map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)} className={`px-4 py-2.5 rounded-xl text-base ${filter === f.key ? "bg-primary text-white" : "bg-muted text-muted-foreground"}`}>{t(f.label)}</button>
        ))}
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t("Search name, email or phone")} className={`${inputCls} max-w-xs sm:ml-auto`} aria-label={t("Search patients")} />
      </div>
      <div className="surface rounded-2xl overflow-x-auto">
        {loading && !data ? <div className="px-4"><Spinner /></div> : error ? <div className="p-4"><ErrorNote error={error} /></div> : !shown.length ? <div className="p-4"><Empty>{t("No patients here.")}</Empty></div> : (
          <table className="w-full text-base">
            <thead className="text-sm text-muted-foreground border-b border-border bg-muted/40">
              <tr>{["Name", "Contact", "Country", "Joined", "Next appointment", "Status"].map(h => <th key={h} className="text-left p-3" style={{ fontWeight: 500 }}>{t(h)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map(p => (
                <tr key={p.id} className="hover:bg-muted/40 cursor-pointer" onClick={() => { window.location.hash = `/doctor/patients/${p.id}`; }}>
                  <td className="p-3 min-w-[10rem]"><a href={`#/doctor/patients/${p.id}`} className="text-foreground hover:underline">{p.full_name || t("(no name)")}</a>{p.unreviewed > 0 && <span className="mt-1 flex w-fit text-xs bg-accent text-white rounded-full px-2.5 py-0.5 whitespace-nowrap">{t(p.unreviewed > 1 ? "{n} new reports" : "{n} new report", { n: p.unreviewed })}</span>}</td>
                  <td className="p-3 text-sm text-muted-foreground">{p.email}<br />{p.phone}</td>
                  <td className="p-3">{p.country ? t(p.country) : ""}</td>
                  <td className="p-3 whitespace-nowrap">{istDay(p.created_at)}</td>
                  <td className="p-3 whitespace-nowrap">{p.next ? <>{istDay(p.next.starts_at)}, {istTime(p.next.starts_at)}<div className="text-sm text-muted-foreground">{kindLabel(p.next.kind)}</div></> : "—"}</td>
                  <td className="p-3"><StatusPill status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Page>
  );
}

export function DoctorPatientRecord({ id }: { id: string }) {
  const { data, loading, error, reload } = useLoad(async () => {
    const [p, b, q, r] = await Promise.all([
      db().from("profiles").select("*").eq("id", id).single(),
      db().from("bookings").select(bookingSelect).eq("patient_id", id).order("starts_at", { ascending: false }),
      db().from("questionnaires").select("*").eq("patient_id", id).maybeSingle(),
      db().from("reports").select("*").eq("patient_id", id).order("uploaded_at", { ascending: false }),
    ]);
    return { profile: must(p) as Profile, bookings: must(b) as Booking[], questionnaire: must(q) as Questionnaire | null, reports: must(r) as Report[] };
  }, [id], `doc:patient:${id}`);
  const [actionError, setActionError] = useState<unknown>(null);

  async function setStatus(s: PatientStatus) {
    if (s === "declined" && !window.confirm(t("Decline this patient? They will no longer be able to book, fill in forms or upload reports. Please also let them know by email."))) return;
    setActionError(null);
    const { error } = await db().rpc("set_patient_status", { p_patient: id, p_status: s });
    if (error) setActionError(error); else reload();
  }
  async function markReviewed(r: Report) {
    const { error } = await db().from("reports").update({ reviewed_at: new Date().toISOString() }).eq("id", r.id);
    if (error) setActionError(error); else reload();
  }

  if (loading && !data) return <Page><Spinner /></Page>;
  if (error || !data) return <Page><ErrorNote error={error ?? t("Patient not found.")} /></Page>;
  const { profile: p, bookings, questionnaire: q, reports } = data;
  const mail = p.email ? `mailto:${p.email}?subject=${encodeURIComponent("Your consultation with Dr. Saravanan")}` : null;

  return (
    <Page wide>
      <a href="#/doctor/patients" className="text-sm text-primary hover:underline inline-flex items-center gap-1 mb-3"><ChevronLeft className="w-4 h-4" aria-hidden />{t("All patients")}</a>
      <PageTitle eyebrow={t("Patient record")} title={p.full_name || t("(no name)")} sub={<>{t("Joined {date}", { date: istDay(p.created_at) })} · <StatusPill status={p.status} /></>}>
        <div className="flex flex-wrap gap-2">
          {p.status !== "confirmed" && <button onClick={() => setStatus("confirmed")} className={btnPrimary + " inline-flex items-center gap-1"}><Check className="w-4 h-4" aria-hidden />{t("Confirm as patient")}</button>}
          {p.status !== "declined" && <button onClick={() => setStatus("declined")} className={btnSmall}><X className="w-3 h-3" aria-hidden />{t("Decline")}</button>}
          {p.status === "declined" && <button onClick={() => setStatus("new")} className={btnSmall}>{t("Undo decline")}</button>}
        </div>
      </PageTitle>
      <ErrorNote error={actionError} />

      <div className="grid lg:grid-cols-[1fr_1.4fr] gap-4 mt-2 [&>*]:min-w-0">
        <div className="space-y-4">
          <Card>
            <h2 className="text-base mb-3" style={{ fontWeight: 600 }}>{t("Contact")}</h2>
            <dl className="text-base space-y-1.5">
              <div className="flex gap-2"><dt className="text-muted-foreground w-24">{t("Email")}</dt><dd className="min-w-0 break-all">{mail ? <a className="text-primary hover:underline inline-flex items-center gap-1" href={mail}><Mail className="w-3 h-3" aria-hidden />{p.email}</a> : "—"}</dd></div>
              <div className="flex gap-2"><dt className="text-muted-foreground w-24">{t("Phone")}</dt><dd>{p.phone ? <a className="text-primary hover:underline" href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}>{p.phone}</a> : "—"}</dd></div>
              <div className="flex gap-2"><dt className="text-muted-foreground w-24">{t("Country")}</dt><dd>{p.country ? t(p.country) : "—"}</dd></div>
            </dl>
          </Card>
          <Card>
            <h2 className="text-base mb-1" style={{ fontWeight: 600 }}>{t("Appointments")}</h2>
            {bookings.length ? <BookingList bookings={bookings} onChange={reload} /> : <Empty>{t("No appointments.")}</Empty>}
          </Card>
          <Card>
            <h2 className="text-base mb-3" style={{ fontWeight: 600 }}>{t("Medical reports")}</h2>
            {!reports.length ? <Empty>{t("No reports uploaded yet.")}</Empty> : (
              <div className="divide-y divide-border">
                {reports.map(r => (
                  <div key={r.id} className="py-2.5 flex flex-wrap items-center gap-2 text-base">
                    <FileText className="w-4 h-4 text-primary" aria-hidden />
                    <div className="flex-1 min-w-0"><div className="truncate">{r.file_name}</div><div className="text-sm text-muted-foreground">{istDay(r.uploaded_at)}</div></div>
                    <button onClick={() => openReport(r.storage_path)} className={btnSmall}><Eye className="w-3 h-3" aria-hidden />{t("View")}</button>
                    {r.reviewed_at ? <span className="text-xs bg-secondary text-primary px-2.5 py-1 rounded-full whitespace-nowrap">{t("Reviewed")}</span>
                      : <button onClick={() => markReviewed(r)} className={btnSmall}><Check className="w-3 h-3" aria-hidden />{t("Mark reviewed")}</button>}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
        <Card>
          <h2 className="text-base mb-1" style={{ fontWeight: 600 }}>{t("Health questionnaire")}</h2>
          {!q?.submitted_at ? <Empty>{q ? t("Started but not sent yet.") : t("Not filled in yet.")}</Empty> : (
            <>
              <p className="text-sm text-muted-foreground mb-3">{t("Sent {date}", { date: istDay(q.submitted_at) })}{q.updated_at !== q.submitted_at && ` · ${t("last updated {date}", { date: istDay(q.updated_at) })}`}{q.consent_at && ` · ${t("consent given")}`}</p>
              {questionnaire.map(s => (
                <div key={s.title} className="mb-4">
                  <h3 className="text-sm text-primary mb-2" style={{ fontWeight: 600 }}>{t(s.title)}</h3>
                  <dl className="text-base space-y-2">
                    {s.questions.map(qq => {
                      const text = answerText(qq, q.answers);
                      return (
                        <div key={qq.id}>
                          <dt className="text-muted-foreground text-sm">{t(qq.label)}</dt>
                          <dd className="whitespace-pre-wrap">{text || "—"}</dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              ))}
            </>
          )}
        </Card>
      </div>
    </Page>
  );
}

// ---------------------------------------------------------------- Availability

export function DoctorAvailability() {
  const [week, setWeek] = useState(() => mondayOf(istDate(new Date())));
  const [mode, setMode] = useState<SlotKind>("consultation");
    const [error, setError] = useState<unknown>(null);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week]);
  const times = useMemo(() => timeRange(portal.dayStart, portal.dayEnd, 30), []);
  const from = istMoment(week, "00:00").toISOString();
  const to = istMoment(addDays(week, 7), "00:00").toISOString();

  const { data, loading, reload, setData } = useLoad(async () => {
    const [s, b] = await Promise.all([
      db().from("slots").select("*").gte("starts_at", from).lt("starts_at", to),
      db().from("bookings").select("slot_id, profiles(full_name)").neq("status", "cancelled").gte("starts_at", from).lt("starts_at", to),
    ]);
    const slots = must(s) as Slot[];
    const booked = new Map<string, string>();
    for (const row of (must(b) ?? []) as unknown as { slot_id: string | null; profiles: { full_name: string } | null }[]) if (row.slot_id) booked.set(row.slot_id, row.profiles?.full_name ?? t("Booked"));
    const byKey = new Map<string, Slot>();
    for (const sl of slots) byKey.set(`${istDate(sl.starts_at)}|${istTime(sl.starts_at)}`, sl);
    return { byKey, booked };
  }, [from, to], `doc:avail:${from}`);

  // Clicks update the grid at once; saves run in the background, one at a
  // time per box, and a failed save puts the box back as it was.
  const queues = useRef(new Map<string, Promise<void>>());
  const [saving, setSaving] = useState(0);

  function toggle(day: string, time: string) {
    if (!data) return;
    const key = `${day}|${time}`;
    const existing = data.byKey.get(key);
    if (existing && data.booked.has(existing.id)) return;
    setError(null);
    const apply = (fn: (m: Map<string, Slot>) => void) =>
      setData(d => { if (!d) return d; const byKey = new Map(d.byKey); fn(byKey); return { ...d, byKey }; });

    let op: () => Promise<void>;
    if (existing) {
      apply(m => m.delete(key));
      op = async () => {
        const { error } = await db().from("slots").delete().eq("id", existing.id);
        if (error) { setError(error); apply(m => { if (!m.has(key)) m.set(key, existing); }); }
      };
    } else {
      const slot: Slot = { id: crypto.randomUUID(), starts_at: istMoment(day, time).toISOString(), kind: mode, minutes: minutesFor(mode) };
      apply(m => m.set(key, slot));
      op = async () => {
        const { error } = await db().from("slots").insert(slot);
        if (error) { setError(error); apply(m => { if (m.get(key)?.id === slot.id) m.delete(key); }); }
      };
    }
    setSaving(n => n + 1);
    const next = (queues.current.get(key) ?? Promise.resolve()).then(op).finally(() => setSaving(n => n - 1));
    queues.current.set(key, next);
  }

  async function copyLastWeek() {
    setError(null);
    const prevFrom = istMoment(addDays(week, -7), "00:00").toISOString();
    const { data: prev, error } = await db().from("slots").select("starts_at, kind, minutes").gte("starts_at", prevFrom).lt("starts_at", from);
    if (error) { setError(error); return; }
    const rows = (prev ?? []).map(s => ({ ...s, starts_at: new Date(new Date(s.starts_at).getTime() + 7 * 864e5).toISOString() }))
      .filter(s => !isPast(s.starts_at));
    if (!rows.length) { setError(t("Last week had no open times to copy.")); return; }
    const res = await db().from("slots").upsert(rows, { onConflict: "starts_at", ignoreDuplicates: true });
    if (res.error) setError(res.error); else reload();
  }

  const thisWeek = mondayOf(istDate(new Date()));
  const count = data ? [...data.byKey.values()].length : 0;

  return (
    <Page wide>
      <PageTitle eyebrow={t("Schedule")} title={t("Weekly availability")} sub={t("Tap an empty box to open that time for booking; tap an open time to close it. Changes are saved straight away. Times are India time (IST).")} />
      <Card className="overflow-x-auto">
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="flex items-center gap-1">
            <button onClick={() => setWeek(addDays(week, -7))} disabled={week <= thisWeek} className="p-2 rounded-lg border border-border hover:bg-muted disabled:opacity-30" aria-label={t("Previous week")}><ChevronLeft className="w-5 h-5" /></button>
            <div className="text-base w-52 text-center" style={{ fontWeight: 600 }}>{t("Week of {date}", { date: istDay(istMoment(week, "12:00")) })}</div>
            <button onClick={() => setWeek(addDays(week, 7))} className="p-2 rounded-lg border border-border hover:bg-muted" aria-label={t("Next week")}><ChevronRight className="w-5 h-5" /></button>
          </div>
          <div className="flex items-center gap-1 bg-muted rounded-xl p-1 text-sm" role="radiogroup" aria-label={t("Type of time to open")}>
            {(["consultation", "discovery"] as SlotKind[]).map(k => (
              <button key={k} role="radio" aria-checked={mode === k} onClick={() => setMode(k)}
                className={`px-3 py-2 rounded-lg ${mode === k ? (k === "discovery" ? "bg-accent text-white" : "bg-primary text-white") : "text-muted-foreground"}`}>
                {t(k === "discovery" ? "Open discovery calls ({n} min)" : "Open consultations ({n} min)", { n: minutesFor(k) })}
              </button>
            ))}
          </div>
          <button onClick={copyLastWeek} className={btnSmall + " ml-auto"}><Copy className="w-3 h-3" aria-hidden />{t("Copy last week's times")}</button>
        </div>
        <ErrorNote error={error} />
        {loading && !data ? <Spinner /> : (
          <table className="w-full text-xs min-w-[640px] mt-2">
            <thead>
              <tr><th className="w-12" />{days.map(d => <th key={d} className="py-2 text-muted-foreground" style={{ fontWeight: 500 }}>{istDay(istMoment(d, "12:00"))}</th>)}</tr>
            </thead>
            <tbody>
              {times.map(tm => (
                <tr key={tm}>
                  <td className="pr-2 py-0.5 text-muted-foreground">{tm}</td>
                  {days.map(d => {
                    const key = `${d}|${tm}`;
                    const slot = data?.byKey.get(key);
                    const who = slot && data?.booked.get(slot.id);
                    const past = isPast(istMoment(d, tm));
                    const cls = who ? "bg-primary text-white border-primary"
                      : slot ? (slot.kind === "discovery" ? "bg-accent/15 border-accent text-accent" : "bg-primary/10 border-primary text-primary")
                      : past ? "border-transparent bg-muted/40" : "border-border hover:border-primary/50 text-transparent";
                    return (
                      <td key={key} className="p-0.5">
                        <button disabled={past || Boolean(who)} onClick={() => toggle(d, tm)} title={who ? `${t("Booked")}: ${who}` : undefined}
                          className={`w-full h-8 rounded-md border truncate px-1 ${cls}`}
                          aria-label={`${istDay(istMoment(d, "12:00"))} ${tm}: ${who ? t("booked by {name}", { name: who }) : slot ? t(slot.kind === "discovery" ? "open for discovery call" : "open for consultation") : t("closed")}`}>
                          {who ? who.split(" ")[0] : slot ? (slot.kind === "discovery" ? t("Discovery") : t("Consult")) : "·"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="flex flex-wrap gap-4 mt-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-primary/10 border border-primary" />{t("Open for consultation")}</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-accent/15 border border-accent" />{t("Open for discovery call")}</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-primary" />{t("Booked")}</span>
          <span className="ml-auto">{saving > 0 ? t("Saving…") : t("{n} open or booked this week · all changes saved", { n: count })}</span>
        </div>
      </Card>
    </Page>
  );
}
