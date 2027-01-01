import type { Metadata, Viewport } from "next";
import { Inter, Outfit } from "next/font/google";
import { cookies } from "next/headers";
import { THEME_COOKIE } from "@/core/cookie";
import { site } from "@/site";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });

export const metadata: Metadata = {
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#141517" };

/** Reading the cookie also makes every page dynamic, which the nonce of the content policy needs. */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const chosen = (await cookies()).get(THEME_COOKIE)?.value;
  return (
    <html lang="en" data-theme={chosen === "dark" ? "dark" : "light"} data-support={process.env.SUPPORT_CONTACT || undefined} className={`${inter.variable} ${outfit.variable}`}>
      <body>{children}</body>
    </html>
  );
}
