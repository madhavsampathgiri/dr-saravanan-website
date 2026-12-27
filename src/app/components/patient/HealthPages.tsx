import { useRef, useState, type FormEvent } from "react";
import { FileText, Trash2, Upload, Eye, CheckCircle } from "lucide-react";
import { db } from "../../../lib/supabase";
import { useAuth } from "../../../lib/auth";
import { questionnaire, consentText, type Question } from "../../../lib/questionnaire";
import { istDay } from "../../../lib/time";
import type { Questionnaire, Report } from "../../../lib/types";
import { notifyClinic } from "../public/BookDiscovery";
import { LockedUntilConfirmed } from "./PatientPages";
import { Card, Empty, ErrorNote, Page, PageTitle, Spinner, SuccessNote, btnOutline, btnPrimary, btnSmall, inputCls, must, useLoad } from "../portal/ui";

type Answers = Questionnaire["answers"];

function Field({ q, value }: { q: Question; value: Answers[string] | undefined }) {
  const id = `q-${q.id}`;
  const str = typeof value === "string" ? value : "";
  const label = <label htmlFor={id} className="block text-sm mb-1.5">{q.label}{"required" in q && q.required && <span className="text-destructive"> *</span>}</label>;
  switch (q.type) {
    case "textarea":
      return <div>{label}<textarea id={id} name={q.id} defaultValue={str} rows={3} maxLength={4000} className={`${inputCls} resize-y`} />{q.hint && <p className="text-xs text-muted-foreground mt-1">{q.hint}</p>}</div>;
    case "text":
    case "number":
      return <div>{label}<input id={id} name={q.id} type={q.type} defaultValue={str} maxLength={500} step="any" min={q.type === "number" ? 0 : undefined} className={inputCls} />{q.hint && <p className="text-xs text-muted-foreground mt-1">{q.hint}</p>}</div>;
    case "select":
      return <div>{label}<select id={id} name={q.id} defaultValue={str} className={inputCls}><option value="">Choose…</option>{q.options.map(o => <option key={o}>{o}</option>)}</select></div>;
    case "radio":
      return (
        <fieldset><legend className="block text-sm mb-1.5">{q.label}</legend>
          <div className="flex flex-wrap gap-2">
            {q.options.map(o => (
              <label key={o} className="flex items-center gap-2 border border-border rounded-lg px-3 py-1.5 text-sm cursor-pointer hover:bg-muted">
                <input type="radio" name={q.id} value={o} defaultChecked={str === o} className="accent-primary" />{o}
              </label>
            ))}
          </div>
        </fieldset>
      );
    case "checkboxes": {
      const arr = Array.isArray(value) ? value : [];
      return (
        <fieldset><legend className="block text-sm mb-1.5">{q.label}</legend>
          <div className="grid sm:grid-cols-2 gap-2">
            {q.options.map(o => (
              <label key={o} className="flex items-center gap-2 border border-border rounded-lg px-3 py-1.5 text-sm cursor-pointer hover:bg-muted">
                <input type="checkbox" name={q.id} value={o} defaultChecked={arr.includes(o)} className="accent-primary" />{o}
              </label>
            ))}
          </div>
        </fieldset>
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
    if (submit && !data?.submitted_at) notifyClinic("Health questionnaire submitted", { name: profile!.full_name, email: profile!.email ?? "" });
  }

  function onSubmit(e: FormEvent) { e.preventDefault(); save(true); }

  return (
    <Page>
      <PageTitle eyebrow="Your health" title="Health questionnaire" sub="Dr. Saravanan reads this before your consultation. You can come back and update it at any time." />
      {loading && !data ? <Spinner /> : error ? <ErrorNote error={error} /> : (
        <form ref={formRef} onSubmit={onSubmit} className="space-y-4" key={data?.updated_at ?? "new"}>
          {data?.submitted_at && <SuccessNote>Sent to Dr. Saravanan on {istDay(data.submitted_at)}. Changes you save now update it.</SuccessNote>}
          {questionnaire.map(s => (
            <Card key={s.title}>
              <h2 className="text-sm mb-4" style={{ fontWeight: 600 }}>{s.title}</h2>
              <div className="space-y-4">{s.questions.map(q => <Field key={q.id} q={q} value={data?.answers?.[q.id]} />)}</div>
            </Card>
          ))}
          <Card>
            <label className="flex gap-2 text-sm">
              <input type="checkbox" required defaultChecked={Boolean(data?.consent_at)} className="mt-1 accent-primary" />
              <span>{consentText}</span>
            </label>
          </Card>
          <ErrorNote error={saveError} />
          {saved === "draft" && <SuccessNote>Draft saved. Remember to send it when you're ready.</SuccessNote>}
          {saved === "submitted" && <SuccessNote>Thank you. Your questionnaire has been sent to Dr. Saravanan.</SuccessNote>}
          <div className="flex flex-wrap gap-2 pb-6">
            <button type="button" disabled={busy} onClick={() => save(false)} className={btnOutline}>Save draft</button>
            <button disabled={busy} className={btnPrimary}>{busy ? "Saving…" : data?.submitted_at ? "Save and update" : "Send to Dr. Saravanan"}</button>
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
