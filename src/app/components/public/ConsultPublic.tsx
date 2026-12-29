import { useState, type ReactNode, type FormEvent } from "react";
import { Clock, FileText, Mail, ClipboardList, CalendarCheck, Video, CheckCircle, Info, GraduationCap, ShieldCheck, AlertCircle, PhoneCall, UserCheck } from "lucide-react";
import { site, doctor, consultation, fees, payments, enquiry, discoveryCall, welcome, disclaimer } from "../../../content";
import { portalReady } from "../../../lib/supabase";
import { t, getLang } from "../../../lib/i18n";

type Nav = (p: string) => void;

const display = { fontFamily: "var(--font-display)", fontWeight: 500 } as const;
const inputCls =
  "w-full bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-ring";
const bigBtn = "px-6 py-3 rounded-xl text-base";
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
const usd = (n: number) => "US$" + n;

/** "free 15-minute discovery call", in the language on screen. */
export const callName = () => discoveryCall.free
  ? t("free {n}-minute discovery call", { n: discoveryCall.minutes })
  : t("{n}-minute discovery call", { n: discoveryCall.minutes });
export const bookCallLabel = () => discoveryCall.free
  ? t("Book a free {n}-minute discovery call", { n: discoveryCall.minutes })
  : t("Book a {n}-minute discovery call", { n: discoveryCall.minutes });
const consultLine = () => t("A {n}-minute {mode} consultation at the booked time.", { n: consultation.durationMinutes, mode: t(consultation.mode) });

const portalSteps = () => [
  { icon: PhoneCall, title: t("Book a discovery call"), desc: t("Choose a time for a {call}. Booking creates your patient login.", { call: callName() }) },
  { icon: ClipboardList, title: t("Questionnaire & reports"), desc: t("You share your health history and any recent medical reports through your patient dashboard.") },
  { icon: UserCheck, title: t("Confirmation"), desc: t("After the call, Dr. Saravanan confirms whether a consultation is right for you.") },
  { icon: CalendarCheck, title: t("Book a consultation"), desc: t("You choose an available time for your consultation.") },
  { icon: Video, title: t("Consultation"), desc: consultLine() },
];

const enquirySteps = () => [
  { icon: Mail, title: t("Send an enquiry"), desc: t("Tell us briefly about your health concern using the enquiry form.") },
  { icon: CheckCircle, title: t("Confirmation"), desc: t("If a consultation is appropriate, the clinic replies by email with the next steps.") },
  { icon: ClipboardList, title: t("Questionnaire & reports"), desc: t("You share your health history and any recent medical reports before the appointment.") },
  { icon: CalendarCheck, title: t("Book & pay"), desc: t("You choose an available time and pay the consultation fee.") },
  { icon: Video, title: t("Consultation"), desc: consultLine() },
];

