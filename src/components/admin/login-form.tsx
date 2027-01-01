"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, RequestError } from "@/lib/client-api";
import { FormError, TextField } from "../ui";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<RequestError | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await api("/api/auth/login", "POST", Object.fromEntries(new FormData(e.currentTarget)));
      router.push("/admin");
      router.refresh();
    } catch (err) { setError(err as RequestError); setBusy(false); }
  }
  const f = error?.fields ?? {};
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <TextField label="Email" name="email" type="email" autoComplete="username" required error={f.email} />
      <TextField label="Password" name="password" type="password" autoComplete="current-password" required error={f.password} />
      <FormError>{error && !Object.keys(f).length ? error.message : null}</FormError>
      <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
