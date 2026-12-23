"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, FileText, ImagePlus, LockKeyhole, Sparkles, UploadCloud } from "lucide-react";
import Image from "next/image";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { FieldLabel } from "@/components/forms/FieldLabel";
import { YesSelect } from "@/components/ui/YesSelect";
import PhoneInput from "react-phone-number-input";
import { apiRequest } from "@/lib/api/client";
import { useAssistantAccess } from "@/components/providers/AssistantAccessContext";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { isSmartFileName, SMART_IMPORT_ACCEPT, SMART_IMPORT_FORMATS, SMART_IMPORT_MAX_FILE } from "@/lib/smart-import/files";
import { smartImportFields, type SmartModule, type SmartRow } from "@/lib/smart-import/plan";

type Review = { errors: string[]; inserts: number; assignments: number };
const fieldLabels: Record<string, string> = { name: "Name", phoneNumber: "WhatsApp number", group: "Group", email: "Email", committed: "Committed", planned: "Planned", currency: "Currency", capacity: "Capacity", shape: "Table shape", guests: "Guests (one per line or separated by semicolons)" };
const options: Record<string, string[]> = { group: ["Family", "Friends", "Workmates", "Acquaintance", "Mixed"], shape: ["round", "rectangle", "bride"], currency: ["ZAR", "USD"] };

