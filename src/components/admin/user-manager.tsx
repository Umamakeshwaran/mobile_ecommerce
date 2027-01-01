"use client";
import { KeyRound, Plus } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/client-api";
import { ROLES, titleCase, type Role } from "@/lib/constants";
import { FormError, Modal, Select, TextField } from "../ui";
import { DeleteButton, useAction } from "./actions";

type User = { id: number; name: string; email: string; role: Role; active: boolean; lastLogin: string };
const ABOUT: Record<Role, string> = { admin: "Everything, including brand, settings and team", manager: "Orders, inquiries, products and banners", staff: "Orders and inquiries only" };

export function UserManager({ users, me }: { users: User[]; me: number }) {
  const [adding, setAdding] = useState(false);
  const [reset, setReset] = useState<User | null>(null);
  const { run, busy, error, fields, clear } = useAction();
  const patch = (u: User, change: object, text: string) => run(() => api(`/api/admin/users/${u.id}`, "PATCH", change), text);
  return (
    <>
      <button type="button" className="btn btn-primary mb-4" onClick={() => { clear(); setAdding(true); }}><Plus aria-hidden />Add person</button>
      <div className="card scroller relative">
        <table className="table">
          <thead><tr><th>Name</th><th>Role</th><th>Last sign-in</th><th>Can sign in</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><strong>{u.name}</strong>{u.id === me && " (you)"}<br /><span className="text-sm text-ink-2">{u.email}</span></td>
                <td><select aria-label={`Role of ${u.name}`} className="input min-w-32" value={u.role} disabled={u.id === me || busy} onChange={(e) => patch(u, { role: e.target.value }, `${u.name} is now ${e.target.value}`)}>{ROLES.map((r) => <option key={r} value={r}>{titleCase(r)}</option>)}</select></td>
                <td className="whitespace-nowrap">{u.lastLogin}</td>
                <td><input type="checkbox" aria-label={`${u.name} can sign in`} checked={u.active} disabled={u.id === me || busy} onChange={(e) => patch(u, { active: e.target.checked }, e.target.checked ? `${u.name} can sign in` : `${u.name} can no longer sign in`)} /></td>
                <td><div className="flex justify-end"><button type="button" className="icon-btn" aria-label={`Set a new password for ${u.name}`} onClick={() => { clear(); setReset(u); }}><KeyRound /></button>{u.id !== me && <DeleteButton compact url={`/api/admin/users/${u.id}`} name={u.name} />}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="mt-5 grid gap-2 text-sm">{ROLES.map((r) => <div key={r} className="flex gap-2"><dt className="w-20 font-semibold">{titleCase(r)}</dt><dd className="text-ink-2">{ABOUT[r]}</dd></div>)}</dl>
      <Modal open={adding} onClose={() => setAdding(false)} title="Add person">
        <form noValidate className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); const data = Object.fromEntries(new FormData(e.currentTarget)); if (await run(() => api("/api/admin/users", "POST", data), `${data.name} added`)) setAdding(false); }}>
          <TextField label="Name" name="name" required error={fields.name} /><TextField label="Email" name="email" type="email" required autoComplete="off" error={fields.email} />
          <Select label="Role" name="role" defaultValue="staff">{ROLES.map((r) => <option key={r} value={r}>{titleCase(r)}: {ABOUT[r].toLowerCase()}</option>)}</Select>
          <TextField label="Password" name="password" type="password" required autoComplete="new-password" hint="At least 10 characters. Share it with them privately." error={fields.password} />
          <FormError>{error && !Object.keys(fields).length ? error.message : null}</FormError><button type="submit" className="btn btn-primary" disabled={busy}>Add person</button>
        </form>
      </Modal>
      <Modal open={Boolean(reset)} onClose={() => setReset(null)} title={`New password for ${reset?.name ?? ""}`}>
        <form noValidate className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (reset && (await patch(reset, { password: new FormData(e.currentTarget).get("password") }, "Password changed"))) setReset(null); }}>
          <TextField label="New password" name="password" type="password" required autoComplete="new-password" hint="At least 10 characters. They are signed out everywhere." error={fields.password} /><button type="submit" className="btn btn-primary" disabled={busy}>Change password</button>
        </form>
      </Modal>
    </>
  );
}
