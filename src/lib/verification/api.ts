// Calls to the entity verification endpoints (SRD-01). Every call goes out signed in.
import { useCallback, useEffect, useState } from "react";
import { ApiError, apiRequest, getPublic, openProtectedFile } from "@/lib/api";
import { createStore } from "@/lib/store";
import type {
  AddressSuggestion,
  Area,
  AreaInput,
  BuyerProfile,
  BuyerProfileInput,
  BuyerStage,
  Decision,
  DocumentStatus,
  PlaceDetail,
  QueueItem,
  StageResult,
  SubjectDetail,
  SubjectPath,
  SubjectType,
  Summary,
  SupplierProfile,
  SupplierProfileInput,
  Variety,
} from "./types";

const upload = (file: File, documentType: string, description?: string) => {
  const form = new FormData();
  form.append("documentType", documentType);
  form.append("file", file);
  if (description) form.append("description", description);
  return form;
};

/** Empty strings go to the server as null, so "not filled in" stays one value. */
const clean = <T extends object>(input: T): T =>
  Object.fromEntries(Object.entries(input).map(([key, value]) => [key, typeof value === "string" && value.trim() === "" ? null : value])) as T;

/** An area with its crop rows cleaned the same way. */
const cleanArea = (input: AreaInput): AreaInput => ({ ...clean(input), crops: input.crops.map((crop) => clean(crop)) });

export const supplierApi = {
  profile: () => apiRequest<SupplierProfile>("api/supplier/profile"),
  save: (input: SupplierProfileInput) => apiRequest<SupplierProfile>("api/supplier/profile", "PUT", clean(input)),
  submit: () => apiRequest<SupplierProfile>("api/supplier/profile/submit", "POST"),
  upload: (file: File, type: string) => apiRequest<SupplierProfile>("api/supplier/profile/documents", "POST", upload(file, type)),
  declare: (type: string, fields: Record<string, string>) => apiRequest<SupplierProfile>("api/supplier/profile/documents", "POST", { documentType: type, fields }),
  remove: (docId: string) => apiRequest<SupplierProfile>(`api/supplier/profile/documents/${docId}`, "DELETE"),
  open: (docId: string) => openProtectedFile(`api/supplier/profile/documents/${docId}/file`),

  areas: () => apiRequest<Area[]>("api/supplier/areas"),
  area: (id: string) => apiRequest<Area>(`api/supplier/areas/${id}`),
  createArea: (input: AreaInput) => apiRequest<Area>("api/supplier/areas", "POST", cleanArea(input)),
  saveArea: (id: string, input: AreaInput) => apiRequest<Area>(`api/supplier/areas/${id}`, "PUT", cleanArea(input)),
  submitArea: (id: string) => apiRequest<Area>(`api/supplier/areas/${id}/submit`, "POST"),
  /** The identity and every area still to send, in one submission. */
  submitAll: () => apiRequest<{ profile: SupplierProfile; areas: Area[] }>("api/supplier/submit", "POST"),
  uploadArea: (id: string, file: File, type: string) => apiRequest<Area>(`api/supplier/areas/${id}/documents`, "POST", upload(file, type)),
  declareArea: (id: string, type: string, fields: Record<string, string>) => apiRequest<Area>(`api/supplier/areas/${id}/documents`, "POST", { documentType: type, fields }),
  removeArea: (id: string, docId: string) => apiRequest<Area>(`api/supplier/areas/${id}/documents/${docId}`, "DELETE"),
  openArea: (id: string, docId: string) => openProtectedFile(`api/supplier/areas/${id}/documents/${docId}/file`),
};

export const buyerApi = {
  profile: () => apiRequest<BuyerProfile>("api/buyer/profile"),
  save: (input: BuyerProfileInput) => apiRequest<BuyerProfile>("api/buyer/profile", "PUT", clean(input)),
  submit: () => apiRequest<BuyerProfile>("api/buyer/profile/submit", "POST"),
  upload: (file: File, type: string) => apiRequest<BuyerProfile>("api/buyer/profile/documents", "POST", upload(file, type)),
  declare: (type: string, fields: Record<string, string>) => apiRequest<BuyerProfile>("api/buyer/profile/documents", "POST", { documentType: type, fields }),
  remove: (docId: string) => apiRequest<BuyerProfile>(`api/buyer/profile/documents/${docId}`, "DELETE"),
  open: (docId: string) => openProtectedFile(`api/buyer/profile/documents/${docId}/file`),
};

export const PATH_OF: Record<SubjectType, SubjectPath> = { SUPPLIER_IDENTITY: "suppliers", PRODUCTION_AREA: "areas", BUYER: "buyers" };
const base = (kind: SubjectPath, id: string) => `api/coordinator/verification/${kind}/${encodeURIComponent(id)}`;

