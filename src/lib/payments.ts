import { useEffect, useState } from "react";
import { fees, payments } from "../content";

/**
 * TEST PAYMENTS ONLY.
 *
 * Nothing typed into the checkout (card number, expiry, CVC, UPI ID, name)
 * is stored or sent anywhere: it lives in the checkout form's memory and is
 * dropped when the checkout closes. What is kept, in this browser only, is a
 * plain test receipt (what was paid for, amount, date) and the chosen test
 * plan, so the page can show history. No database, no payment provider.
 */

export type Currency = "INR" | "USD";
export type Method = "card" | "upi" | "netbanking";

export interface Receipt {
  id: string;
  at: string;
  description: string;
  amount: number;
  currency: Currency;
  method: Method;
  /** Booking this paid for, if it was a single consultation. */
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

const key = (userId: string) => `test-payments:${userId}`;
const listeners = new Set<() => void>();

function read(userId: string): Ledger {
  try {
    const v = JSON.parse(localStorage.getItem(key(userId)) || "null");
    if (v && Array.isArray(v.receipts)) return v as Ledger;
  } catch { /* ignore */ }
  return { receipts: [], subscription: null };
}

function write(userId: string, l: Ledger) {
  localStorage.setItem(key(userId), JSON.stringify(l));
  listeners.forEach(f => f());
}

export function useLedger(userId: string | undefined) {
  const [ledger, setLedger] = useState<Ledger>(() => (userId ? read(userId) : { receipts: [], subscription: null }));
  useEffect(() => {
    if (!userId) return;
    const f = () => setLedger(read(userId));
    f();
    listeners.add(f);
    return () => { listeners.delete(f); };
  }, [userId]);
  return ledger;
}

export function addReceipt(userId: string, r: Omit<Receipt, "id" | "at">): Receipt {
  const l = read(userId);
  const receipt: Receipt = { ...r, id: "TEST-" + Math.random().toString(36).slice(2, 8).toUpperCase(), at: new Date().toISOString() };
  l.receipts = [receipt, ...l.receipts];
  if (r.planId) {
    const plan = payments.plans.find(p => p.id === r.planId);
    const renews = new Date();
    renews.setMonth(renews.getMonth() + (plan?.per === "3 months" ? 3 : 1));
    l.subscription = { planId: r.planId, startedAt: receipt.at, renewsAt: renews.toISOString(), cancelled: false };
  }
  write(userId, l);
  return receipt;
}

export function setSubscriptionCancelled(userId: string, cancelled: boolean) {
  const l = read(userId);
  if (l.subscription) { l.subscription.cancelled = cancelled; write(userId, l); }
}

/** Clears this browser's test receipts and plan for the user. */
export function resetLedger(userId: string) {
  localStorage.removeItem(key(userId));
  listeners.forEach(f => f());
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
