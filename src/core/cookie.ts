import { site } from "@/site";

/** On localhost, cookies are shared between ports, so each website has its own names. */
const secure = process.env.NODE_ENV === "production";
const name = (part: string) => `${secure ? "__Host-" : ""}travls_${site.id}_${part}`;

export const ACCESS_COOKIE = name("access");
export const REFRESH_COOKIE = name("refresh");
/** When the session started and was renewed. Not a secret, but not for scripts either. */
export const CLOCK_COOKIE = name("clock");
export const THEME_COOKIE = "travls_theme";
export const COOKIE = { httpOnly: true, sameSite: "strict", secure, path: "/" } as const;
