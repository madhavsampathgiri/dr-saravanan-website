import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CreditCard, Smartphone, Landmark, CheckCircle, XCircle, Download, Lock, ShieldCheck, X, Loader2, Calendar, Receipt as ReceiptIcon, Sparkles } from "lucide-react";
import { useAuth } from "../../../lib/auth";
import { when, istDay } from "../../../lib/time";
import { consultation, payments, site } from "../../../content";
import {
  addReceipt, consultationFee, currencyFor, looksLikeRealCard, money, planPrice, resetLedger,
  setSubscriptionCancelled, simulateCard, simulateUpi, useLedger, type Currency, type Method, type Receipt,
} from "../../../lib/payments";
import { useMyBookings } from "./PatientPages";
import { t, inEnglish } from "../../../lib/i18n";
import { friendlyError } from "../../../lib/supabase";
import { Card, Empty, ErrorNote, Notice, Page, PageTitle, Spinner, btnOutline, btnPrimary, btnSmall, display, inputCls } from "../portal/ui";

interface Charge {
  title: string;
  /** Saved on the receipt, always in English. */
  record: string;
  lines: { label: string; amount: number }[];
  currency: Currency;
  bookingId?: string;
  planId?: string;
  recurring?: string;
}

const methodNames: Record<Method, string> = { card: "Card", upi: "UPI", netbanking: "Net banking" };
const methodLabel = (m: Method) => t(methodNames[m]);

