"use client";

import { useActionState, useState } from "react";
import { Button, Input, Label, Notice, cn } from "@/components/ui";
import { loginAdmin, loginSynapse, type LoginState } from "./actions";

type Tab = "supervisor" | "admin";

export function LoginForm(props: { initialTab: Tab; synapse: boolean; error?: string }) {
  const [tab, setTab] = useState<Tab>(props.initialTab);
  const [admState, admAction, admPending] = useActionState<LoginState, FormData>(loginAdmin, {});

  const tabs: { id: Tab; label: string }[] = [
    { id: "supervisor", label: "Invigilator" },
    { id: "admin", label: "Admin" },
  ];

  return (
    <div>
      <div role="tablist" className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-canvas p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn("h-9 rounded-lg text-sm font-semibold", tab === t.id ? "bg-white text-primary shadow-sm" : "text-muted hover:text-ink")}
          >
            {t.label}
          </button>
        ))}
      </div>

      {props.error && (
        <div className="mb-4">
          <Notice tone="red">{props.error}</Notice>
        </div>
      )}

      {props.synapse && (
        <form action={loginSynapse} className="mb-5">
          <input type="hidden" name="as" value={tab} />
          <Button variant="primary" size="lg" className="w-full">
            Sign in with Synapse
          </Button>
          {tab === "admin" && (
            <p className="mt-4 flex items-center gap-3 text-xs text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use the admin password</p>
          )}
        </form>
      )}

      {tab === "supervisor" && !props.synapse && <Notice tone="red">Synapse sign-in isn&apos;t set up on the server yet. Please tell the exam officer.</Notice>}

      {tab === "admin" && (
        <form action={admAction} className="space-y-4">
          <div>
            <Label htmlFor="adm-password">Admin password</Label>
            <Input id="adm-password" name="password" type="password" autoComplete="current-password" required />
          </div>
          {admState.error && <Notice tone="red">{admState.error}</Notice>}
          <Button variant="primary" size="lg" className="w-full" disabled={admPending}>
            {admPending ? "Signing in…" : "Sign in as admin"}
          </Button>
        </form>
      )}
    </div>
  );
}
