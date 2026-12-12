// Building blocks shared by the supplier, buyer and coordinator verification screens. They use the
// buyer area's look (pills, fields, cards) so every role sees the same thing.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Check, Eye, FileText, Loader2, MapPin, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Field, Pill } from "@/components/screens/Buyer/ui/parts";
import { Combobox, toOptions } from "@/components/ui/Combobox";
import { displayValue, fieldsOf, missingFields, type DocField } from "@/lib/verification/documentFields";
import { geoApi, type Problem } from "@/lib/verification/api";
import { DOC_STATUS_LABEL, DOC_STATUS_TONE, DOCUMENT_LABEL, eventLabel, formatDay, formatSize, formatWhen, PROVINCES, STATUS_LABEL, STATUS_TONE } from "@/lib/verification/labels";
import type { AddressSuggestion, DecisionRecord, Doc, EventRecord, PlaceDetail, Review, Status } from "@/lib/verification/types";
import "./verification.css";

export function StatusPill({ status }: { status: Status }) {
  return <Pill tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Pill>;
}

/** Submit → review → decision, with the stop when the coordinator sent it back. */
export function ReviewTrack({ status, steps, current }: { status: Status; steps?: string[]; current?: number }) {
  const labels = steps ?? ["Details", "Submitted", "In review", "Verified"];
  const at = current ?? (status === "NOT_SUBMITTED" ? 0 : status === "PENDING_VERIFICATION" ? 1 : status === "UNDER_REVIEW" ? labels.length - 2 : status === "VERIFIED" ? labels.length : 0);
  const stopped = status === "NEEDS_ADDITIONAL_INFORMATION" ? "Action needed" : status === "REJECTED" ? "Rejected" : undefined;
  return (
    <ol className="vf-track" aria-label="Progress">
      {labels.map((label, index) => {
        const state = stopped && index === 0 ? "is-stopped" : index < at ? "is-done" : index === at ? "is-current" : "";
        return (
          <li key={label} className={state}>
            <span aria-hidden="true">{index < at ? <Check size={12} /> : index + 1}</span>
            {stopped && index === 0 ? stopped : label}
          </li>
        );
      })}
    </ol>
  );
}

/** What the coordinator asked for, on top of the form it concerns. */
export function CoordinatorAsk({ review, decisions }: { review: Review; decisions: DecisionRecord[] }) {
  if (review.status !== "NEEDS_ADDITIONAL_INFORMATION" && review.status !== "REJECTED") return null;
  const last = decisions[0];
  const docs = last?.requestedDocumentTypes ?? [];
  const waitUntil = review.resubmitAvailableAt && new Date(review.resubmitAvailableAt).getTime() > Date.now() ? review.resubmitAvailableAt : null;
  return (
    <div className={review.status === "REJECTED" ? "vf-ask vf-ask--bad" : "vf-ask"} role="status">
      <AlertTriangle size={18} aria-hidden="true" />
      <div>
        <strong>{review.status === "REJECTED" ? "Rejected" : "The coordinator needs more"}</strong>
        {review.note && <p>{review.note}</p>}
        {docs.length > 0 && <p className="vf-ask-docs">Upload: {docs.map((type) => DOCUMENT_LABEL[type] ?? type).join(", ")}</p>}
        {waitUntil && <p className="vf-ask-docs">You can submit again from {formatWhen(waitUntil)}.</p>}
      </div>
    </div>
  );
}

/** The server's message for the whole form; field messages show next to their fields. */
export function ServerProblem({ problem }: { problem: Problem | null }) {
  if (!problem) return null;
  const count = Object.keys(problem.fields).length;
  return (
    <p className="bf-form-error" role="alert">
      <AlertTriangle size={16} aria-hidden="true" />
      <span>
        {problem.message}
        {count > 0 && ` · ${count} field${count > 1 ? "s" : ""} to fix`}
      </span>
    </p>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <p className="vf-loading" role="status">
      <Loader2 size={16} className="vf-spin" aria-hidden="true" /> {label}
    </p>
  );
}

export function LoadFailed({ problem, onRetry }: { problem: Problem; onRetry: () => void }) {
  return (
    <section className="ph-card vf-failed" role="alert">
      <AlertTriangle size={18} aria-hidden="true" />
      <p>{problem.message}</p>
      <button type="button" className="ph-btn" onClick={onRetry}>
        Try again
      </button>
    </section>
  );
}