export function PaymentsPage() {
  const { profile } = useAuth();
  const { data: bookings, loading } = useMyBookings();
  const { ledger, loading: ledgerLoading, error: ledgerError } = useLedger(profile?.id);
  const [actionError, setActionError] = useState<unknown>(null);
  const [charge, setCharge] = useState<Charge | null>(null);
  if (!profile) return null;

  const cur = currencyFor(profile.country);
  const fee = consultationFee(cur);
  const sub = ledger.subscription;
  const subActive = Boolean(sub && new Date(sub.renewsAt) > new Date());
  const subPlan = sub ? payments.plans.find(p => p.id === sub.planId) : undefined;
  const paidIds = new Set(ledger.receipts.map(r => r.bookingId).filter(Boolean));
  const billable = (bookings ?? []).filter(b => b.kind === "consultation" && (b.status === "booked" || b.status === "completed"));
  const unpaid = billable.filter(b => !paidIds.has(b.id) && !subActive);
  const covered = subActive ? billable.filter(b => !paidIds.has(b.id)) : [];
  const due = unpaid.length * fee.total;

  const feeLines = [
    { label: t("Consultation fee ({n} min)", { n: consultation.durationMinutes }), amount: fee.consultation },
    { label: t("Platform fee"), amount: fee.platform },
  ];
  const payBooking = (id: string, at: string) => setCharge({
    title: t("Consultation, {time}", { time: when(at, false) }),
    record: inEnglish(() => `Consultation, ${when(at, false)}`),
    lines: feeLines, currency: cur, bookingId: id,
  });
  const subscribe = (planId: string) => {
    const p = payments.plans.find(x => x.id === planId)!;
    setCharge({ title: t(p.name), record: p.name, lines: [{ label: t("{plan}, first {per}", { plan: t(p.name), per: t(p.per) }), amount: planPrice(planId, cur) }], currency: cur, planId, recurring: t("Renews every {per} until you cancel.", { per: t(p.per) }) });
  };

  return (
    <Page>
      <PageTitle eyebrow={t("Billing")} title={t("Payments")} sub={t("Fees, plans and receipts for your consultations.")} />

      {payments.testMode && (
        <div className="mb-6">
          <Notice tone="warn">
            <strong>{t("Test checkout.")}</strong> {t("No real money is taken. Receipts are saved to your account, but card, UPI and bank details are never saved or sent anywhere. Prices are placeholders.")}{" "}
            {t("Use the test card {card} with any future expiry and any 3-digit CVC (or {declined} to see a declined payment). Please don't enter a real card.", { card: payments.testCards.success, declined: payments.testCards.declined })}
          </Notice>
        </div>
      )}

      <div className="grid md:grid-cols-[1.3fr_1fr] gap-4 mb-8">
        <Card>
          <div className="text-sm text-muted-foreground mb-2" style={{ fontWeight: 600 }}>{t("Amount due")}</div>
          {loading && !bookings ? <Spinner /> : (
            <>
              <div className="text-3xl text-foreground mb-4" style={display}>{money(due, cur)}</div>
              {unpaid.length > 0 ? (
                <ul className="space-y-2">
                  {unpaid.map(b => (
                    <li key={b.id} className="flex flex-wrap items-center gap-3 border border-border rounded-xl px-3 py-2.5">
                      <Calendar className="w-4 h-4 text-primary shrink-0" aria-hidden />
                      <div className="flex-1 min-w-[min(11rem,100%)]">
                        <div className="text-base">{t("Consultation, {time}", { time: when(b.starts_at, false) })}</div>
                        <div className="text-sm text-muted-foreground">{money(fee.total, cur)} · {b.status === "completed" ? t("completed") : t("upcoming")}</div>
                      </div>
                      <button className={btnPrimary} onClick={() => payBooking(b.id, b.starts_at)}>{t("Pay {amount}", { amount: money(fee.total, cur) })}</button>
                    </li>
                  ))}
                </ul>
              ) : (
                <>
                  <p className="text-base text-muted-foreground mb-4">
                    {covered.length ? t(covered.length > 1 ? "Nothing to pay. {n} consultations are covered by your plan." : "Nothing to pay. {n} consultation is covered by your plan.", { n: covered.length }) : t("Nothing to pay right now. Fees for booked consultations appear here.")}
                  </p>
                  {!subActive && (
                    <button className={btnOutline} onClick={() => setCharge({ title: t("Consultation, paid in advance"), record: "Consultation, paid in advance", lines: feeLines, currency: cur })}>
                      {t("Pay for a consultation in advance")}
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </Card>

        <Card>
          <div className="text-sm text-muted-foreground mb-2" style={{ fontWeight: 600 }}>{t("Your plan")}</div>
          {sub && subPlan && subActive ? (
            <>
              <div className="text-xl text-foreground mb-1" style={display}>{t(subPlan.name)}</div>
              <div className="text-sm text-muted-foreground mb-1">{t("{price} every {per} · {n} consultations", { price: money(planPrice(subPlan.id, cur), cur), per: t(subPlan.per), n: subPlan.consultations })}</div>
              <div className="text-sm mb-4">
                {sub.cancelled
                  ? <span className="text-amber-800">{t("Cancelled. Ends {date}.", { date: istDay(sub.renewsAt) })}</span>
                  : <span className="text-muted-foreground">{t("Next payment {date}.", { date: istDay(sub.renewsAt) })}</span>}
              </div>
              <button className={btnSmall} onClick={() => {
                if (sub.cancelled || window.confirm(t("Cancel your {plan}? It stays active until {date}.", { plan: t(subPlan.name), date: istDay(sub.renewsAt) }))) setSubscriptionCancelled(!sub.cancelled).catch(setActionError);
              }}>{sub.cancelled ? t("Resume plan") : t("Cancel plan")}</button>
            </>
          ) : (
            <>
              <div className="text-xl text-foreground mb-1" style={display}>{t("Pay per consultation")}</div>
              <p className="text-base text-muted-foreground mb-4">{t("{price} for each {n}-minute consultation. A plan can work out cheaper if you see Dr. Saravanan regularly.", { price: money(fee.total, cur), n: consultation.durationMinutes })}</p>
              <a href="#plans" onClick={e => { e.preventDefault(); document.getElementById("plans")?.scrollIntoView({ behavior: "smooth" }); }} className={btnSmall}>{t("See plans")}</a>
            </>
          )}
        </Card>
      </div>

      <h2 id="plans" className="text-base mb-3 scroll-mt-6" style={{ fontWeight: 600 }}>{t("Ways to pay")}</h2>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-8">
        <PlanCard name={t("Per consultation")} price={money(fee.total, cur)} per={t("consultation")} current={!subActive}
          points={[t("{a} consultation + {b} platform fee", { a: money(fee.consultation, cur), b: money(fee.platform, cur) }), t("Pay only when you book"), t("No commitment")]} />
        {payments.plans.map(p => {
          const price = planPrice(p.id, cur);
          const saving = p.consultations * fee.total - price;
          return (
            <PlanCard key={p.id} name={t(p.name)} price={money(price, cur)} per={t(p.per)} points={p.points.map(x => t(x))} highlight={p.id === "quarterly"}
              badge={saving > 0 ? t("Save {amount}", { amount: money(saving, cur) }) : undefined} current={subActive && sub?.planId === p.id}
              action={subActive && sub?.planId === p.id ? undefined : <button className={`${btnPrimary} w-full`} onClick={() => subscribe(p.id)}>{subActive ? t("Switch to this plan") : t("Subscribe")}</button>} />
          );
        })}
      </div>

      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base" style={{ fontWeight: 600 }}>{t("Payment history")}</h2>
        {payments.testMode && ledger.receipts.length > 0 && (
          <button className="text-sm text-muted-foreground hover:text-foreground underline" onClick={() => { if (window.confirm(t("Delete your test payments and plan?"))) resetLedger().catch(setActionError); }}>{t("Clear test payments")}</button>
        )}
      </div>
      <div className="mb-3"><ErrorNote error={actionError || ledgerError} /></div>
      {ledgerLoading ? <Spinner /> : ledger.receipts.length === 0 ? <Empty>{t("No payments yet.")}</Empty> : (
        <div className="surface rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-secondary/50 text-xs text-muted-foreground text-left">
              <tr><th className="p-3 font-normal">{t("Date")}</th><th className="p-3 font-normal">{t("Description")}</th><th className="p-3 font-normal hidden sm:table-cell">{t("Method")}</th><th className="p-3 font-normal text-right">{t("Amount")}</th><th className="p-3" /></tr>
            </thead>
            <tbody>
              {ledger.receipts.map(r => (
                <tr key={r.id} className="border-t border-border">
                  <td className="p-3 whitespace-nowrap">{istDay(r.at)}</td>
                  <td className="p-3">{r.description}<div className="text-xs text-muted-foreground">{r.id} · <span className="text-primary">{t("Paid")}</span></div></td>
                  <td className="p-3 hidden sm:table-cell text-muted-foreground">{methodLabel(r.method)}</td>
                  <td className="p-3 text-right whitespace-nowrap">{money(r.amount, r.currency)}</td>
                  <td className="p-3 text-right"><button className={btnSmall} onClick={() => downloadReceipt(r, profile.full_name)} aria-label={`${t("Download receipt")} ${r.id}`}><Download className="w-3 h-3" aria-hidden />{t("Receipt")}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground mt-4 flex gap-1.5"><Lock className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden />
        {payments.testMode ? t("Test mode: receipts are saved to your account, but card, UPI and bank details are never stored.") : t("Payments are handled by a secure payment provider.")}
      </p>

      {charge && <Checkout charge={charge} email={profile.email ?? ""} onClose={() => setCharge(null)}
        onPaid={method => addReceipt({
          description: charge.record, amount: charge.lines.reduce((s, l) => s + l.amount, 0), currency: charge.currency,
          method, bookingId: charge.bookingId, planId: charge.planId,
        })} />}
    </Page>
  );
}

function PlanCard({ name, price, per, points, action, current, highlight, badge }: {
  name: string; price: string; per: string; points: string[]; action?: ReactNode; current?: boolean; highlight?: boolean; badge?: string;
}) {
  return (
    <div className={`surface rounded-2xl p-5 flex flex-col ${highlight ? "ring-2 ring-accent/50" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="text-base" style={{ fontWeight: 600 }}>{name}</div>
        {badge && <span className="text-[11px] px-2 py-0.5 rounded-full bg-accent/15 text-accent whitespace-nowrap inline-flex items-center gap-1"><Sparkles className="w-3 h-3" aria-hidden />{badge}</span>}
      </div>
      <div className="mb-3"><span className="text-2xl text-foreground" style={display}>{price}</span><span className="text-sm text-muted-foreground"> / {per}</span></div>
      <ul className="text-base text-muted-foreground space-y-1.5 mb-5 flex-1">
        {points.map(p => <li key={p} className="flex gap-2"><CheckCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden />{p}</li>)}
      </ul>
      {current ? <div className="text-sm text-center text-primary border border-primary/30 bg-secondary/40 rounded-lg py-2">{t("Current plan")}</div> : action}
    </div>
  );
}

function downloadReceipt(r: Receipt, name: string) {
  // The receipt file is always in English.
  const text = inEnglish(() => [
    `${site.name}`,
    `RECEIPT${payments.testMode ? " (TEST - no money was taken)" : ""}`,
    "",
    `Receipt no.: ${r.id}`,
    `Date: ${when(r.at, false)}`,
    ...(name ? [`Billed to: ${name}`] : []),
    `Item: ${r.description}`,
    `Paid by: ${methodNames[r.method]}`,
    `Amount: ${money(r.amount, r.currency)}`,
  ].join("\n"));
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `receipt-${r.id}.txt` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------------- Checkout (simulation) ---------------- */

type Step = "form" | "processing" | "bank" | "success" | "failed";
const banks = ["State Bank of India", "HDFC Bank", "ICICI Bank", "Axis Bank", "Kotak Mahindra Bank", "Bank of Baroda", "Canara Bank", "Indian Bank"];

const fmtCard = (v: string) => v.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
const fmtExpiry = (v: string) => { const d = v.replace(/\D/g, "").slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };
function expiryOk(v: string) {
  const m = /^(\d{2})\/(\d{2})$/.exec(v); if (!m) return false;
  const mm = Number(m[1]), yy = 2000 + Number(m[2]);
  if (mm < 1 || mm > 12) return false;
  const now = new Date();
  return yy > now.getFullYear() || (yy === now.getFullYear() && mm >= now.getMonth() + 1);
}

function Checkout({ charge, email, onClose, onPaid }: { charge: Charge; email: string; onClose: () => void; onPaid: (m: Method) => Promise<Receipt> }) {
  const total = charge.lines.reduce((s, l) => s + l.amount, 0);
  const methods: Method[] = charge.currency === "INR" ? ["card", "upi", "netbanking"] : ["card"];
  const [method, setMethod] = useState<Method>("card");
  const [step, setStep] = useState<Step>("form");
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  // Typed details: kept in memory only, gone when the checkout closes.
  const [card, setCard] = useState({ name: "", number: "", expiry: "", cvc: "" });
  const [upi, setUpi] = useState("");
  const [bank, setBank] = useState("");
  const [agree, setAgree] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  const busy = step === "processing";

  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && step !== "processing") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, onClose]);
  useEffect(() => { if (step === "form") setTimeout(() => first.current?.focus(), 0); }, [method, step]);

  const realCard = method === "card" && looksLikeRealCard(card.number);

  function finish(ok: boolean, why = "") {
    setStep("processing");
    setTimeout(() => {
      if (!ok) { setError(why); setStep("failed"); return; }
      onPaid(method).then(
        r => { setReceipt(r); setStep("success"); },
        e => { setError(`${t("The payment couldn't be saved:")} ${friendlyError(e)}`); setStep("failed"); },
      );
    }, 1600);
  }

  function pay(e: FormEvent) {
    e.preventDefault(); setError("");
    if (!agree) return setError(t("Please agree to the payment terms."));
    if (method === "card") {
      if (!card.name.trim()) return setError(t("Enter the name on the card."));
      const r = simulateCard(card.number);
      if (r === "not-test") return setError(t("This is a test checkout. Only the test card numbers shown work. Please don't enter a real card."));
      if (!expiryOk(card.expiry)) return setError(t("Enter a valid expiry date in the future (MM/YY)."));
      if (!/^\d{3}$/.test(card.cvc)) return setError(t("Enter the 3-digit security code (CVC)."));
      return finish(r === "success", t("Your card was declined (test). No money was taken. Try the other test card."));
    }
    if (method === "upi") {
      const r = simulateUpi(upi);
      if (r === "not-test") return setError(t("This is a test checkout. Use the UPI ID {ok} (or {bad} to see a failure).", { ok: payments.testUpi.success, bad: payments.testUpi.declined }));
      return finish(r === "success", t("The UPI payment was declined (test). No money was taken."));
    }
    if (!bank) return setError(t("Choose your bank."));
    setStep("bank");
  }

  const close = () => { if (!busy) onClose(); };

  // Rendered on <body> so the page's entrance animation can't clip the overlay.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="co-title">
      <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px] page-in" onClick={close} />
      <div className="relative bg-card w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[95vh] overflow-y-auto page-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" aria-hidden />
            <h2 id="co-title" className="text-lg" style={{ fontWeight: 600 }}>{t("Checkout")}</h2>
            {payments.testMode && <span className="text-[10px] uppercase tracking-wide bg-amber-100 text-amber-900 whitespace-nowrap px-2 py-0.5 rounded-full">{t("Test mode")}</span>}
          </div>
          <button onClick={close} disabled={busy} className="p-1.5 rounded-md hover:bg-muted" aria-label={t("Close")}><X className="w-5 h-5" /></button>
        </div>

        <div className="px-5 py-4 bg-secondary/40 border-b border-border">
          <div className="text-sm text-foreground mb-2">{charge.title}</div>
          <div className="space-y-1 text-sm text-muted-foreground">
            {charge.lines.map(l => <div key={l.label} className="flex justify-between"><span>{l.label}</span><span>{money(l.amount, charge.currency)}</span></div>)}
          </div>
          <div className="flex justify-between border-t border-border mt-2 pt-2 text-foreground"><span style={{ fontWeight: 600 }}>{t("Total")}</span><span style={{ fontWeight: 600 }}>{money(total, charge.currency)}</span></div>
          {charge.recurring && <div className="text-xs text-muted-foreground mt-1">{charge.recurring}</div>}
        </div>

        {step === "success" && receipt ? (
          <div className="p-6 text-center">
            <CheckCircle className="w-12 h-12 text-primary mx-auto mb-3" aria-hidden />
            <div className="text-xl mb-1" style={display}>{t("Payment successful")}</div>
            <p className="text-base text-muted-foreground mb-1">{t("{amount} paid by {method}.", { amount: money(receipt.amount, receipt.currency), method: methodLabel(receipt.method) })}</p>
            <p className="text-sm text-muted-foreground mb-5">{t("Receipt")} {receipt.id}{email ? ` · ${t("a copy would be emailed to {email}", { email })}` : ""}{payments.testMode ? ` ${t("(test, no money taken)")}` : ""}</p>
            <div className="flex justify-center gap-2">
              <button className={btnOutline} onClick={() => downloadReceipt(receipt, "")}><Download className="w-4 h-4 inline mr-1" aria-hidden />{t("Receipt")}</button>
              <button className={btnPrimary} onClick={onClose}>{t("Done")}</button>
            </div>
          </div>
        ) : step === "failed" ? (
          <div className="p-6 text-center">
            <XCircle className="w-12 h-12 text-destructive mx-auto mb-3" aria-hidden />
            <div className="text-xl mb-1" style={display}>{t("Payment failed")}</div>
            <p className="text-base text-muted-foreground mb-5">{error}</p>
            <div className="flex justify-center gap-2">
              <button className={btnOutline} onClick={onClose}>{t("Cancel")}</button>
              <button className={btnPrimary} onClick={() => { setError(""); setStep("form"); }}>{t("Try again")}</button>
            </div>
          </div>
        ) : step === "processing" ? (
          <div className="p-10 text-center" role="status">
            <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto mb-3" aria-hidden />
            <div className="text-base">{t("Processing your payment…")}</div>
            <div className="text-sm text-muted-foreground mt-1">{t("Please don't close this window.")}</div>
          </div>
        ) : step === "bank" ? (
          <div className="p-6">
            <div className="border border-border rounded-xl p-5 text-center">
              <Landmark className="w-8 h-8 text-primary mx-auto mb-2" aria-hidden />
              <div className="text-sm mb-1" style={{ fontWeight: 600 }}>{bank}</div>
              <p className="text-sm text-muted-foreground mb-4">{t("This stands in for your bank's login page. In test mode, choose what happens.")}</p>
              <div className="text-lg mb-4" style={display}>{t("Approve {amount} to {name}?", { amount: money(total, charge.currency), name: t(site.name) })}</div>
              <div className="flex justify-center gap-2">
                <button className={btnOutline} onClick={() => finish(false, t("The bank payment was not approved (test). No money was taken."))}>{t("Decline")}</button>
                <button className={btnPrimary} onClick={() => finish(true)}>{t("Approve payment")}</button>
              </div>
            </div>
          </div>
        ) : (
          <form className="p-5" onSubmit={pay} autoComplete="off" noValidate>
            {methods.length > 1 && (
              <div className="grid grid-cols-3 gap-2 mb-5" role="tablist" aria-label={t("Payment method")}>
                {methods.map(m => {
                  const Icon = m === "card" ? CreditCard : m === "upi" ? Smartphone : Landmark;
                  return (
                    <button key={m} type="button" role="tab" aria-selected={method === m} onClick={() => { setMethod(m); setError(""); }}
                      className={`flex flex-col items-center gap-1 py-3 rounded-xl border text-sm ${method === m ? "border-primary bg-secondary/60 text-primary" : "border-border hover:bg-muted"}`}>
                      <Icon className="w-5 h-5" aria-hidden />{methodLabel(m)}
                    </button>
                  );
                })}
              </div>
            )}

            {method === "card" && (
              <div className="space-y-3">
                <Field label={t("Name on card")} id="co-name">
                  <input ref={first} id="co-name" value={card.name} onChange={e => setCard({ ...card, name: e.target.value })} autoComplete="off" maxLength={80} className={inputCls} placeholder={t("As printed on the card")} />
                </Field>
                <Field label={t("Card number")} id="co-num">
                  <div className="relative">
                    <input id="co-num" value={card.number} onChange={e => setCard({ ...card, number: fmtCard(e.target.value) })} inputMode="numeric" autoComplete="off"
                      className={`${inputCls} pr-14 font-mono sm:tracking-wider ${realCard ? "border-destructive focus:ring-destructive/40" : ""}`} placeholder={payments.testCards.success} aria-invalid={realCard} aria-describedby="co-num-hint" />
                    <span className="absolute right-3 inset-y-0 flex items-center text-[11px] text-muted-foreground">{card.number.startsWith("4") ? "VISA" : <CreditCard className="w-4 h-4" aria-hidden />}</span>
                  </div>
                  <p id="co-num-hint" className={`text-xs mt-1 ${realCard ? "text-destructive" : "text-muted-foreground"}`}>
                    {realCard ? t("That isn't a test card. Please don't enter a real card here.") : <>{t("Test card:")} <button type="button" className="font-mono underline" onClick={() => setCard({ ...card, number: payments.testCards.success })}>{payments.testCards.success}</button></>}
                  </p>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("Expiry")} id="co-exp"><input id="co-exp" value={card.expiry} onChange={e => setCard({ ...card, expiry: fmtExpiry(e.target.value) })} inputMode="numeric" autoComplete="off" className={inputCls} placeholder="MM/YY" /></Field>
                  <Field label="CVC" id="co-cvc"><input id="co-cvc" type="password" value={card.cvc} onChange={e => setCard({ ...card, cvc: e.target.value.replace(/\D/g, "").slice(0, 3) })} inputMode="numeric" autoComplete="off" className={inputCls} placeholder="123" /></Field>
                </div>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" disabled className="accent-primary" />{t("Save this card for future payments")} {payments.testMode && t("(off in test mode)")}
                </label>
              </div>
            )}

            {method === "upi" && (
              <div className="space-y-3">
                <Field label={t("UPI ID")} id="co-upi">
                  <input ref={first} id="co-upi" value={upi} onChange={e => setUpi(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} className={inputCls} placeholder="yourname@bank" />
                  <p className="text-xs text-muted-foreground mt-1">{t("Test UPI ID:")} <button type="button" className="font-mono underline" onClick={() => setUpi(payments.testUpi.success)}>{payments.testUpi.success}</button></p>
                </Field>
                <p className="text-sm text-muted-foreground">{t("After you pay, you would approve the request in your UPI app (Google Pay, PhonePe, Paytm, BHIM).")}</p>
              </div>
            )}

            {method === "netbanking" && (
              <Field label={t("Your bank")} id="co-bank">
                <select id="co-bank" value={bank} onChange={e => setBank(e.target.value)} className={inputCls}>
                  <option value="">{t("Choose a bank")}</option>
                  {banks.map(b => <option key={b}>{b}</option>)}
                </select>
              </Field>
            )}

            <label className="flex items-start gap-3 text-sm text-muted-foreground mt-5">
              <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} className="accent-primary mt-0.5 w-5 h-5 shrink-0" />
              <span>{t("I agree to pay {amount}.", { amount: money(total, charge.currency) })}{charge.recurring ? ` ${charge.recurring}` : ""} {t("Consultations cancelled at least 24 hours ahead are refunded (placeholder policy).")}</span>
            </label>

            {error && <p className="text-base text-destructive mt-3" role="alert">{error}</p>}

            <button disabled={realCard} className={`${btnPrimary} w-full mt-4 py-3 text-lg inline-flex items-center justify-center gap-2`}>
              <Lock className="w-4 h-4" aria-hidden />{t("Pay {amount}", { amount: money(total, charge.currency) })}
            </button>
            <p className="text-[11px] text-muted-foreground text-center mt-3 flex items-center justify-center gap-1">
              <ReceiptIcon className="w-3 h-3" aria-hidden />{payments.testMode ? t("Simulated payment. Nothing is charged or stored.") : t("Secured payment.")}
            </p>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return <div><label htmlFor={id} className="block text-base mb-1.5">{label}</label>{children}</div>;
}
