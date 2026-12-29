import { useEffect, useState } from "react";
import { fees, payments } from "../content";

import { db } from "./supabase";

/**
 * TEST PAYMENTS ONLY.
 *
 * Nothing typed into the checkout (card number, expiry, CVC, UPI ID, bank,
 * name) is stored or sent anywhere: it lives in the checkout form's memory
 * and is dropped when the checkout closes. What is saved, to the patient's
 * account (Supabase tables payments / subscriptions, migration 003), is a
 * receipt: what was paid for, amount, currency, date, method type and a
 * test flag. No payment provider is involved.
 */

export type Currency = "INR" | "USD";
export type Method = "card" | "upi" | "netbanking";

export interface Receipt {
  /** Receipt number shown to the patient. */
  id: string;
  at: string;
  description: string;
  amount: number;
  currency: Currency;
  method: Method;
  bookingId?: string;
  planId?: string;
}

export interface Subscription {
  planId: string;
  startedAt: string;
  renewsAt: string;
  cancelled: boolean;
}

interface Ledger { receipts: Receipt[]; subscription: Subscription | null }

interface PaymentRow { receipt_no: string; paid_at: string; description: string; amount: number | string; currency: Currency; method: Method; booking_id: string | null; plan_id: string | null }
interface SubRow { plan_id: string; started_at: string; renews_at: string; cancelled: boolean }

const toReceipt = (r: PaymentRow): Receipt => ({
  id: r.receipt_no, at: r.paid_at, description: r.description, amount: Number(r.amount), currency: r.currency,
  method: r.method, bookingId: r.booking_id ?? undefined, planId: r.plan_id ?? undefined,
});

const empty: Ledger = { receipts: [], subscription: null };
const ledgers = new Map<string, Ledger>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(f => f());

async function load(userId: string): Promise<Ledger> {
  const [p, s] = await Promise.all([
    db().from("payments").select("receipt_no, paid_at, description, amount, currency, method, booking_id, plan_id").eq("patient_id", userId).order("paid_at", { ascending: false }),
    db().from("subscriptions").select("plan_id, started_at, renews_at, cancelled").eq("patient_id", userId).maybeSingle(),
  ]);
  if (p.error) throw p.error;
  if (s.error) throw s.error;
  const sub = s.data as SubRow | null;
  const l: Ledger = {
    receipts: ((p.data ?? []) as PaymentRow[]).map(toReceipt),
    subscription: sub ? { planId: sub.plan_id, startedAt: sub.started_at, renewsAt: sub.renews_at, cancelled: sub.cancelled } : null,
  };
  ledgers.set(userId, l);
  return l;
}

/** The patient's receipts and plan, from their account. */
export function useLedger(userId: string | undefined) {
  const [state, setState] = useState<{ ledger: Ledger; loading: boolean; error: unknown }>(() => {
    const c = userId ? ledgers.get(userId) : undefined;
    return { ledger: c ?? empty, loading: !c, error: null };
  });
  useEffect(() => {
    if (!userId) return;
    let live = true;
    const f = () => load(userId).then(
      l => { if (live) setState({ ledger: l, loading: false, error: null }); },
      e => { if (live) setState(s => ({ ...s, loading: false, error: e })); },
    );
    f();
    listeners.add(f);
    return () => { live = false; listeners.delete(f); };
  }, [userId]);
  return state;
}

/** Saves a test receipt to the account (and starts the plan, for a plan). */
export async function addReceipt(r: Omit<Receipt, "id" | "at">): Promise<Receipt> {
  const plan = r.planId ? payments.plans.find(p => p.id === r.planId) : undefined;
  const { data, error } = await db().rpc("record_test_payment", {
    p_description: r.description, p_amount: r.amount, p_currency: r.currency, p_method: r.method,
    p_booking: r.bookingId ?? null, p_plan: r.planId ?? null, p_months: plan ? (plan.per === "3 months" ? 3 : 1) : null,
  });
  if (error) throw error;
  notify();
  return toReceipt(data as PaymentRow);
}

export async function setSubscriptionCancelled(cancelled: boolean) {
  const { error } = await db().rpc("set_my_plan_cancelled", { p_cancelled: cancelled });
  if (error) throw error;
  notify();
}

/** Removes the patient's test receipts and plan. */
export async function resetLedger() {
  const { error } = await db().rpc("clear_my_test_payments");
  if (error) throw error;
  notify();
}

export const currencyFor = (country: string | null | undefined): Currency =>
  country && country !== "India" ? "USD" : "INR";

export const money = (n: number, c: Currency) =>
  c === "INR" ? "₹" + n.toLocaleString("en-IN") : "US$" + n.toLocaleString("en-US");

/** One consultation's fee and its parts, in the patient's currency. */
export function consultationFee(c: Currency) {
  const f = c === "INR" ? fees.domestic : (fees.international ?? { consultation: 30, platform: 5 });
  return { consultation: f.consultation, platform: f.platform, total: f.consultation + f.platform };
}

export const planPrice = (planId: string, c: Currency) => {
  const p = payments.plans.find(x => x.id === planId);
  return p ? (c === "INR" ? p.inr : p.usd) : 0;
};

const digits = (s: string) => s.replace(/\D/g, "");

/** Result of a simulated charge. Only the published test details work. */
export function simulateCard(number: string): "success" | "declined" | "not-test" {
  const n = digits(number);
  if (n === digits(payments.testCards.success)) return "success";
  if (n === digits(payments.testCards.declined)) return "declined";
  return "not-test";
}

export function simulateUpi(id: string): "success" | "declined" | "not-test" {
  const v = id.trim().toLowerCase();
  if (v === payments.testUpi.success) return "success";
  if (v === payments.testUpi.declined) return "declined";
  return "not-test";
}

/** True once the typed digits can no longer become a test card number. */
export function looksLikeRealCard(number: string) {
  const n = digits(number);
  if (!n) return false;
  return ![payments.testCards.success, payments.testCards.declined].some(t => digits(t).startsWith(n));
}