// ── Documents ───────────────────────────────────────────────────────────────

/** A document uploaded as a file before documents were typed in. */
function FileRow({ doc, onOpen }: { doc: Doc; onOpen?: () => void }) {
  return (
    <div className="vf-doc">
      <FileText size={16} aria-hidden="true" />
      <span className="vf-doc-name">
        <strong>{doc.fileName}</strong>
        <small>
          {formatSize(doc.sizeBytes)} · {formatWhen(doc.uploadedAt)}
        </small>
      </span>
      {onOpen && (
        <button type="button" className="ph-btn ph-btn--icon" aria-label={`Open ${doc.fileName}`} onClick={onOpen}>
          <Eye size={15} />
        </button>
      )}
    </div>
  );
}

/** One field of a document, as an input of its kind. */
export function DocFieldInput({ field, value, error, disabled, onChange }: { field: DocField; value: string; error?: string; disabled?: boolean; onChange: (value: string) => void }) {
  return (
    <Field label={field.label} required={field.required} error={error} wide={field.kind === "long"}>
      {field.kind === "long" ? (
        <textarea rows={2} value={value} disabled={disabled} placeholder={field.placeholder} onChange={(event) => onChange(event.target.value)} />
      ) : field.kind === "choice" ? (
        <Combobox value={value} options={field.options ?? []} onChange={onChange} disabled={disabled} ariaLabel={field.label} />
      ) : (
        <input
          type={field.kind === "date" ? "date" : "text"}
          inputMode={field.kind === "id" ? "numeric" : undefined}
          maxLength={field.kind === "id" ? 12 : 200}
          placeholder={field.placeholder}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(field.kind === "id" ? event.target.value.replace(/\D/g, "") : event.target.value)}
        />
      )}
    </Field>
  );
}

function DeclaredValues({ doc }: { doc: Doc }) {
  const values = doc.details ?? {};
  const fields = fieldsOf(doc.documentType).filter((field) => values[field.key]);
  return (
    <dl className="vf-decl">
      {fields.map((field) => (
        <div key={field.key} className={field.kind === "long" ? "vf-decl-item is-wide" : "vf-decl-item"}>
          <dt>{field.label}</dt>
          <dd>{field.kind === "date" ? formatDay(values[field.key]) : displayValue(field, values[field.key])}</dd>
        </div>
      ))}
    </dl>
  );
}

function DocForm({ type, initial, errors, busy, onSave, onCancel }: { type: string; initial: Record<string, string>; errors: Record<string, string>; busy?: boolean; onSave: (values: Record<string, string>) => void; onCancel?: () => void }) {
  const fields = fieldsOf(type);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((field) => [field.key, initial[field.key] ?? ""])));
  const missing = missingFields(type, values);
  return (
    <form
      className="vf-doc-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (missing.length === 0) onSave(values);
      }}
    >
      <div className="bf-grid">
        {fields.map((field) => (
          <DocFieldInput key={field.key} field={field} value={values[field.key] ?? ""} error={errors[`fields.${field.key}`]} onChange={(value) => setValues({ ...values, [field.key]: value })} />
        ))}
      </div>
      <div className="vf-doc-form-actions">
        {onCancel && (
          <button type="button" className="ph-btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="ph-btn ph-btn--primary" disabled={busy || missing.length > 0}>
          <Check size={14} aria-hidden="true" /> Save details
        </button>
      </div>
    </form>
  );
}

