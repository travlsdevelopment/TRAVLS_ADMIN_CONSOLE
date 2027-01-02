"use client";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { type ApiError, local, toApiError } from "./api";
import { CodeInput, PasswordInput } from "./login-form";
import { Button, buttonClass, CopyButton, ErrorNotice, Labeled, Notice } from "./ui";

export function InvitationForm() {
  const [token, setToken] = useState("");
  const [opened, setOpened] = useState<{ email: string; authenticator: { secret: string; uri: string } } | null>(null);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    await work().catch((e: unknown) => setError(toApiError(e)));
    setBusy(false);
  };
  if (done)
    return (
      <div className="grid gap-5">
        <Notice tone="ok" title="Your account is ready.">
          Wait until your app shows the next code. The one you just used does not work again.
        </Notice>
        <Link href="/login" className={buttonClass("primary")}>
          Go to sign-in
        </Link>
      </div>
    );
  if (!opened)
    return (
      <form
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          // Every opening makes a new authenticator secret, so this happens on the button only.
          void attempt(async () => setOpened(await local.openInvitation(token.trim())));
        }}
      >
        <Labeled label="Invitation" hint="The long text from the e-mail. It works for 72 hours.">
          {(props) => (
            <textarea {...props} className="field font-mono text-[13px]" rows={2} required autoComplete="off" spellCheck={false} value={token} onChange={(e) => setToken(e.target.value)} />
          )}
        </Labeled>
        {error && (
          error.fields.length ? <Notice tone="bad" title="This is no invitation. Copy the whole text from the e-mail." /> : <ErrorNotice error={error} />
        )}
        <Button type="submit" tone="primary" busy={busy}>
          Continue
        </Button>
        <Link href="/login" className="text-center text-muted underline underline-offset-4 hover:text-ink">
          Back to sign-in
        </Link>
      </form>
    );
  return (
    <form
      className="grid gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void attempt(async () => {
          await local.acceptInvitation({ token: token.trim(), password, code });
          setDone(true);
        });
      }}
    >
      <p>
        Account <span className="font-medium">{opened.email}</span>
      </p>
      <div>
        <p className="mb-2 font-medium">Scan this with your authenticator app</p>
        <div className="flex flex-wrap items-center gap-4">
          <div className="rounded-lg border border-line bg-white p-3">
            {/* Made in this browser. The secret is never sent to an outside service. */}
            <QRCodeSVG value={opened.authenticator.uri} size={148} title="Code for the authenticator app" />
          </div>
          <div className="min-w-0 flex-1 basis-40">
            <p className="text-[13px] text-muted">Or type this key:</p>
            <code className="my-1.5 block text-[13px] break-all">{opened.authenticator.secret.replace(/(.{4})/g, "$1 ").trim()}</code>
            <CopyButton value={opened.authenticator.secret} label="Copy key" text />
          </div>
        </div>
      </div>
      <PasswordInput label="Choose a password" hint="At least 12 characters." autoComplete="new-password" minLength={12} value={password} onChange={setPassword} />
      <CodeInput label="Code from the app" value={code} onChange={setCode} />
      {error && <ErrorNotice error={error} />}
      <Button type="submit" tone="primary" busy={busy}>
        Finish
      </Button>
    </form>
  );
}
