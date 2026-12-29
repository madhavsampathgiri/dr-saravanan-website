import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { FileText, Trash2, Upload, Eye, CheckCircle } from "lucide-react";
import { db } from "../../../lib/supabase";
import { useAuth } from "../../../lib/auth";
import { questionnaire, consentText, OTHER, googleFormTarget, copyToGoogleForm, type Question } from "../../../lib/questionnaire";
import { portal } from "../../../content";
import { istDay } from "../../../lib/time";
import type { Questionnaire, Report } from "../../../lib/types";
import { notifyClinic } from "../public/BookDiscovery";
import { LockedUntilConfirmed } from "./PatientPages";
import { Card, Empty, ErrorNote, Page, PageTitle, Spinner, SuccessNote, btnOutline, btnPrimary, btnSmall, inputCls, must, useLoad } from "../portal/ui";

type Answers = Questionnaire["answers"];

// Google Form-style question cards: one card per question, underlined inputs.
const lineInput = "w-full bg-transparent border-0 border-b border-border px-0 py-2 text-sm focus:outline-none focus:border-primary focus:border-b-2 transition-colors";
const choice = "flex items-center gap-3 py-1.5 text-sm cursor-pointer";

function QuestionCard({ q, children }: { q: Question; children: ReactNode }) {
  return (
    <div className="bg-card border border-border rounded-xl p-5 sm:p-6 focus-within:border-l-4 focus-within:border-l-primary transition-[border]">
      <div className="text-[0.95rem] text-foreground mb-1">{q.label}{q.required && <span className="text-destructive"> *</span>}</div>
      {q.hint && <p className="text-xs text-muted-foreground mb-2">{q.hint}</p>}
      <div className="mt-2">{children}</div>
    </div>
  );
}

function OtherInput({ q, answers, enabled }: { q: Question; answers: Answers; enabled: boolean }) {
  const prev = answers[`${q.id}_other`];
  return (
    <input name={`${q.id}_other`} aria-label={`${q.label}: other`} defaultValue={typeof prev === "string" ? prev : ""} maxLength={300}
      required={enabled} className={`${lineInput} ml-1 flex-1 min-w-0`} placeholder="Please specify" />
  );
}

function Field({ q, answers, fallback }: { q: Question; answers: Answers; fallback?: string }) {
  const id = `q-${q.id}`;
  const value = answers[q.id];
  const str = typeof value === "string" && value ? value : (fallback ?? "");
  const [picked, setPicked] = useState<string[]>(Array.isArray(value) ? value : typeof value === "string" && value ? [value] : []);

  switch (q.type) {
    case "textarea":
      return <QuestionCard q={q}><textarea id={id} aria-label={q.label} name={q.id} defaultValue={str} rows={2} maxLength={4000} required={q.required} className={`${lineInput} resize-y`} placeholder="Your answer" /></QuestionCard>;
    case "text":
    case "number":
      return <QuestionCard q={q}><input id={id} aria-label={q.label} name={q.id} type={q.type} defaultValue={str} maxLength={500} step="any" min={q.type === "number" ? 0 : undefined} required={q.required} className={`${lineInput} sm:max-w-sm`} placeholder="Your answer" /></QuestionCard>;
    case "select":
      return <QuestionCard q={q}><select id={id} aria-label={q.label} name={q.id} defaultValue={str} required={q.required} className={`${inputCls} sm:max-w-xs`}><option value="">Choose</option>{q.options.map(o => <option key={o}>{o}</option>)}</select></QuestionCard>;
    case "radio":
    case "checkboxes": {
      const multi = q.type === "checkboxes";
      const options = q.other ? [...q.options, OTHER] : q.options;
      const toggle = (o: string, on: boolean) => setPicked(p => multi ? (on ? [...p, o] : p.filter(x => x !== o)) : [o]);
      return (
        <QuestionCard q={q}>
          <fieldset aria-label={q.label} className="space-y-0.5">
            {options.map(o => (
              <label key={o} className={choice}>
                <input type={multi ? "checkbox" : "radio"} name={q.id} value={o} defaultChecked={picked.includes(o)}
                  required={!multi && q.required} onChange={e => toggle(o, e.currentTarget.checked)} className="w-4 h-4 accent-primary shrink-0" />
                <span>{o === OTHER ? "Other:" : o}</span>
                {o === OTHER && <OtherInput q={q} answers={answers} enabled={picked.includes(OTHER)} />}
              </label>
            ))}
          </fieldset>
        </QuestionCard>
      );
    }
  }
}