/** One document: what was declared, its check, and the form to fill or correct it. */
function DocCard({
  type,
  doc,
  required,
  problem,
  editable,
  busy,
  errors,
  prefill,
  onDeclare,
  onRemove,
  onOpen,
  actions,
  onDone,
}: {
  type: string;
  doc?: Doc;
  required?: boolean;
  problem?: string;
  editable: boolean;
  busy?: boolean;
  errors: Record<string, string>;
  prefill?: Record<string, string>;
  onDeclare?: (type: string, values: Record<string, string>) => Promise<boolean>;
  onRemove?: (doc: Doc) => void;
  onOpen?: (doc: Doc) => void;
  actions?: ReactNode;
  onDone?: () => void;
}) {
  const usable = !!doc && (doc.status === "PENDING" || doc.status === "ACCEPTED");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const canEdit = editable && !!onDeclare && (!doc || doc.status !== "ACCEPTED");
  const showForm = canEdit && (editing || !usable);
  const title = doc?.details?.title && type === "OTHER" ? doc.details.title : DOCUMENT_LABEL[type] ?? type;
  const save = async (values: Record<string, string>) => {
    if (!onDeclare) return;
    setSaving(true);
    const ok = await onDeclare(type, values);
    setSaving(false);
    if (ok) {
      setEditing(false);
      onDone?.();
    }
  };
  return (
    <li className={usable ? "vf-need is-done" : "vf-need is-missing"}>
      <div className="vf-need-head">
        <span className="vf-need-mark" aria-hidden="true">
          {usable ? <Check size={13} /> : "!"}
        </span>
        <strong>{title}</strong>
        {doc ? <Pill tone={DOC_STATUS_TONE[doc.status]}>{DOC_STATUS_LABEL[doc.status]}</Pill> : required && <Pill tone="warn">Required</Pill>}
        <span className="vf-need-tools">
          {usable && canEdit && !editing && (
            <button type="button" className="ph-btn ph-btn--icon" aria-label={`Edit ${title}`} onClick={() => setEditing(true)}>
              <Pencil size={14} />
            </button>
          )}
          {doc && !required && editable && onRemove && doc.status !== "ACCEPTED" && (
            <button type="button" className="ph-btn ph-btn--icon" aria-label={`Remove ${title}`} onClick={() => onRemove(doc)}>
              <Trash2 size={14} />
            </button>
          )}
        </span>
      </div>
      {problem && !usable && <small className="bf-error">{problem}</small>}
      {doc?.reviewNote && <p className="vf-doc-note">{doc.reviewNote}</p>}
      {showForm ? (
        <DocForm type={type} initial={doc?.details ?? prefill ?? {}} errors={saving || busy ? {} : errors} busy={busy || saving} onSave={(values) => void save(values)} onCancel={usable || onDone ? () => (usable ? setEditing(false) : onDone?.()) : undefined} />
      ) : doc ? (
        doc.details ? <DeclaredValues doc={doc} /> : <FileRow doc={doc} onOpen={onOpen && (() => onOpen(doc))} />
      ) : (
        <small className="vf-hint">Not provided yet</small>
      )}
      {actions}
    </li>
  );
}

