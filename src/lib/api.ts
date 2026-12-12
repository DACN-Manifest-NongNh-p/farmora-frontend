import { getAccessToken } from "@/lib/keycloak";

export const apiBaseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:8082";

export async function apiFetch(path: string, init: RequestInit = {}) {
  const token = await getAccessToken();
  if (!token) throw new Error("Sign in before calling the API.");

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);

  return fetch(new URL(path, `${apiBaseUrl}/`), { ...init, headers });
}

/** A failed API call, with the server's explanation when it sent one (problem details "detail"). */
export class ApiError extends Error {
  readonly status: number;
  /** Field → message, from a 422 answer ("errors" of the problem details). */
  readonly fields: Record<string, string>;

  constructor(message: string, status: number, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

async function readJson<T>(response: Response): Promise<T> {
  if (response.ok) return (response.status === 204 ? undefined : await response.json()) as T;
  let detail = "";
  let fields: Record<string, string> = {};
  try {
    const body = await response.json();
    detail = body.detail ?? body.message ?? "";
    if (body.errors && typeof body.errors === "object") fields = body.errors;
  } catch {
    // No JSON body; the status says enough.
  }
  const fallback =
    response.status === 401 ? "Sign in again to continue." : response.status === 403 ? "Your account is not allowed to do this." : `The server answered ${response.status}.`;
  throw new ApiError(detail || fallback, response.status, fields);
}

/** GET a public endpoint (no sign-in). */
export async function getPublic<T>(path: string, signal?: AbortSignal): Promise<T> {
  return readJson<T>(await fetch(new URL(path, `${apiBaseUrl}/`), { signal }));
}

/**
 * Records the signed-in user in the app database (app_user), copied from their Keycloak token.
 * Called once per page load after sign-in; a failure only means the user list is a visit behind.
 */
export async function recordSignIn() {
  try {
    await apiJson("api/me");
  } catch (error) {
    console.warn("Could not record the sign-in.", error);
  }
}

/** Signed-in JSON call: sends `body` as JSON, returns the parsed response. */
export async function apiJson<T>(
  path: string,
  method: "GET" | "POST" | "PUT" | "DELETE" = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await apiFetch(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  return readJson<T>(response);
}

/** Signed-in call with any method: a FormData body goes as multipart, anything else as JSON. */
export async function apiRequest<T>(path: string, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
  const form = body instanceof FormData;
  const response = await apiFetch(path, {
    method,
    headers: body === undefined || form ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    signal,
  });
  return readJson<T>(response);
}

/** Signed-in download, opened in a new tab (documents are served with the user's token, not a public link). */
export async function openProtectedFile(path: string) {
  const tab = window.open("", "_blank");
  try {
    const response = await apiFetch(path);
    if (!response.ok) await readJson(response);
    const url = URL.createObjectURL(await response.blob());
    if (tab) tab.location.href = url;
    else window.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    tab?.close();
    throw error;
  }
}
