"use client";
import { PageHeader } from "@/core/ui";
import { Staff } from "@/features/staff";
import { PRIVILEGED, rolesOf } from "@/site";

export function StaffPage() {
  return (
    <>
      <PageHeader title="Staff">Everybody at TRAVLS who can work with this console.</PageHeader>
      <Staff path="admin/staff" roles={rolesOf("PLATFORM")} privileged={PRIVILEGED} about="Only a platform owner can change another platform owner." />
    </>
  );
}
