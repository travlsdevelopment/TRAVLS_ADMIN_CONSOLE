import Image from "next/image";
import type { ReactNode } from "react";
import { site } from "@/site";

/** Frame of the pages before sign-in: brand on the left, the form on the right. */
export function Entrance({ title, text, children }: { title: string; text?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh max-lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:p-4">
      <div className="relative flex flex-col justify-between lead overflow-hidden px-6 py-6 max-lg:min-h-40 max-lg:border-0 lg:rounded-xl lg:px-12 lg:py-10">
        <Image src="/art/entrance.webp" alt="" fill priority unoptimized sizes="(width < 64rem) 100vw, 46vw" className="object-cover object-[60%_34%] select-none max-lg:object-[50%_30%]" />
        {/* Keeps the logo and the text readable on the picture. */}
        <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgb(13_14_16/0.72),transparent_24%,transparent_56%,rgb(13_14_16/0.9)_84%)] max-lg:bg-[linear-gradient(90deg,rgb(13_14_16/0.85),transparent_75%)]" />
        <Image src="/brand-logo.png" alt="TRAVLS" width={304} height={49} className="relative h-auto w-32" priority unoptimized />
        <div className="relative hidden max-w-md lg:block">
          <p className="font-display text-[40px] leading-[1.1] font-semibold tracking-tight text-balance">{site.name}</p>
          <p className="mt-4 text-base text-white/80">{site.description}</p>
        </div>
      </div>
      <main className="flex items-start justify-center px-6 py-10 lg:items-center">
        <div className="rise w-full max-w-sm">
          <p className="mb-1 text-muted lg:hidden">{site.name}</p>
          <h1 className="text-[28px] leading-9 font-semibold tracking-tight">{title}</h1>
          {text && <div className="mt-2 text-muted">{text}</div>}
          <div className="mt-7">{children}</div>
        </div>
      </main>
    </div>
  );
}
