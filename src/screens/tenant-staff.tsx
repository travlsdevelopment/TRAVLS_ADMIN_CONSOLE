"use client";
import { Staff } from "@/features/staff";
import { rolesOf } from "@/site";
import { useTenant } from "./tenant";

export function TenantStaffTab() {
  const { api } = useTenant();
  return <Staff path={`${api}/staff`} roles={rolesOf("TENANT")} inviteOnly about="Invite the first owner here. The partner manages everybody else in its own portal." />;
}