export const coordinatorApi = {
  queue: (filter: { type?: SubjectType; status?: string[]; mine?: boolean } = {}) => {
    const params = new URLSearchParams();
    if (filter.type) params.set("type", filter.type);
    filter.status?.forEach((status) => params.append("status", status));
    if (filter.mine) params.set("mine", "true");
    const query = params.toString();
    return apiRequest<QueueItem[]>(`api/coordinator/verification/queue${query ? `?${query}` : ""}`);
  },
  detail: (kind: SubjectPath, id: string) => apiRequest<SubjectDetail>(base(kind, id)),
  claim: (kind: SubjectPath, id: string) => apiRequest<SubjectDetail>(`${base(kind, id)}/claim`, "POST"),
  release: (kind: SubjectPath, id: string) => apiRequest<SubjectDetail>(`${base(kind, id)}/release`, "POST"),
  decide: (kind: SubjectPath, id: string, body: { decision: Decision; note?: string; requestedDocumentTypes?: string[]; pucConfirmed?: boolean; locationConfirmed?: boolean }) =>
    apiRequest<SubjectDetail>(`${base(kind, id)}/decision`, "POST", body),
  decideStage: (id: string, body: { stage: BuyerStage; result: StageResult; note?: string; requestedDocumentTypes?: string[]; authorizationExpiryDate?: string | null }) =>
    apiRequest<SubjectDetail>(`${base("buyers", id)}/stage-decision`, "POST", body),
  reviewDocument: (kind: SubjectPath, id: string, docId: string, status: DocumentStatus, note?: string) =>
    apiRequest<SubjectDetail>(`${base(kind, id)}/documents/${docId}`, "PATCH", { status, note: note || null }),
  openDocument: (kind: SubjectPath, id: string, docId: string) => openProtectedFile(`${base(kind, id)}/documents/${docId}/file`),
  requestInspection: (id: string, reason?: string) => apiRequest<SubjectDetail>(`${base("areas", id)}/inspection`, "POST", { reason: reason || null }),
  recordInspection: (id: string, result: string) => apiRequest<SubjectDetail>(`${base("areas", id)}/inspection`, "PUT", { result }),
  reverify: (kind: SubjectPath, id: string, reason: string) => apiRequest<SubjectDetail>(`${base(kind, id)}/reverification`, "POST", { reason }),
};

export const geoApi = {
  suggest: (q: string, signal?: AbortSignal) => apiRequest<{ available: boolean; suggestions: AddressSuggestion[] }>(`api/geo/address-suggestions?q=${encodeURIComponent(q)}`, "GET", undefined, signal),
  place: (ref: string) => apiRequest<PlaceDetail>(`api/geo/place?ref=${encodeURIComponent(ref)}`),
};

// ── Shared state ────────────────────────────────────────────────────────────

/** Where the signed-in party stands (/api/me/verification). Refreshed after every change it makes. */
const summaryStore = createStore<Summary | null>(null, () => null);
let summaryLoading: Promise<void> | null = null;

export function refreshSummary() {
  summaryLoading ??= apiRequest<Summary>("api/me/verification")
    .then((summary) => summaryStore.set(summary))
    .catch(() => undefined)
    .finally(() => {
      summaryLoading = null;
    });
  return summaryLoading;
}

export function useVerificationSummary() {
  const summary = summaryStore.use();
  useEffect(() => {
    if (!summary) void refreshSummary();
  }, [summary]);
  return summary;
}

/** The crop varieties of the shared catalog, loaded once. */
let varieties: Promise<Variety[]> | null = null;
export function useVarieties() {
  const [list, setList] = useState<Variety[]>([]);
  useEffect(() => {
    varieties ??= getPublic<{ varieties: Variety[] }>("api/public/catalog").then((catalog) => catalog.varieties ?? []).catch(() => {
      varieties = null;
      return [];
    });
    let live = true;
    void varieties.then((items) => live && setList(items));
    return () => {
      live = false;
    };
  }, []);
  return list;
}

// ── Loading and errors ──────────────────────────────────────────────────────

export type Problem = { message: string; fields: Record<string, string> };

export function toProblem(error: unknown): Problem {
  if (error instanceof ApiError) return { message: error.message, fields: error.fields };
  return { message: error instanceof Error ? error.message : "Something went wrong.", fields: {} };
}

/** Loads once, then `reload` or `replace` with what an action returned. */
export function useResource<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Problem | null>(null);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await run());
      setError(null);
    } catch (problem) {
      setError(toProblem(problem));
    } finally {
      setLoading(false);
    }
  }, [run]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, loading, reload, replace: setData };
}

/** Runs one action at a time; keeps the server's message and field errors. */
export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const run = useCallback(async <R,>(name: string, action: () => Promise<R>): Promise<R | undefined> => {
    setBusy(name);
    setProblem(null);
    try {
      return await action();
    } catch (error) {
      setProblem(toProblem(error));
      return undefined;
    } finally {
      setBusy(null);
    }
  }, []);
  return { busy, problem, setProblem, run };
}
