import type { Metadata } from "next";
import { Entrance } from "@/core/entrance";
import { InvitationForm } from "@/core/invitation-form";

export const metadata: Metadata = { title: "Invitation" };
export default function InvitationPage() {
  return (
    <Entrance title="Set up your account" text="You need the e-mail with your invitation and an authenticator app on your phone.">
      <InvitationForm />
    </Entrance>
  );
}
