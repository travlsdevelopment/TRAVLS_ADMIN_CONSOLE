"use client";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { type ApiError, local, toApiError } from "./api";
import { Button, ErrorNotice, Labeled, Notice } from "./ui";

export function CodeInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <Labeled label={label}>
      {(props) => (
        <input
          {...props}
          className="field h-12 text-center font-mono text-xl tracking-[0.5em] placeholder:tracking-[0.5em]"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          title="6 digits"
          required
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
        />
      )}
    </Labeled>
  );
}
export function PasswordInput({
  label,
  hint,
  value,
  onChange,
  ...props
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  minLength?: number;
}) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <Labeled label={label} hint={hint}>
      {(about) => (
        <div className="relative">
          <input {...about} {...props} type={shown ? "text" : "password"} className="field h-11 pr-11" required maxLength={200} value={value} onChange={(e) => onChange(e.target.value)} />
          <button type="button" aria-label={shown ? "Hide the password" : "Show the password"} onClick={() => setShown(!shown)} className="absolute inset-y-0 right-1 my-auto h-8 rounded px-2 text-muted hover:text-ink">
            <Icon aria-hidden className="size-4" />
          </button>
        </div>
      )}
    </Labeled>
  );
}
/** Only pages of this website. */
const safe = (next: string | undefined) => (next && /^\/(?![/\\])/.test(next) ? next : "/");

export function LoginForm({ next, ended, askCompany }: { next?: string; ended?: boolean; askCompany?: boolean }) {
  const [values, setValues] = useState({ company: "", email: "", password: "", code: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [wait, setWait] = useState(0);
  const set = (name: keyof typeof values) => (value: string) => setValues((now) => ({ ...now, [name]: value }));
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  async function signIn() {
    setBusy(true);
    setError(null);
    try {
      const { company, email, password, code } = values;
      await local.signIn({ ...(askCompany && { company: company.trim().toLowerCase() }), email, password, code });
      window.location.assign(safe(next));
    } catch (caught) {
      const failed = toApiError(caught);
      setError(failed);
      setWait(Number(failed.details.retryAfterSeconds) || 0);
      set("code")("");
      setBusy(false);
    }
  }
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void signIn();
      }}
    >
      {ended && !error && <Notice tone="info" title="Your session has ended. Sign in to go on." />}
      {askCompany && (
        <Labeled label="Company" hint="The short name of your company at TRAVLS.">
          {(props) => (
            <input {...props} className="field h-11" autoComplete="organization" autoCapitalize="none" spellCheck={false} required maxLength={63} value={values.company} onChange={(e) => set("company")(e.target.value)} />
          )}
        </Labeled>
      )}
      <Labeled label="E-mail address">
        {(props) => <input {...props} type="email" className="field h-11" autoComplete="username" required value={values.email} onChange={(e) => set("email")(e.target.value)} />}
      </Labeled>
      <PasswordInput label="Password" autoComplete="current-password" value={values.password} onChange={set("password")} />
      <CodeInput label="Code from your authenticator app" value={values.code} onChange={set("code")} />
      {error &&
        (error.code === "INVALID_CREDENTIALS" ? (
          <Notice tone="bad" title={askCompany ? "Company, e-mail address, password or code is not right." : error.message} />
        ) : (
          <ErrorNotice error={error} />
        ))}
      <Button type="submit" tone="primary" className="min-h-11" busy={busy} disabled={wait > 0}>
        {wait > 0 ? `Wait ${wait} s` : "Sign in"}
      </Button>
      <p className="text-[13px] text-muted">After five wrong attempts, wait 15 minutes. A code works only once.</p>
      <div className="grid gap-1.5 border-t border-line pt-5">
        <Link href="/invitation" className="font-medium text-link underline decoration-line-strong underline-offset-4 hover:decoration-current">
          I have an invitation
        </Link>
        <p className="text-[13px] text-muted">Lost your password or authenticator? Ask a colleague who manages staff to send a new invitation.</p>
      </div>
    </form>
  );
}
