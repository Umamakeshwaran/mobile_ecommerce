"use client";
import { useEffect, useState } from "react";

export class RequestError extends Error {
  constructor(message: string, public fields: Record<string, string> = {}) { super(message); }
}

export async function api<T = unknown>(url: string, method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method, signal,
      ...(body instanceof FormData ? { body } : body !== undefined ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } } : {}),
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new RequestError("Could not reach the store. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new RequestError(data?.error ?? (res.status === 413 ? "That file is too large for this server." : "Something went wrong. Try again."), data?.fields);
  return data as T;
}

/** GET with cancellation. Keeps showing the previous result while the next one loads. */
export function useRemote<T>(url: string | null) {
  const [state, setState] = useState<{ url: string | null; data?: T; error?: string }>({ url: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!url) return;
    const ctl = new AbortController();
    api<T>(url, "GET", undefined, ctl.signal)
      .then((data) => setState({ url, data }))
      .catch((e: Error) => { if (!ctl.signal.aborted) setState((s) => ({ url, data: s.data, error: e.message })); });
    return () => ctl.abort();
  }, [url, attempt]);
  return { data: url ? state.data : undefined, error: state.url === url ? state.error : undefined, loading: Boolean(url) && state.url !== url, retry: () => { setState((s) => ({ url: null, data: s.data })); setAttempt((n) => n + 1); } };
}