export function SmartImport({ module, disabled = false, onImported }: { module: SmartModule; disabled?: boolean; onImported: () => void }) {
  const { text } = useLanguage();
  const assistant = useAssistantAccess();
  const accessReady = Boolean(assistant?.configured && assistant.access?.allowed);
  const blocked = disabled || !accessReady;
  const accessHintId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const lockedMessage = !assistant ? "Checking AI access…" : !assistant.configured ? "The AI assistant is not configured yet." : "Smart Import requires access to the AI assistant.";
  const { weddingId } = useParams<{ weddingId?: string }>();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [rows, setRows] = useState<SmartRow[]>([]);
  const [review, setReview] = useState<Review | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const path = `/api/v1/weddings/${encodeURIComponent(weddingId ?? "")}/smart-import/${module}`;

  useEffect(() => {
    if (!file) { setImageUrl(""); return; }
    const url = URL.createObjectURL(file); setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function reset() { setFile(null); setRows([]); setReview(null); setError(""); }
  function close() { if (busy) return; setOpen(false); reset(); }
  function choose(next: File | null) {
    reset();
    if (!next) return;
    if (!isSmartFileName(next.name) || !next.size || next.size > SMART_IMPORT_MAX_FILE) { setError(text("Choose a supported file under 3 MB.")); return; }
    setFile(next);
  }
  async function extract() {
    if (!file || busy || blocked || !weddingId) return;
    setBusy("extract"); setError(""); setRows([]); setReview(null);
    try {
      const body = new FormData(); body.append("file", file);
      const result = await apiRequest<Review & { rows: SmartRow[] }>(path, { method: "POST", body });
      setRows(result.rows); setReview(result);
    } catch (cause) { setError(text(cause instanceof Error ? cause.message : "Smart Import could not read this file. Try a clearer document or a smaller list.")); }
    finally { setBusy(""); }
  }
  async function validate() {
    if (!rows.length || busy || blocked || !weddingId) return;
    setBusy("review"); setError(""); setReview(null);
    try { setReview(await apiRequest<Review>(path, { method: "POST", body: JSON.stringify({ action: "review", rows }) })); }
    catch (cause) { setError(text(cause instanceof Error ? cause.message : "Could not validate the import.")); }
    finally { setBusy(""); }
  }
  async function confirm() {
    if (!review || review.errors.length || !rows.length || busy || blocked || !weddingId || !(review.inserts || review.assignments)) return;
    setBusy("confirm"); setError("");
    try {
      await apiRequest<Review>(path, { method: "POST", body: JSON.stringify({ action: "confirm", rows }) });
      toast.success(text("Smart Import completed."));
      setOpen(false); reset(); onImported();
    } catch (cause) { setReview(null); setError(text(cause instanceof Error ? cause.message : "The import could not be saved safely. Review and retry.")); }
    finally { setBusy(""); }
  }
  function edit(index: number, field: string, value: string) { setRows((current) => current.map((row, i) => i === index ? { ...row, [field]: value } : row)); setReview(null); }
  return <>
    <span className="inline-flex">
      <button type="button" className="button button-secondary smart-import-trigger" disabled={blocked || !weddingId} aria-describedby={!accessReady ? accessHintId : undefined} onClick={() => { reset(); setOpen(true); }}>{accessReady ? <Sparkles size={15} aria-hidden="true" /> : <LockKeyhole size={15} aria-hidden="true" />}{text("Smart Import")}</button>
      {!accessReady && <span className="sr-only" id={accessHintId}>{text(lockedMessage)}</span>}
    </span>
    <Modal open={open} onClose={close} title="Smart Import" description="Upload a file, review the extracted rows, then confirm what to add." managesBodyScroll>
      <div className="entity-dialog-form" aria-busy={Boolean(busy)}>
      <div className="entity-dialog-body grid gap-4">
        <p className="text-sm text-yes-muted">{text("Your selected file is sent to AI for extraction. Nothing is saved until you confirm the reviewed rows.")}</p>
        <input ref={fileInput} className="sr-only" tabIndex={-1} type="file" accept={SMART_IMPORT_ACCEPT} aria-label={text("Upload file")} disabled={Boolean(busy) || blocked} onChange={(event) => { choose(event.target.files?.[0] ?? null); event.currentTarget.value = ""; }} />
        <input ref={cameraInput} className="sr-only" tabIndex={-1} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" aria-label={text("Take photo")} disabled={Boolean(busy) || blocked} onChange={(event) => { choose(event.target.files?.[0] ?? null); event.currentTarget.value = ""; }} />
        <div className="rounded-2xl border border-dashed border-yes-line bg-yes-soft/40 p-4 sm:p-5" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (!busy && !blocked) choose(event.dataTransfer.files[0] ?? null); }}>
          {file && imageUrl ? <div className="flex flex-wrap items-center gap-4"><div className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-yes-line bg-yes-surface">{file.type.startsWith("image/") ? <Image src={imageUrl} alt={text("Selected photo")} fill unoptimized className="object-contain" /> : <span className="grid size-full place-items-center text-yes-burgundy"><FileText size={28} aria-hidden="true" /></span>}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.name}</p><p className="text-xs text-yes-muted">{Math.ceil(file.size / 1024)} KB</p><div className="mt-2 flex flex-wrap gap-3"><button className="text-sm underline underline-offset-2" type="button" disabled={Boolean(busy) || blocked} onClick={() => fileInput.current?.click()}>{text("Change file")}</button><a className="text-sm underline underline-offset-2" href={imageUrl} target="_blank" rel="noreferrer">{text("View selected file")}</a></div></div></div> : <button type="button" disabled={Boolean(busy) || blocked} className="grid w-full justify-items-center gap-2 rounded-xl py-5 text-center" onClick={() => fileInput.current?.click()}><span className="grid size-12 place-items-center rounded-full bg-yes-surface text-yes-burgundy shadow-yes-soft"><ImagePlus size={23} aria-hidden="true" /></span><strong>{text("Upload a file")}</strong><span className="text-xs text-yes-muted">{text("Take a photo or choose a document or spreadsheet")}</span><span className="text-xs text-yes-muted">{SMART_IMPORT_FORMATS} · 3 MB</span></button>}
        </div>
        <button type="button" className="button button-secondary w-full sm:hidden" disabled={Boolean(busy) || blocked} onClick={() => cameraInput.current?.click()}><Camera size={16} aria-hidden="true" />{text("Take photo")}</button>
        <button type="button" className="button button-primary w-full" disabled={!file || Boolean(busy) || blocked} onClick={() => void extract()}><UploadCloud size={16} aria-hidden="true" />{text(busy === "extract" ? "Extracting rows…" : "Extract rows")}</button>
        {module === "guests" && <p className="text-sm text-yes-muted">{text("Guests are saved as pending. Smart Import does not send invitations.")}</p>}
        {module === "seating" && <p className="text-sm text-yes-muted">{text("Use existing guest names. Add |chair number after a name to specify a chair, or leave the number off to use an available chair. Existing seats are never overwritten.")}</p>}
        {module === "budget" && <p className="text-sm text-yes-muted">{text("Confirm both amounts and currency. Enter zero only when an amount is genuinely zero.")}</p>}
        {rows.map((row, index) => <fieldset className="grid gap-3 rounded-xl border border-yes-line p-3" key={index} disabled={Boolean(busy)}>
          <legend className="px-1 font-semibold">{text("Row")} {index + 1}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {smartImportFields[module].map((field) => {
              const label = text(field === "name" ? module === "guests" ? "Guest name" : module === "seating" ? "Table name" : "Budget item" : fieldLabels[field]);
              const required = field === "name" || module === "budget" || (module === "guests" && field !== "email");
              const value = row[field] ?? "";
              const disabled = Boolean(busy) || blocked;
              const fieldOptions = options[field]?.filter((item) => module !== "guests" || item !== "Mixed") ?? [];
              // Retain unrecognized extraction values so the reviewer can correct them explicitly.
              if (options[field] && value && !fieldOptions.includes(value)) fieldOptions.unshift(value);
              return (
                <label className={"grid min-w-0 gap-1.5 text-sm font-bold" + (field === "guests" ? " sm:col-span-2" : "")} key={field}>
                  <FieldLabel required={required}>{label}</FieldLabel>
                  {field === "guests" ? (
                    <textarea className="min-h-28 w-full p-3 text-sm font-normal" value={value} rows={3} disabled={disabled} onChange={(event) => edit(index, field, event.target.value)} />
                  ) : options[field] ? (
                    <YesSelect ariaLabel={label} value={value} disabled={disabled} required={required}
                      placeholder={text("Select an option")} options={fieldOptions.map((item) => ({ value: item, label: text(item) }))}
                      onChange={(next) => edit(index, field, next)} />
                  ) : field === "phoneNumber" && (!value || /^\+\d+$/.test(value)) ? (
                    <PhoneInput className="phone-input min-w-0 font-normal" aria-label={label} defaultCountry="ZA" international countryCallingCodeEditable={false}
                      disabled={disabled} required={required} value={value || undefined} onChange={(next) => edit(index, field, next ?? "")} />
                  ) : (
                    <input className="h-11 w-full min-w-0 px-3 text-sm font-normal"
                      value={value} disabled={disabled} required={required}
                      type={field === "email" ? "email" : field === "phoneNumber" ? "tel" : "text"}
                      inputMode={field === "committed" || field === "planned" ? "decimal" : field === "capacity" ? "numeric" : undefined}
                      onChange={(event) => edit(index, field, event.target.value)} maxLength={150} />
                  )}
                </label>
              );
            })}
          </div>
          <button type="button" className="button button-secondary w-fit" onClick={() => { setRows((current) => current.filter((_, i) => i !== index)); setReview(null); }}>{text("Remove row")}</button>
        </fieldset>)}
        {review && <div className="grid gap-2 text-sm" role="status">{review.errors.length ? <ul className="list-disc pl-5 text-red-700 dark:text-red-300">{review.errors.map((issue, index) => <li key={index}>{text(issue)}</li>)}</ul> : <p>{text("Ready to import")}: {review.inserts} {text("new records")}{module === "seating" ? ` · ${review.assignments} ${text("guest assignments")}` : ""}</p>}</div>}
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
        </div>
        <div className="entity-dialog-footer mt-2 flex flex-wrap justify-end gap-2">
          <button className="button button-secondary" type="button" disabled={Boolean(busy)} onClick={close}>{text("Cancel")}</button>
          <button className="button button-secondary" type="button" disabled={!rows.length || Boolean(busy) || blocked} onClick={() => void validate()}>{text(busy === "review" ? "Checking rows…" : "Validate rows")}</button>
          <button className="button button-primary" type="button" disabled={!rows.length || !review || Boolean(review.errors.length) || !(review.inserts || review.assignments) || Boolean(busy) || blocked} onClick={() => void confirm()}>{text(busy === "confirm" ? "Importing…" : "Confirm import")}</button>
        </div>
      </div>
    </Modal>
  </>;
}