export function HealthQuestionnairePage() {
  const { profile } = useAuth();
  const formRef = useRef<HTMLFormElement>(null);
  const { data, loading, error, setData } = useLoad(async () => {
    if (!profile) return null;
    return must(await db().from("questionnaires").select("*").eq("patient_id", profile.id).maybeSingle()) as Questionnaire | null;
  }, [profile?.id], `pt:questionnaire:${profile?.id}`);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [saved, setSaved] = useState<null | "draft" | "submitted">(null);

  if (!profile) return null;
  if (profile.status === "declined") return <LockedUntilConfirmed what="Health questionnaire" />;

  function collect(form: HTMLFormElement): Answers {
    const f = new FormData(form);
    const out: Answers = {};
    for (const s of questionnaire) for (const q of s.questions) {
      if (q.type === "checkboxes") out[q.id] = f.getAll(q.id).map(String);
      else out[q.id] = String(f.get(q.id) ?? "").trim();
      if ("other" in q && q.other) {
        const picked = f.getAll(q.id).map(String);
        out[`${q.id}_other`] = picked.includes(OTHER) ? String(f.get(`${q.id}_other`) ?? "").trim() : "";
      }
    }
    return out;
  }

  async function save(submit: boolean) {
    const form = formRef.current!;
    if (submit && !form.reportValidity()) return;
    const answers = collect(form);
    const now = new Date().toISOString();
    setBusy(true); setSaveError(null); setSaved(null);
    const row = {
      patient_id: profile!.id, answers, updated_at: now,
      ...(submit ? { submitted_at: now, consent_at: now } : {}),
    };
    const { data: res, error } = await db().from("questionnaires").upsert(row).select().single();
    setBusy(false);
    if (error) { setSaveError(error); return; }
    setData(res as Questionnaire);
    setSaved(submit ? "submitted" : "draft");
    const target = submit ? googleFormTarget(portal.testMode) : null;
    if (target) copyToGoogleForm(answers, profile!.email ?? "", target);
    if (submit && !data?.submitted_at) notifyClinic("Health questionnaire submitted", { name: profile!.full_name, email: profile!.email ?? "" });
  }

  function onSubmit(e: FormEvent) { e.preventDefault(); save(true); }
  const answers: Answers = data?.answers ?? {};
  const prefill = (q: Question) => ("prefill" in q && q.prefill ? String(profile[q.prefill] ?? "") : undefined);

  return (
    <Page>
      {loading && !data ? <Spinner /> : error ? <ErrorNote error={error} /> : (
        <form ref={formRef} onSubmit={onSubmit} className="space-y-3 max-w-2xl" key={data?.updated_at ?? "new"}>
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="h-2.5 bg-primary" />
            <div className="p-5 sm:p-6">
              <h1 className="text-foreground mb-2" style={{ fontFamily: "var(--font-display)", fontWeight: 500, fontSize: "1.8rem" }}>Health Questionnaire</h1>
              <p className="text-sm text-muted-foreground">To opt for online / tele-consultation with Dr R Saravanan. Dr. Saravanan reads this before your consultation, and you can come back and update it at any time.</p>
              <div className="border-t border-border mt-4 pt-3 text-xs text-muted-foreground flex flex-wrap justify-between gap-2">
                <span>{profile.email}</span>
                <span className="text-destructive">* Indicates required question</span>
              </div>
            </div>
          </div>
          {data?.submitted_at && <SuccessNote>Sent to Dr. Saravanan on {istDay(data.submitted_at)}. Changes you send now update it.</SuccessNote>}
          {questionnaire.map(s => (
            <section key={s.title} className="space-y-3">
              <div className="bg-primary text-primary-foreground rounded-xl px-5 py-3 mt-6">
                <h2 className="text-sm" style={{ fontWeight: 600 }}>{s.title}</h2>
                {s.description && <p className="text-xs opacity-80 mt-0.5">{s.description}</p>}
              </div>
              {s.questions.map(q => <Field key={q.id} q={q} answers={answers} fallback={prefill(q)} />)}
            </section>
          ))}
          <div className="bg-card border border-border rounded-xl p-5 sm:p-6 mt-6">
            <div className="text-[0.95rem] text-foreground mb-3">{consentText}<span className="text-destructive"> *</span></div>
            <label className={choice}>
              <input type="checkbox" required defaultChecked={Boolean(data?.consent_at)} className="w-4 h-4 accent-primary" />
              <span>Yes, I agree</span>
            </label>
          </div>
          <ErrorNote error={saveError} />
          {saved === "draft" && <SuccessNote>Draft saved. Remember to send it when you're ready.</SuccessNote>}
          {saved === "submitted" && <SuccessNote>Thank you. Your questionnaire has been sent to Dr. Saravanan.</SuccessNote>}
          <div className="flex flex-wrap items-center gap-2 pb-6">
            <button disabled={busy} className={btnPrimary}>{busy ? "Sending…" : data?.submitted_at ? "Send update" : "Submit"}</button>
            <button type="button" disabled={busy} onClick={() => save(false)} className={btnOutline}>Save draft</button>
          </div>
        </form>
      )}
    </Page>
  );
}

const MAX_MB = 10;
const ACCEPT = ["application/pdf", "image/jpeg", "image/png"];

export async function openReport(path: string) {
  const win = window.open("", "_blank");
  const { data, error } = await db().storage.from("reports").createSignedUrl(path, 120);
  if (error || !data) { win?.close(); alert("Couldn't open the file. Please try again."); return; }
  if (win) win.location.href = data.signedUrl; else window.location.href = data.signedUrl;
}

export function ReportsPage() {
  const { profile } = useAuth();
  const { data, loading, error, reload } = useLoad(async () => {
    if (!profile) return [] as Report[];
    return must(await db().from("reports").select("*").eq("patient_id", profile.id).order("uploaded_at", { ascending: false })) as Report[];
  }, [profile?.id], `pt:reports:${profile?.id}`);
  const [busy, setBusy] = useState(false);
  const [upError, setUpError] = useState<unknown>(null);
  const [uploaded, setUploaded] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  if (!profile) return null;
  if (profile.status === "declined") return <LockedUntilConfirmed what="Medical reports" />;

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setUpError(null); setUploaded(0);
    let ok = 0;
    for (const file of Array.from(files)) {
      if (!ACCEPT.includes(file.type)) { setUpError(`${file.name}: only PDF, JPG and PNG files can be uploaded.`); continue; }
      if (file.size > MAX_MB * 1024 * 1024) { setUpError(`${file.name} is larger than ${MAX_MB} MB.`); continue; }
      const safe = file.name.replace(/[^\w.\- ]+/g, "_").slice(-100);
      const path = `${profile!.id}/${crypto.randomUUID()}-${safe}`;
      const up = await db().storage.from("reports").upload(path, file, { contentType: file.type, upsert: false });
      if (up.error) { setUpError(up.error); continue; }
      const ins = await db().from("reports").insert({ patient_id: profile!.id, storage_path: path, file_name: file.name.slice(0, 200), size_bytes: file.size });
      if (ins.error) { await db().storage.from("reports").remove([path]); setUpError(ins.error); continue; }
      ok++;
    }
    setBusy(false); setUploaded(ok);
    if (inputRef.current) inputRef.current.value = "";
    if (ok) { notifyClinic("Medical reports uploaded", { name: profile!.full_name, email: profile!.email ?? "", files: String(ok) }); reload(); }
  }

  async function remove(r: Report) {
    if (!window.confirm(`Delete ${r.file_name}?`)) return;
    const del = await db().from("reports").delete().eq("id", r.id).select();
    if (del.error || !del.data?.length) { alert("This report has already been reviewed and can't be deleted."); return; }
    await db().storage.from("reports").remove([r.storage_path]);
    reload();
  }

  return (
    <Page>
      <PageTitle eyebrow="Your health" title="Medical reports" sub="Share recent test results, scans or prescriptions so they can be read before your consultation." />
      <Card className="mb-6">
        <label className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-xl p-8 text-center cursor-pointer hover:border-primary ${busy ? "opacity-60 pointer-events-none" : ""}`}>
          <Upload className="w-8 h-8 text-primary" aria-hidden />
          <span className="text-sm text-foreground">{busy ? "Uploading…" : "Choose files to upload"}</span>
          <span className="text-xs text-muted-foreground">PDF, JPG or PNG, up to {MAX_MB} MB each</span>
          <input ref={inputRef} type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={e => upload(e.target.files)} />
        </label>
        <div className="mt-3"><ErrorNote error={upError} />{uploaded > 0 && <SuccessNote>{uploaded} {uploaded === 1 ? "file" : "files"} uploaded.</SuccessNote>}</div>
      </Card>
      {loading && !data ? <Spinner /> : error ? <ErrorNote error={error} /> : !data?.length ? <Empty>No reports uploaded yet.</Empty> : (
        <div className="surface rounded-2xl divide-y divide-border">
          {data.map(r => (
            <div key={r.id} className="p-4 flex flex-wrap items-center gap-3 text-sm">
              <FileText className="w-4 h-4 text-primary" aria-hidden />
              <div className="flex-1 min-w-0"><div className="truncate">{r.file_name}</div><div className="text-xs text-muted-foreground">Uploaded {istDay(r.uploaded_at)}</div></div>
              {r.reviewed_at && <span className="text-xs bg-secondary text-primary px-2 py-0.5 rounded-full inline-flex items-center gap-1"><CheckCircle className="w-3 h-3" aria-hidden />Reviewed</span>}
              <button onClick={() => openReport(r.storage_path)} className={btnSmall}><Eye className="w-3 h-3" aria-hidden />View</button>
              {!r.reviewed_at && <button onClick={() => remove(r)} className={btnSmall} aria-label={`Delete ${r.file_name}`}><Trash2 className="w-3 h-3" aria-hidden /></button>}
            </div>
          ))}
        </div>
      )}
    </Page>
  );
}
