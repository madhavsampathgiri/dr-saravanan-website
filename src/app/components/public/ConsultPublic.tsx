import { useState, type ReactNode, type FormEvent } from "react";
import { Mail, ClipboardList, CalendarCheck, Video, CheckCircle, Info, GraduationCap, ShieldCheck, AlertCircle, PhoneCall, UserCheck } from "lucide-react";
import { site, doctor, consultation, fees, enquiry, discoveryCall } from "../../../content";
import { portalReady } from "../../../lib/supabase";

type Nav = (p: string) => void;

const display = { fontFamily: "var(--font-display)", fontWeight: 500 } as const;
const inputCls =
  "w-full bg-input-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
const usd = (n: number) => "US$" + n;

const callName = `${discoveryCall.free ? "free " : ""}${discoveryCall.minutes}-minute discovery call`;

const portalSteps = [
  { icon: PhoneCall, title: "Book a discovery call", desc: `Choose a time for a ${callName}. Booking creates your patient login.` },
  { icon: UserCheck, title: "Confirmation", desc: "After the call, Dr. Saravanan confirms whether a consultation is right for you." },
  { icon: ClipboardList, title: "Questionnaire & reports", desc: "You share your health history and any recent medical reports through your patient page." },
  { icon: CalendarCheck, title: "Book a consultation", desc: "You choose an available time for your consultation." },
  { icon: Video, title: "Consultation", desc: `A ${consultation.durationMinutes}-minute ${consultation.mode} consultation at the booked time.` },
];

const enquirySteps = [
  { icon: Mail, title: "Send an enquiry", desc: "Tell us briefly about your health concern using the enquiry form." },
  { icon: CheckCircle, title: "Confirmation", desc: "If a consultation is appropriate, the clinic replies by email with the next steps." },
  { icon: ClipboardList, title: "Questionnaire & reports", desc: "You share your health history and any recent medical reports before the appointment." },
  { icon: CalendarCheck, title: "Book & pay", desc: "You choose an available time and pay the consultation fee." },
  { icon: Video, title: "Consultation", desc: `A ${consultation.durationMinutes}-minute ${consultation.mode} consultation at the booked time.` },
];

