import type { Metadata } from "next";
import { Entrance } from "@/core/entrance";
import { LoginForm } from "@/core/login-form";

export const metadata: Metadata = { title: "Sign in" };
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; ended?: string }> }) {
  const { next, ended } = await searchParams;
  return (
    <Entrance title="Sign in">
      <LoginForm next={typeof next === "string" ? next : undefined} ended={!!ended} />
    </Entrance>
  );
}