export function DocumentChecklist({
  required,
  types,
  documents,
  editable,
  busy,
  errors = {},
  prefill = {},
  onDeclare,
  onRemove,
  onOpen,
  rowActions,
}: {
  required: string[];
  types: string[];
  documents: Doc[];
  editable: boolean;
  busy?: boolean;
  errors?: Record<string, string>;
  /** Values already known from the profile, filled into an empty document form. */
  prefill?: Record<string, Record<string, string>>;
  onDeclare?: (type: string, values: Record<string, string>) => Promise<boolean>;
  onRemove?: (doc: Doc) => void;
  onOpen?: (doc: Doc) => void;
  rowActions?: (doc: Doc) => ReactNode;
}) {
  const optional = types.filter((type) => !required.includes(type));
  const [adding, setAdding] = useState<string | null>(null);
  const latest = (type: string) => documents.filter((doc) => doc.documentType === type).at(-1);
  const others = documents.filter((doc) => !required.includes(doc.documentType));
  const card = { editable, busy, errors, onDeclare, onRemove, onOpen };
  return (
    <div className="vf-docs">
      <ul className="vf-need-list">
        {required.map((type) => {
          const doc = latest(type);
          return <DocCard key={type} type={type} doc={doc} required problem={errors[`documents.${type}`]} prefill={prefill[type]} actions={doc && rowActions?.(doc)} {...card} />;
        })}
      </ul>
      {(others.length > 0 || (editable && onDeclare && optional.length > 0)) && (
        <div className="vf-extra">
          <h3>Other documents</h3>
          {others.length > 0 && (
            <ul className="vf-need-list">
              {others.map((doc) => (
                <DocCard key={doc.id} type={doc.documentType} doc={doc} actions={rowActions?.(doc)} {...card} />
              ))}
            </ul>
          )}
          {editable && onDeclare && (adding ? (
            <ul className="vf-need-list">
              <DocCard key={adding} type={adding} prefill={prefill[adding]} {...card} onDone={() => setAdding(null)} />
            </ul>
          ) : (
            <div className="vf-extra-add" role="group" aria-label="Add a document">
              {optional.map((type) => (
                <button key={type} type="button" className="vf-chip" disabled={busy} onClick={() => setAdding(type)}>
                  <Plus size={13} aria-hidden="true" /> {DOCUMENT_LABEL[type] ?? type}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── History ─────────────────────────────────────────────────────────────────

const ROLE = { SUPPLIER: "You", BUYER: "You", COORDINATOR: "Coordinator", SYSTEM: "Farmora" } as Record<string, string>;
const PARTY = { SUPPLIER: "Supplier", BUYER: "Buyer", COORDINATOR: "Coordinator", SYSTEM: "Farmora" } as Record<string, string>;
const RESULT: Record<string, string> = {
  VERIFIED: "Verified",
  NEEDS_ADDITIONAL_INFORMATION: "More information requested",
  REJECTED: "Rejected",
  PASSED: "passed",
};
const STAGE: Record<string, string> = { BUSINESS: "Business check", REPRESENTATIVE: "Representative check" };

/** Decisions and events in one list, newest first. */
export function Timeline({ decisions, history, viewer = "owner", limit = 6 }: { decisions: DecisionRecord[]; history: EventRecord[]; viewer?: "owner" | "coordinator"; limit?: number }) {
  const [all, setAll] = useState(false);
  const items = useMemo(() => {
    const fromDecisions = decisions.map((item) => ({
      at: item.decidedAt,
      who: item.coordinatorName ?? "Coordinator",
      what: STAGE[item.stage] ? `${STAGE[item.stage]} ${RESULT[item.result]?.toLowerCase() ?? item.result}` : RESULT[item.result] ?? item.result,
      note: item.note,
      tone: item.result === "VERIFIED" || item.result === "PASSED" ? "good" : item.result === "REJECTED" ? "bad" : "warn",
    }));
    const fromEvents = history
      .filter((item) => item.eventType !== "DECIDED")
      .map((item) => ({
        at: item.at,
        who: viewer === "owner" ? ROLE[item.actorRole] ?? item.actorRole : item.actorName ?? PARTY[item.actorRole] ?? item.actorRole,
        what: eventLabel(item.eventType),
        note: item.detail,
        tone: "",
      }));
    return [...fromDecisions, ...fromEvents].sort((a, b) => b.at.localeCompare(a.at));
  }, [decisions, history, viewer]);
  if (items.length === 0) return null;
  const shown = all ? items : items.slice(0, limit);
  return (
    <section className="vf-timeline" aria-label="History">
      <h3>History</h3>
      <ol>
        {shown.map((item, index) => (
          <li key={`${item.at}-${index}`} className={item.tone ? `is-${item.tone}` : undefined}>
            <time>{formatWhen(item.at)}</time>
            <span>
              <strong>{item.what}</strong> · {item.who}
              {item.note && <small>{item.note}</small>}
            </span>
          </li>
        ))}
      </ol>
      {items.length > limit && (
        <button type="button" className="ph-link-btn" onClick={() => setAll(!all)}>
          {all ? "Show less" : `Show all (${items.length})`}
        </button>
      )}
    </section>
  );
}

// ── Address search (SRD01-D09) ──────────────────────────────────────────────

/**
 * Type an address, pick one of the map service's suggestions; the place fills province, ward and
 * coordinates. When the service is off, the caller's own fields are the way in.
 */
export function AddressSearch({ onPick, disabled, placeholder = "Search an address" }: { onPick: (place: PlaceDetail, suggestion: AddressSuggestion) => void; disabled?: boolean; placeholder?: string }) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<AddressSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "loading" | "off" | "error">("idle");
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (query.trim().length < 3) {
      setItems([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setState("loading");
      geoApi
        .suggest(query.trim(), controller.signal)
        .then((answer) => {
          setItems(answer.suggestions);
          setState(answer.available ? "idle" : "off");
          setActive(0);
          setOpen(true);
        })
        .catch((error) => {
          if (!controller.signal.aborted && error) setState("error");
        });
    }, 300);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const pick = async (item: AddressSuggestion) => {
    setOpen(false);
    setQuery(item.description);
    setState("loading");
    try {
      onPick(await geoApi.place(item.placeRef), item);
      setState("idle");
    } catch {
      setState("error");
    }
  };

  return (
    <div className="vf-search" ref={box}>
      <div className="vf-search-input">
        <Search size={15} aria-hidden="true" />
        <input
          type="search"
          value={query}
          disabled={disabled || state === "off"}
          placeholder={state === "off" ? "Search unavailable, fill in below" : placeholder}
          role="combobox"
          aria-expanded={open && items.length > 0}
          aria-autocomplete="list"
          onFocus={() => items.length && setOpen(true)}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (!open || items.length === 0) return;
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((active + 1) % items.length);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((active - 1 + items.length) % items.length);
            } else if (event.key === "Enter") {
              event.preventDefault();
              void pick(items[active]);
            } else if (event.key === "Escape") setOpen(false);
          }}
        />
        {state === "loading" && <Loader2 size={15} className="vf-spin" aria-hidden="true" />}
      </div>
      {state === "error" && <small className="bf-error">Search failed. Fill in the address below.</small>}
      {open && items.length > 0 && (
        <ul className="vf-search-list" role="listbox">
          {items.map((item, index) => (
            <li key={item.placeRef} role="option" aria-selected={index === active}>
              <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => void pick(item)} onMouseEnter={() => setActive(index)}>
                <MapPin size={14} aria-hidden="true" />
                <span>
                  <strong>{item.mainText}</strong>
                  <small>{item.secondaryText}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Province input with the 34 provinces as suggestions. */
export function ProvinceInput({ value, onChange, disabled }: { value: string; onChange: (value: string) => void; disabled?: boolean; id?: string }) {
  return <Combobox value={value} options={PROVINCE_OPTIONS} onChange={onChange} disabled={disabled} placeholder="Choose a province" allowCustom ariaLabel="Province" />;
}
const PROVINCE_OPTIONS = toOptions(PROVINCES);

export function FormSection({ id, title, done, children, aside }: { id?: string; title: string; done?: boolean; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="ph-card vf-section" id={id}>
      <header className="vf-section-head">
        <h2>
          {done !== undefined && (
            <span className={done ? "vf-dot is-done" : "vf-dot"} aria-hidden="true">
              {done && <Check size={11} />}
            </span>
          )}
          {title}
        </h2>
        {aside}
      </header>
      {children}
    </section>
  );
}


/** Values typed into a document, kept apart for each type. */
type PaperValues = Record<string, Record<string, string>>;

const usableDoc = (doc?: Doc) => !!doc && (doc.status === "PENDING" || doc.status === "ACCEPTED");

/**
 * The documents of a form, filled in place next to the details they prove and saved with the form.
 * types: the documents shown; documents: what the server holds.
 */
export function usePapers(types: string[], documents: Doc[]) {
  const latest = useMemo(() => Object.fromEntries(types.map((type) => [type, documents.filter((doc) => doc.documentType === type).at(-1)])), [types, documents]);
  const saved = useMemo<PaperValues>(() => Object.fromEntries(types.map((type) => [type, Object.fromEntries(fieldsOf(type).map((field) => [field.key, latest[type]?.details?.[field.key] ?? ""]))])), [types, latest]);
  const [values, setValues] = useState<PaperValues>(saved);
  const savedKey = JSON.stringify(saved);
  useEffect(() => setValues(JSON.parse(savedKey) as PaperValues), [savedKey]);

  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const changed = types.filter((type) => JSON.stringify(values[type] ?? {}) !== JSON.stringify(saved[type] ?? {}));
  const missingOf = (type: string) => missingFields(type, values[type] ?? {});
  /** Documents still to fill: not on file and not completely typed in. */
  const incomplete = types.filter((type) => !(usableDoc(latest[type]) && !changed.includes(type)) && missingOf(type).length > 0);
  return {
    types,
    values,
    latest,
    dirty: changed.length > 0,
    changed,
    incomplete,
    missingOf,
    set: (type: string, key: string, value: string) => setValues((current) => ({ ...current, [type]: { ...current[type], [key]: value } })),
    /** Marks the empty required fields of the documents still to fill (after a submit with fields left). */
    showMissing: () => setShown(true),
    /** This document's field errors: the server's when its save failed, and the empty ones once shown. */
    errorsFor: (type: string, server: Record<string, string>) => ({
      ...(shown && incomplete.includes(type) ? Object.fromEntries(missingOf(type).map((key) => [`fields.${key}`, "Required"])) : {}),
      ...(failed === type ? server : {}),
    }),
    /** Sends every changed, complete document; returns the last answer, or null when one failed. */
    async save<R>(declare: (type: string, fields: Record<string, string>) => Promise<R | undefined>): Promise<R | null | undefined> {
      let last: R | undefined;
      for (const type of changed) {
        if (missingOf(type).length > 0) continue;
        setFailed(type);
        const next = await declare(type, values[type]);
        if (!next) return null;
        setFailed(null);
        last = next;
      }
      return last;
    },
  };
}

export type Papers = ReturnType<typeof usePapers>;

/**
 * The fields of one document, for a form grid. heading names the document when the section holds more than it.
 */
export function PaperFields({
  papers,
  type,
  editable,
  heading,
  serverErrors,
  title,
  labels = {},
  hide = [],
}: {
  papers: Papers;
  type: string;
  editable: boolean;
  heading?: boolean;
  serverErrors: Record<string, string>;
  /** Names the document in place of its type's label. */
  title?: string;
  /** Field labels that fit this case better. */
  labels?: Record<string, string>;
  /** Optional fields that do not apply here. */
  hide?: string[];
}) {
  const errors = papers.errorsFor(type, serverErrors);
  const doc = papers.latest[type];
  const changed = papers.changed.includes(type);
  const locked = !editable || doc?.status === "ACCEPTED";
  return (
    <>
      {(heading || doc?.reviewNote || (doc && !changed)) && (
        <div className="vf-paper-head bf-field--wide">
          {heading && <strong>{title ?? DOCUMENT_LABEL[type] ?? type}</strong>}
          {doc && !changed && <Pill tone={DOC_STATUS_TONE[doc.status]}>{DOC_STATUS_LABEL[doc.status]}</Pill>}
          {doc?.reviewNote && <p className="vf-doc-note">{doc.reviewNote}</p>}
        </div>
      )}
      {fieldsOf(type)
        .filter((field) => !hide.includes(field.key))
        .map((field) => (labels[field.key] ? { ...field, label: labels[field.key] } : field))
        .map((field) => (
        <DocFieldInput key={field.key} field={field} value={papers.values[type]?.[field.key] ?? ""} error={errors[`fields.${field.key}`]} disabled={locked} onChange={(value) => papers.set(type, field.key, value)} />
      ))}
    </>
  );
}

/** Documents a coordinator asked for in the latest request for more information. */
export function requestedDocuments(review: Review, decisions: DecisionRecord[]) {
  if (review.status !== "NEEDS_ADDITIONAL_INFORMATION") return [];
  const latest = [...decisions].sort((a, b) => a.decidedAt.localeCompare(b.decidedAt)).at(-1);
  return latest?.requestedDocumentTypes ?? [];
}

/** Status, then Save draft and Submit, for the page head. */
export function HeadActions({ status, editable, busy, dirty, onSave, onSubmit, canSend, saveLabel }: { status: Status; editable: boolean; busy: string | null; dirty: boolean; onSave: () => void; onSubmit?: () => void; canSend: boolean; saveLabel?: string }) {
  return (
    <div className="vf-head-actions">
      <StatusPill status={status} />
      {editable && (
        <>
          <button type="button" className="ph-btn" disabled={!!busy || !dirty} onClick={onSave}>
            {busy === "save" ? "Saving…" : (saveLabel ?? (canSend ? "Save draft" : "Save changes"))}
          </button>
          {canSend && onSubmit && (
            <button type="button" className="ph-btn ph-btn--primary" disabled={!!busy} onClick={onSubmit}>
              {busy === "submit" ? "Submitting…" : status === "NOT_SUBMITTED" ? "Submit for verification" : "Submit again"}
            </button>
          )}
        </>
      )}
    </div>
  );
}