function Section({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return (
    <section className={`py-14 sm:py-16 ${muted ? "bg-muted/40" : ""}`}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6">{children}</div>
    </section>
  );
}

function H2({ children }: { children: ReactNode }) {
  return <h2 className="text-foreground mb-6" style={{ ...display, fontSize: "1.6rem" }}>{children}</h2>;
}

function Photo({ className = "" }: { className?: string }) {
  if (!doctor.photo) return null;
  return <img src={doctor.photo} alt={doctor.name} className={`rounded-2xl object-cover aspect-[4/5] w-full ${className}`} />;
}

export function FeeCards({ detailed = false }: { detailed?: boolean }) {
  const d = fees.domestic;
  const i = fees.international;
  return (
    <div className="grid sm:grid-cols-2 gap-4">
      <div className="bg-card border border-border rounded-2xl p-5">
        <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Patients in India</div>
        <div className="text-3xl text-foreground mb-1" style={display}>{inr(d.consultation + d.platform)}</div>
        <div className="text-sm text-muted-foreground">per {consultation.durationMinutes}-minute consultation</div>
        {detailed && (
          <div className="text-sm space-y-1 border-t border-border pt-3 mt-3">
            <div className="flex justify-between"><span>Consultation fee</span><span>{inr(d.consultation)}</span></div>
            <div className="flex justify-between"><span>Platform fee</span><span>{inr(d.platform)}</span></div>
          </div>
        )}
      </div>
      <div className="bg-card border border-border rounded-2xl p-5">
        <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Patients outside India</div>
        {i ? (
          <>
            <div className="text-3xl text-foreground mb-1" style={display}>{usd(i.consultation + i.platform)}</div>
            <div className="text-sm text-muted-foreground">per {consultation.durationMinutes}-minute consultation</div>
            {detailed && (
              <div className="text-sm space-y-1 border-t border-border pt-3 mt-3">
                <div className="flex justify-between"><span>Consultation fee</span><span>{usd(i.consultation)}</span></div>
                <div className="flex justify-between"><span>Platform fee</span><span>{usd(i.platform)}</span></div>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground mt-2">The fee for international consultations is shared when the clinic replies to your enquiry.</p>
        )}
      </div>
    </div>
  );
}

/** The main call to action: book a discovery call once the portal is live, otherwise send an enquiry. */
function MainCta({ onNavigate, className = "" }: { onNavigate: Nav; className?: string }) {
  return portalReady
    ? <button onClick={() => onNavigate("book")} className={`bg-primary text-primary-foreground px-5 py-2.5 rounded-lg text-sm hover:bg-primary/90 ${className}`}>Book a {callName}</button>
    : <button onClick={() => onNavigate("enquiry")} className={`bg-primary text-primary-foreground px-5 py-2.5 rounded-lg text-sm hover:bg-primary/90 ${className}`}>Send an enquiry</button>;
}

export function HomePage({ onNavigate }: { onNavigate: Nav }) {
  return (
    <>
      <section className="py-16 sm:py-20 border-b border-border">
        <div className={`max-w-5xl mx-auto px-4 sm:px-6 grid gap-10 items-center ${doctor.photo ? "md:grid-cols-[1fr_260px]" : ""}`}>
          <div>
            <p className="text-sm text-primary mb-3">{site.tagline}</p>
            <h1 className="text-foreground mb-3" style={{ ...display, fontSize: "clamp(2rem, 4.5vw, 3rem)" }}>{doctor.name}</h1>
            {doctor.qualificationsLine && <p className="text-muted-foreground mb-2">{doctor.qualificationsLine}</p>}
            <p className="text-muted-foreground mb-8 max-w-xl leading-relaxed">{consultation.summary}</p>
            <div className="flex flex-wrap gap-3">
              <MainCta onNavigate={onNavigate} />
              <button onClick={() => onNavigate("about")} className="border border-border px-5 py-2.5 rounded-lg text-sm hover:bg-muted">About {doctor.name}</button>
            </div>
          </div>
          <Photo className="hidden md:block" />
        </div>
      </section>

      <Section>
        <H2>How consultations work</H2>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {(portalReady ? portalSteps : enquirySteps).map((s, i) => (
            <li key={i} className="bg-card border border-border rounded-xl p-4">
              <s.icon className="w-5 h-5 text-primary mb-3" aria-hidden />
              <div className="text-sm text-foreground mb-1" style={{ fontWeight: 600 }}>{i + 1}. {s.title}</div>
              <p className="text-xs text-muted-foreground leading-relaxed">{s.desc}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section muted>
        <div className="grid md:grid-cols-2 gap-10">
          <div>
            <H2>Areas of consultation</H2>
            <ul className="space-y-2 text-sm text-foreground">
              {consultation.areas.map(a => <li key={a.name} className="flex gap-2"><span className="text-primary">•</span>{a.name}</li>)}
            </ul>
            <button onClick={() => onNavigate("consultations")} className="mt-5 text-sm text-primary hover:underline">Consultation details →</button>
          </div>
          <div>
            <H2>Consultation fee</H2>
            <FeeCards />
          </div>
        </div>
      </Section>
    </>
  );
}

export function AboutPage({ onNavigate }: { onNavigate: Nav }) {
  return (
    <Section>
      <div className={`grid gap-10 ${doctor.photo ? "md:grid-cols-[220px_1fr]" : ""}`}>
        <Photo className="max-w-[260px]" />
        <div>
          <h1 className="text-foreground mb-2" style={{ ...display, fontSize: "2rem" }}>About {doctor.name}</h1>
          {doctor.qualificationsLine && <p className="text-muted-foreground">{doctor.qualificationsLine}</p>}
          {doctor.registration && <p className="text-muted-foreground text-sm mt-1">{doctor.registration}</p>}

          {doctor.intro.length === 0 && doctor.education.length === 0 && (
            <p className="text-sm text-muted-foreground mt-6">A fuller profile, with qualifications and registration details, is coming soon.</p>
          )}

          {doctor.intro.length > 0 && (
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed mt-6">
              {doctor.intro.map((p, i) => <p key={i}>{p}</p>)}
            </div>
          )}

          {doctor.education.length > 0 && (
            <>
              <h2 className="text-foreground mt-8 mb-3 text-sm flex items-center gap-2" style={{ fontWeight: 600 }}><GraduationCap className="w-4 h-4 text-primary" aria-hidden />Education & qualifications</h2>
              <ul className="border border-border rounded-xl divide-y divide-border">
                {doctor.education.map(e => (
                  <li key={e.degree} className="px-4 py-3 text-sm flex flex-wrap justify-between gap-2">
                    <span className="text-foreground">{e.degree}</span>
                    <span className="text-muted-foreground">{e.institution}{e.year ? `, ${e.year}` : ""}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {doctor.memberships.length > 0 && (
            <>
              <h2 className="text-foreground mt-8 mb-3 text-sm flex items-center gap-2" style={{ fontWeight: 600 }}><ShieldCheck className="w-4 h-4 text-primary" aria-hidden />Memberships</h2>
              <ul className="border border-border rounded-xl divide-y divide-border">
                {doctor.memberships.map(m => <li key={m} className="px-4 py-3 text-sm">{m}</li>)}
              </ul>
            </>
          )}

          <h2 className="text-foreground mt-8 mb-3 text-sm" style={{ fontWeight: 600 }}>Consultation approach</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {consultation.approach.map(a => <li key={a.title}><span className="text-foreground">{a.title}.</span> {a.text}</li>)}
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
      <h1 className="text-foreground mb-8" style={{ ...display, fontSize: "2rem" }}>Consultations</h1>
      <H2>Approach</H2>
      <div className="grid md:grid-cols-3 gap-4 mb-12">
        {consultation.approach.map(a => (
          <div key={a.title} className="bg-card border border-border rounded-xl p-4">
            <div className="text-sm text-foreground mb-1" style={{ fontWeight: 600 }}>{a.title}</div>
            <p className="text-xs text-muted-foreground leading-relaxed">{a.text}</p>
          </div>
        ))}
      </div>

      <H2>Areas of consultation</H2>
      <div className="grid sm:grid-cols-2 gap-3 mb-12">
        {consultation.areas.map(a => (
          <div key={a.name} className="bg-card border border-border rounded-xl p-4">
            <div className="text-sm text-foreground" style={{ fontWeight: 600 }}>{a.name}</div>
            {a.text && <p className="text-xs text-muted-foreground mt-1">{a.text}</p>}
          </div>
        ))}
      </div>

      <H2>Fees</H2>
      <FeeCards detailed />
      <p className="text-xs text-muted-foreground mt-3 mb-12">All consultations are {consultation.durationMinutes} minutes and take place {consultation.mode}.</p>

      <div className="bg-secondary/50 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-foreground">{portalReady ? `Consultations start with a ${callName}.` : "To request a consultation, please send an enquiry first."}</p>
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
        <h1 className="text-foreground mb-2" style={{ ...display, fontSize: "2rem" }}>Consultation enquiry</h1>
        <p className="text-sm text-muted-foreground mb-6">
          Please tell us briefly about your health concern. The clinic will reply by email.
        </p>
        {status === "sent" ? (
          <div className="bg-card border border-border rounded-2xl p-8 text-center" role="status">
            <CheckCircle className="w-10 h-10 text-primary mx-auto mb-3" aria-hidden />
            <div className="text-foreground mb-1" style={{ fontWeight: 600 }}>Thank you</div>
            <p className="text-sm text-muted-foreground">Your enquiry has been received. The clinic will reply by email.</p>
          </div>
        ) : (
          <form className="bg-card border border-border rounded-2xl p-6 space-y-4" onSubmit={onSubmit}>
            <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            <div className="grid sm:grid-cols-2 gap-4">
              <div><label htmlFor="f-name" className="block text-sm mb-1.5">Full name</label><input id="f-name" name="name" required className={inputCls} autoComplete="name" /></div>
              <div><label htmlFor="f-age" className="block text-sm mb-1.5">Age</label><input id="f-age" name="age" inputMode="numeric" className={inputCls} /></div>
              <div><label htmlFor="f-email" className="block text-sm mb-1.5">Email</label><input id="f-email" name="email" type="email" required className={inputCls} autoComplete="email" /></div>
              <div><label htmlFor="f-phone" className="block text-sm mb-1.5">Phone</label><input id="f-phone" name="phone" type="tel" className={inputCls} autoComplete="tel" /></div>
            </div>
            <div>
              <label htmlFor="f-country" className="block text-sm mb-1.5">Country of residence</label>
              <select id="f-country" name="country" className={inputCls}><option>India</option><option>Outside India</option></select>
            </div>
            <div>
              <label htmlFor="f-msg" className="block text-sm mb-1.5">What would you like help with?</label>
              <textarea id="f-msg" name="message" rows={4} required className={`${inputCls} resize-none`} placeholder="A few lines about your health concern and how long you have had it." />
              <p className="text-xs text-muted-foreground mt-1.5">Please keep this brief and leave out detailed medical information or reports. The clinic will explain how to share those if a consultation is arranged.</p>
            </div>
            <label className="flex gap-2 text-xs text-muted-foreground">
              <input type="checkbox" name="consent" value="yes" required className="mt-0.5 accent-primary" />
              <span>
                I agree that the clinic may use this information to respond to my enquiry.
                {enquiry.privacyNoticeUrl && <> See the <a href={enquiry.privacyNoticeUrl} className="underline" target="_blank" rel="noreferrer">privacy notice</a>.</>}
              </span>
            </label>
            {status === "error" && (
              <div className="flex gap-2 text-sm text-destructive" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
                <span>Sorry, the enquiry could not be sent. {enquiry.email ? <>Please email <a className="underline" href={`mailto:${enquiry.email}`}>{enquiry.email}</a>.</> : "Online enquiries are still being set up. Please check back soon."}</span>
              </div>
            )}
            <button disabled={status === "sending"} className="w-full bg-primary text-primary-foreground py-2.5 rounded-lg text-sm disabled:opacity-60">
              {status === "sending" ? "Sending…" : "Send enquiry"}
            </button>
          </form>
        )}
        <div className="mt-6 flex gap-2 text-xs text-muted-foreground">
          <Info className="w-4 h-4 shrink-0" aria-hidden />
          This form is not for medical emergencies. In an emergency, contact your local emergency services.
        </div>
      </div>
    </Section>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-border py-8 text-xs text-muted-foreground">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-wrap gap-4 justify-between">
        <span>© {new Date().getFullYear()} {site.name}{enquiry.email && <> · <a className="hover:underline" href={`mailto:${enquiry.email}`}>{enquiry.email}</a></>}</span>
        <span>Information on this website is general and is not a substitute for a consultation.</span>
      </div>
    </footer>
  );
}
