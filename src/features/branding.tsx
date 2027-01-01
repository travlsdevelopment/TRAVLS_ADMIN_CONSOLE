"use client";
import { ImageUp } from "lucide-react";
import { useRef, useState } from "react";
import { useActions } from "@/core/action";
import { put } from "@/core/api";
import type { Result } from "@/core/data";
import { Button, Card, cx, Labeled, NOT_ALLOWED, Notice, useUnsaved } from "@/core/ui";
import type { Plan } from "./plan";

const COLOR = /^#[0-9a-f]{6}$/i;
/** Contrast of a color with white, as WCAG defines it. */
function contrastWithWhite(color: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(color.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}
/** The backend accepts a PNG only: at most 64 KB, 16 to 2000 pixels on each side. */
async function readLogo(file: File): Promise<{ base64: string } | { problem: string }> {
  if (file.size > 65_536) return { problem: "The picture may have at most 64 KB." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 45 || !signature.every((b, i) => bytes[i] === b)) return { problem: "It has to be a PNG." };
  const view = new DataView(bytes.buffer);
  if ([16, 20].some((at) => view.getUint32(at) < 16 || view.getUint32(at) > 2000)) return { problem: "Each side has to have 16 to 2000 pixels." };
  return { base64: btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")) };
}
type Draft = Partial<{ name: string; primaryColor: string; secondaryColor: string; supportEmail: string; logo: string | null }>;

export function BrandingEditor({ plan, path, company, mayEdit }: { plan: Result<Plan>; path: string; company: string; mayEdit: boolean }) {
  const { run } = useActions();
  const [draft, setDraft] = useState<Draft>({});
  const [problem, setProblem] = useState<string>();
  const file = useRef<HTMLInputElement>(null);
  const now = plan.data!.branding;
  const texts = ["name", "primaryColor", "secondaryColor", "supportEmail"] as const;
  const value = (key: (typeof texts)[number]) => draft[key] ?? now[key] ?? "";
  const changes: Record<string, string | null> = {};
  for (const key of texts) if (draft[key] !== undefined && draft[key].trim() !== (now[key] ?? "")) changes[key] = draft[key].trim() || null;
  if (draft.logo !== undefined) changes.logo = draft.logo;
  const dirty = Object.keys(changes).length > 0;
  useUnsaved(dirty);
  const logoId = now.logoId ?? now.logoPath?.split("/").at(-1);
  const logo = draft.logo === undefined ? logoId && `/api/logo/${logoId}` : draft.logo && `data:image/png;base64,${draft.logo}`;
  const errors = {
    name: /[\p{C}<>@"\\]/u.test(value("name")) ? "Without < > @ \" and \\" : undefined,
    primaryColor: value("primaryColor") && !COLOR.test(value("primaryColor")) ? "Such as #1a2b3c" : undefined,
    secondaryColor: value("secondaryColor") && !COLOR.test(value("secondaryColor")) ? "Such as #1a2b3c" : undefined,
    supportEmail: value("supportEmail") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value("supportEmail")) ? "This is no e-mail address" : undefined,
  };
  const save = () =>
    run({
      title: "Save branding",
      text: "Customers see this at once, in e-mails and in the app.",
      confirm: "Save",
      send: ({ reason }) => put(path, { configVersion: plan.data!.configVersion, branding: changes, reason }),
      after: async (result) => {
        await plan.refresh();
        if (result) setDraft({});
      },
      success: "Branding saved",
    });
  const color = (key: "primaryColor" | "secondaryColor", label: string) => {
    const hex = value(key);
    const low = COLOR.test(hex) && contrastWithWhite(hex) < 4.5;
    return (
      <Labeled label={label} error={errors[key]} hint={low ? <span className="text-warn">White text on this color is hard to read ({contrastWithWhite(hex).toFixed(1)}:1, needed is 4.5:1).</span> : "White text has to be readable on it."}>
        {(props) => (
          <div className="flex gap-2">
            <input type="color" aria-label={`Pick: ${label}`} disabled={!mayEdit} value={COLOR.test(hex) ? hex : "#888888"} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} className="h-10 w-11 shrink-0 rounded-md border border-field-line bg-surface p-1" />
            <input {...props} className="field font-mono" placeholder="Not set" maxLength={7} spellCheck={false} disabled={!mayEdit} value={hex} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
          </div>
        )}
      </Labeled>
    );
  };
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Card
        title="Branding"
        about="What customers see. Empty fields use the name of the company and neutral colors."
        actions={
          dirty && (
            <>
              <Button tone="ghost" onClick={() => (setDraft({}), setProblem(undefined))}>
                Undo
              </Button>
              <Button tone="primary" blocked={Object.values(errors).some(Boolean) && "Correct the marked fields first"} onClick={save}>
                Save
              </Button>
            </>
          )
        }
      >
        <div className="grid gap-5">
          {!mayEdit && <Notice tone="plain">{NOT_ALLOWED}. You can look at it.</Notice>}
          <Labeled label="Name" error={errors.name} hint="At most 60 characters.">
            {(props) => <input {...props} className="field" maxLength={60} placeholder={company} disabled={!mayEdit} value={value("name")} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />}
          </Labeled>
          <div className="grid gap-5 sm:grid-cols-2">
            {color("primaryColor", "Main color")}
            {color("secondaryColor", "Second color")}
          </div>
          <Labeled label="Support address" error={errors.supportEmail} hint="Where customers write when they need help.">
            {(props) => <input {...props} type="email" className="field" placeholder="Not set" disabled={!mayEdit} value={value("supportEmail")} onChange={(e) => setDraft({ ...draft, supportEmail: e.target.value })} />}
          </Labeled>
          <div>
            <p className="mb-1.5 font-medium">Logo</p>
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid h-16 w-32 place-items-center rounded-md border border-line bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {logo ? <img src={logo} alt="Logo" className="max-h-full max-w-full object-contain" /> : <span className="text-[13px] text-[#62646a]">No logo</span>}
              </div>
              <input
                ref={file}
                type="file"
                accept="image/png"
                hidden
                onChange={async (e) => {
                  const picked = e.target.files?.[0];
                  e.target.value = "";
                  if (!picked) return;
                  const read = await readLogo(picked);
                  setProblem("problem" in read ? read.problem : undefined);
                  if ("base64" in read) setDraft((d) => ({ ...d, logo: read.base64 }));
                }}
              />
              <Button blocked={!mayEdit && NOT_ALLOWED} onClick={() => file.current?.click()}>
                <ImageUp aria-hidden className="size-4" />
                Choose a picture
              </Button>
              {logo && mayEdit && (
                <Button tone="ghost" onClick={() => setDraft({ ...draft, logo: null })}>
                  Remove
                </Button>
              )}
            </div>
            <p role={problem ? "alert" : undefined} className={cx("mt-1.5 text-[13px]", problem ? "text-bad" : "text-muted")}>
              {problem ?? "PNG, at most 64 KB, 16 to 2000 pixels on each side."}
            </p>
          </div>
        </div>
      </Card>
      <Preview
        name={value("name").trim() || company}
        primary={COLOR.test(value("primaryColor")) ? value("primaryColor") : "#17181a"}
        secondary={COLOR.test(value("secondaryColor")) ? value("secondaryColor") : "#62646a"}
        support={value("supportEmail")}
        logo={logo || undefined}
      />
    </div>
  );
}
/** Always on white, whatever theme this website has: customers see it like that. */
function Preview({ name, primary, secondary, support, logo }: { name: string; primary: string; secondary: string; support: string; logo?: string }) {
  const brand = logo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logo} alt="" className="h-8 max-w-36 object-contain object-left" />
  ) : (
    <span className="font-display text-lg font-semibold" style={{ color: primary }}>
      {name}
    </span>
  );
  return (
    <Card title="Preview" about="An example. An app can look different.">
      <div inert className="grid gap-5 sm:grid-cols-2">
        <figure>
          <div className="h-80 overflow-hidden rounded-lg border border-line bg-white p-5 text-[#17181a]">
            {brand}
            <p className="mt-5 font-semibold">Your code</p>
            <p className="mt-2 text-[13px]">Enter this code to confirm your e-mail address. It works for 10 minutes.</p>
            <p className="my-4 rounded-md py-3 text-center font-mono text-xl tracking-[0.3em]" style={{ background: `${primary}14`, color: primary }}>
              418 302
            </p>
            <p className="text-xs text-[#62646a]">
              {name} {support && <>· {support}</>}
            </p>
          </div>
          <figcaption className="mt-2 text-[13px] text-muted">E-mail</figcaption>
        </figure>
        <figure>
          <div className="flex h-80 flex-col overflow-hidden rounded-lg border border-line bg-white text-[#17181a]">
            <div className="h-1.5 shrink-0" style={{ background: primary }} />
            <div className="grid flex-1 content-center gap-3 p-5">
              {brand}
              <p className="font-semibold">Sign in</p>
              <div className="h-9 rounded-md border border-[#c4c4bd] px-3 py-1.5 text-[13px] text-[#62646a]">E-mail address</div>
              <div className="h-9 rounded-md border border-[#c4c4bd] px-3 py-1.5 text-[13px] text-[#62646a]">Password</div>
              <div className="rounded-md py-2 text-center text-[13px] font-medium text-white" style={{ background: primary }}>
                Sign in
              </div>
              <p className="text-center text-[13px] font-medium" style={{ color: secondary }}>
                Forgot your password?
              </p>
            </div>
          </div>
          <figcaption className="mt-2 text-[13px] text-muted">Sign-in page</figcaption>
        </figure>
      </div>
    </Card>
  );
}