function Section({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return (
    <section className={`py-16 sm:py-20 ${muted ? "bg-secondary/30 border-y border-border" : ""}`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6">{children}</div>
    </section>
  );
}

function H2({ children }: { children: ReactNode }) {
  return <h2 className="text-foreground mb-7 tracking-tight" style={{ ...display, fontSize: "clamp(1.6rem, 3vw, 2rem)", lineHeight: 1.2 }}>{children}</h2>;
}

function DisclaimerNote({ className = "" }: { className?: string }) {
  return (
    <aside className={`flex gap-3 rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground leading-relaxed ${className}`} aria-label={t("Disclaimer")}>
      <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden />
      <p><span className="text-foreground" style={{ fontWeight: 600 }}>{t("Gentle disclaimer:")} </span>{t(disclaimer)}</p>
    </aside>
  );
}

type Credential = { degree: string; institution: string; year?: string; note?: string };
function CredentialList({ items }: { items: Credential[] }) {
  return (
    <ul className="border border-border rounded-xl divide-y divide-border bg-card">
      {items.map(e => (
        <li key={e.degree} className="px-4 py-3 text-base">
          <div className="text-foreground">{t(e.degree)}</div>
          <div className="text-muted-foreground text-sm mt-0.5">{t(e.institution)}{e.year ? `, ${e.year}` : ""}{e.note ? <> · <em>{t(e.note)}</em></> : null}</div>
        </li>
      ))}
    </ul>
  );
}

function Photo({ className = "" }: { className?: string }) {
  if (!doctor.photo) return null;
  return <img src={doctor.photo} alt={doctor.name} className={`rounded-2xl object-cover aspect-[4/5] w-full ${className}`} />;
}

/** India / Outside India. The saved value stays in English; only the label is translated. */
export function CountryOptions() {
  return <><option value="India">{t("India")}</option><option value="Outside India">{t("Outside India")}</option></>;
}

export function FeeCards({ detailed = false }: { detailed?: boolean }) {
  const d = fees.domestic;
  const i = fees.international;
  return (
    <div className="grid sm:grid-cols-2 gap-4">
      <div className="surface rounded-2xl p-5">
        <div className="text-sm text-muted-foreground mb-1">{t("Patients in India")}</div>
        <div className="text-3xl text-foreground mb-1" style={display}>{inr(d.consultation + d.platform)}</div>
        <div className="text-sm text-muted-foreground">{t("per {n}-minute consultation", { n: consultation.durationMinutes })}</div>
        {detailed && (
          <div className="text-sm space-y-1 border-t border-border pt-3 mt-3">
            <div className="flex justify-between"><span>{t("Consultation fee")}</span><span>{inr(d.consultation)}</span></div>
            <div className="flex justify-between"><span>{t("Platform fee")}</span><span>{inr(d.platform)}</span></div>
          </div>
        )}
      </div>
      <div className="surface rounded-2xl p-5">
        <div className="text-sm text-muted-foreground mb-1">{t("Patients outside India")}</div>
        {i ? (
          <>
            <div className="text-3xl text-foreground mb-1" style={display}>{usd(i.consultation + i.platform)}</div>
            <div className="text-sm text-muted-foreground">{t("per {n}-minute consultation", { n: consultation.durationMinutes })}</div>
            {detailed && (
              <div className="text-sm space-y-1 border-t border-border pt-3 mt-3">
                <div className="flex justify-between"><span>{t("Consultation fee")}</span><span>{usd(i.consultation)}</span></div>
                <div className="flex justify-between"><span>{t("Platform fee")}</span><span>{usd(i.platform)}</span></div>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground mt-2">{t("The fee for international consultations is shared when the clinic replies to your enquiry.")}</p>
        )}
      </div>
      {payments.testMode && <p className="sm:col-span-2 text-xs text-muted-foreground">{t("Fees shown are placeholders until confirmed.")}</p>}
    </div>
  );
}

/** The main call to action: book a discovery call once the portal is live, otherwise send an enquiry. */
function MainCta({ onNavigate, className = "" }: { onNavigate: Nav; className?: string }) {
  return portalReady
    ? <button onClick={() => onNavigate("book")} className={`bg-primary text-primary-foreground ${bigBtn} btn-primary ${className}`}>{bookCallLabel()}</button>
    : <button onClick={() => onNavigate("enquiry")} className={`bg-primary text-primary-foreground ${bigBtn} btn-primary ${className}`}>{t("Send an enquiry")}</button>;
}

export function HomePage({ onNavigate }: { onNavigate: Nav }) {
  const facts = [
    { icon: Clock, label: t("{n}-minute consultations", { n: consultation.durationMinutes }) },
    { icon: Video, label: t("Held {mode}, from home", { mode: t(consultation.mode) }) },
    { icon: FileText, label: t("Reports read before you meet") },
  ];
  return (
    <div className="page-in">
      <section className="pt-16 pb-16 sm:pt-24 sm:pb-20 border-b border-border">
        <div className={`max-w-6xl mx-auto px-4 sm:px-6 grid gap-12 items-center ${doctor.photo ? "md:grid-cols-[1fr_280px]" : ""}`}>
          <div>
            <div className="eyebrow mb-4">{t(doctor.fullName)}{doctor.qualificationsLine ? ` · ${t(doctor.qualificationsLine)}` : ""}</div>
            <h1 className="text-foreground mb-5 tracking-tight" style={{ ...display, fontSize: "clamp(2rem, 4.2vw, 2.9rem)", lineHeight: 1.15 }}>{t(welcome.heading)}</h1>
            <p className="text-muted-foreground mb-3 max-w-xl leading-relaxed text-[1.1rem]">{t(welcome.text)}</p>
            <p className="text-muted-foreground mb-8 max-w-xl text-base">{t(consultation.summary)}</p>
            <div className="flex flex-wrap gap-3">
              <MainCta onNavigate={onNavigate} />
              <button onClick={() => onNavigate("about")} className={`bg-card border border-border ${bigBtn} hover:border-primary/30 hover:bg-muted`}>{t("About {name}", { name: t(doctor.name) })}</button>
              {portalReady && <a href="#/login" className={`text-primary ${bigBtn} hover:underline underline-offset-4`}>{t("Already registered? Log in")}</a>}
            </div>
            <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-base text-muted-foreground">
              {facts.map(f => <li key={f.label} className="flex items-center gap-2"><f.icon className="w-4 h-4 text-primary" aria-hidden />{f.label}</li>)}
            </ul>
          </div>
          <Photo className="hidden md:block shadow-xl" />
        </div>
      </section>

      <Section muted>
        <div className="eyebrow mb-2">{t("The process")}</div>
        <H2>{t("How consultations work")}</H2>
        <ol className={`grid sm:grid-cols-2 gap-4 relative ${getLang() === "ta" ? "lg:grid-cols-3" : "lg:grid-cols-5"}`}>
          {(portalReady ? portalSteps() : enquirySteps()).map((s, i) => (
            <li key={i} className="surface lift rounded-2xl p-5 relative">
              <div className="flex items-center justify-between mb-4">
                <span className="w-9 h-9 rounded-full bg-secondary text-primary flex items-center justify-center"><s.icon className="w-4 h-4" aria-hidden /></span>
                <span className="text-xs text-muted-foreground/70" style={display}>0{i + 1}</span>
              </div>
              <div className="text-base text-foreground mb-1.5" style={{ fontWeight: 600 }}>{s.title}</div>
              <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section>
        <div className="grid md:grid-cols-2 gap-12">
          <div>
            <div className="eyebrow mb-2">{t("Areas")}</div>
            <H2>{t("Areas of consultation")}</H2>
            <ul className="flex flex-wrap gap-2">
              {consultation.areas.map(a => <li key={a.name} className="text-base bg-card border border-border rounded-full px-4 py-2">{t(a.name)}</li>)}
            </ul>
            <button onClick={() => onNavigate("consultations")} className="mt-6 text-base text-primary hover:underline underline-offset-4">{t("Consultation details →")}</button>
          </div>
          <div>
            <div className="eyebrow mb-2">{t("Fees")}</div>
            <H2>{t("Consultation fee")}</H2>
            <FeeCards />
          </div>
        </div>
        <DisclaimerNote className="mt-12" />
      </Section>
    </div>
  );
}

export function AboutPage({ onNavigate }: { onNavigate: Nav }) {
  return (
    <Section>
      <div className={`grid gap-10 ${doctor.photo ? "md:grid-cols-[220px_1fr]" : ""}`}>
        <Photo className="max-w-[260px]" />
        <div>
          <h1 className="text-foreground mb-2" style={{ ...display, fontSize: "2rem" }}>{t("About {name}", { name: t(doctor.fullName) })}</h1>
          {doctor.qualificationsLine && <p className="text-muted-foreground">{t(doctor.qualificationsLine)}</p>}
          {doctor.registration && <p className="text-muted-foreground text-sm mt-1">{t(doctor.registration)}</p>}

          {doctor.intro.length === 0 && doctor.education.length === 0 && (
            <p className="text-base text-muted-foreground mt-6">{t("A fuller profile, with qualifications and registration details, is coming soon.")}</p>
          )}

          {doctor.intro.length > 0 && (
            <div className="space-y-3 text-base text-muted-foreground leading-relaxed mt-6">
              {doctor.intro.map((p, i) => <p key={i}>{t(p)}</p>)}
            </div>
          )}

          {doctor.education.length > 0 && (
            <>
              <h2 className="text-foreground mt-8 mb-3 text-sm flex items-center gap-2" style={{ fontWeight: 600 }}><GraduationCap className="w-4 h-4 text-primary" aria-hidden />{t("Formal education")}</h2>
              <CredentialList items={doctor.education} />
            </>
          )}

          {doctor.training.length > 0 && (
            <>
              <h2 className="text-foreground mt-8 mb-3 text-sm flex items-center gap-2" style={{ fontWeight: 600 }}><ShieldCheck className="w-4 h-4 text-primary" aria-hidden />{t("Additional credentials & training")}</h2>
              <CredentialList items={doctor.training} />
            </>
          )}

          {doctor.vision && <p className="text-base text-muted-foreground leading-relaxed mt-8">{t(doctor.vision)}</p>}

          {doctor.memberships.length > 0 && (
            <>
              <h2 className="text-foreground mt-8 mb-3 text-sm flex items-center gap-2" style={{ fontWeight: 600 }}><ShieldCheck className="w-4 h-4 text-primary" aria-hidden />{t("Memberships")}</h2>
              <ul className="border border-border rounded-xl divide-y divide-border">
                {doctor.memberships.map(m => <li key={m} className="px-4 py-3 text-base">{t(m)}</li>)}
              </ul>
            </>
          )}

          <h2 className="text-foreground mt-8 mb-3 text-sm" style={{ fontWeight: 600 }}>{t("Consultation approach")}</h2>
          <ul className="space-y-2 text-base text-muted-foreground">
            {consultation.approach.map(a => <li key={a.title}><span className="text-foreground">{t(a.title)}.</span> {t(a.text)}</li>)}
          </ul>
          <MainCta onNavigate={onNavigate} className="mt-8" />
        </div>
      </div>
    </Section>
  );
}

export function ConsultationsPage({ onNavigate }: { onNavigate: Nav }) {
  return (
    <Section>
      <h1 className="text-foreground mb-4" style={{ ...display, fontSize: "2rem" }}>{t(consultation.title)}</h1>
      <p className="text-muted-foreground max-w-2xl leading-relaxed mb-6">{t(consultation.intro)}</p>
      <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-8">
        {consultation.areas.map(a => (
          <li key={a.name} className="surface rounded-2xl p-4">
            <div className="text-base text-foreground" style={{ fontWeight: 600 }}>{t(a.name)}</div>
            {a.text && <p className="text-sm text-muted-foreground mt-1">{t(a.text)}</p>}
          </li>
        ))}
      </ul>
      <DisclaimerNote className="mb-14" />

      <H2>{t("Approach")}</H2>
      <div className="grid md:grid-cols-3 gap-4 mb-12">
        {consultation.approach.map(a => (
          <div key={a.title} className="surface rounded-2xl p-4">
            <div className="text-base text-foreground mb-1" style={{ fontWeight: 600 }}>{t(a.title)}</div>
            <p className="text-sm text-muted-foreground leading-relaxed">{t(a.text)}</p>
          </div>
        ))}
      </div>

      <H2>{t("Fees")}</H2>
      <FeeCards detailed />
      <p className="text-sm text-muted-foreground mt-3 mb-12">{t("All consultations are {n} minutes and take place {mode}.", { n: consultation.durationMinutes, mode: t(consultation.mode) })}</p>

      <div className="bg-secondary/50 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-base text-foreground">{portalReady ? t("Consultations start with a {call}.", { call: callName() }) : t("To request a consultation, please send an enquiry first.")}</p>
        <MainCta onNavigate={onNavigate} />
      </div>
    </Section>
  );
}

export function EnquiryPage() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    if (data.get("_gotcha")) return; // spam trap
    data.delete("_gotcha");

    if (enquiry.formEndpoint) {
      setStatus("sending");
      try {
        const res = await fetch(enquiry.formEndpoint, { method: "POST", body: data, headers: { Accept: "application/json" } });
        if (!res.ok) throw new Error(String(res.status));
        setStatus("sent");
        form.reset();
      } catch {
        setStatus("error");
      }
      return;
    }
    if (enquiry.email) {
      const body = [...data.entries()].filter(([k]) => k !== "consent").map(([k, v]) => `${k}: ${v}`).join("\n");
      window.location.href = `mailto:${enquiry.email}?subject=${encodeURIComponent("Consultation enquiry")}&body=${encodeURIComponent(body)}`;
      setStatus("sent");
      return;
    }
    setStatus("error");
  }

  return (
    <Section>
      <div className="max-w-xl mx-auto">
        <h1 className="text-foreground mb-2" style={{ ...display, fontSize: "2rem" }}>{t("Consultation enquiry")}</h1>
        <p className="text-base text-muted-foreground mb-6">
          {t("Please tell us briefly about your health concern. The clinic will reply by email.")}
        </p>
        {status === "sent" ? (
          <div className="surface rounded-2xl p-8 text-center" role="status">
            <CheckCircle className="w-10 h-10 text-primary mx-auto mb-3" aria-hidden />
            <div className="text-foreground mb-1" style={{ fontWeight: 600 }}>{t("Thank you")}</div>
            <p className="text-base text-muted-foreground">{t("Your enquiry has been received. The clinic will reply by email.")}</p>
          </div>
        ) : (
          <form className="surface rounded-2xl p-6 space-y-4" onSubmit={onSubmit}>
            <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            <div className="grid sm:grid-cols-2 gap-4">
              <div><label htmlFor="f-name" className="block text-base mb-1.5">{t("Full name")}</label><input id="f-name" name="name" required className={inputCls} autoComplete="name" /></div>
              <div><label htmlFor="f-age" className="block text-base mb-1.5">{t("Age")}</label><input id="f-age" name="age" inputMode="numeric" className={inputCls} /></div>
              <div><label htmlFor="f-email" className="block text-base mb-1.5">{t("Email")}</label><input id="f-email" name="email" type="email" required className={inputCls} autoComplete="email" /></div>
              <div><label htmlFor="f-phone" className="block text-base mb-1.5">{t("Phone")}</label><input id="f-phone" name="phone" type="tel" className={inputCls} autoComplete="tel" /></div>
            </div>
            <div>
              <label htmlFor="f-country" className="block text-base mb-1.5">{t("Country of residence")}</label>
              <select id="f-country" name="country" className={inputCls}><CountryOptions /></select>
            </div>
            <div>
              <label htmlFor="f-msg" className="block text-base mb-1.5">{t("What would you like help with?")}</label>
              <textarea id="f-msg" name="message" rows={4} required className={`${inputCls} resize-none`} placeholder={t("A few lines about your health concern and how long you have had it.")} />
              <p className="text-sm text-muted-foreground mt-1.5">{t("Please keep this brief and leave out detailed medical information or reports. The clinic will explain how to share those if a consultation is arranged.")}</p>
            </div>
            <label className="flex gap-3 text-sm text-muted-foreground">
              <input type="checkbox" name="consent" value="yes" required className="mt-0.5 w-5 h-5 accent-primary shrink-0" />
              <span>
                {t("I agree that the clinic may use this information to respond to my enquiry.")}
                {enquiry.privacyNoticeUrl && <> <a href={enquiry.privacyNoticeUrl} className="underline" target="_blank" rel="noreferrer">{t("Privacy notice")}</a>.</>}
              </span>
            </label>
            {status === "error" && (
              <div className="flex gap-2 text-sm text-destructive" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
                <span>{t("Sorry, the enquiry could not be sent.")} {enquiry.email ? <>{t("Please email")} <a className="underline" href={`mailto:${enquiry.email}`}>{enquiry.email}</a>.</> : t("Online enquiries are still being set up. Please check back soon.")}</span>
              </div>
            )}
            <button disabled={status === "sending"} className="w-full btn-primary bg-primary text-primary-foreground py-3 rounded-xl text-base disabled:opacity-60">
              {status === "sending" ? t("Sending…") : t("Send enquiry")}
            </button>
          </form>
        )}
        <div className="mt-6 flex gap-2 text-sm text-muted-foreground">
          <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
          {t("This form is not for medical emergencies. In an emergency, contact your local emergency services.")}
        </div>
      </div>
    </Section>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-border py-8 text-sm text-muted-foreground">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-wrap gap-4 justify-between">
        <span>© {new Date().getFullYear()} {site.name}{enquiry.email && <> · <a className="hover:underline" href={`mailto:${enquiry.email}`}>{enquiry.email}</a></>}</span>
        <span>{t("Information on this website is general and is not a substitute for a consultation.")}</span>
      </div>
    </footer>
  );
}
