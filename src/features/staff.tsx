"use client";
import { UserPlus } from "lucide-react";
import { useActions } from "@/core/action";
import { post } from "@/core/api";
import { useData } from "@/core/data";
import { useSession } from "@/core/session";
import { DataTable } from "@/core/table";
import type { Pending, StaffAccount } from "@/core/types";
import { Avatar, Badge, Button, Card, Menu, NOT_ALLOWED, State, When } from "@/core/ui";
import { roleName } from "@/core/words";

export function Staff({
  path,
  roles,
  privileged = [],
  inviteOnly,
  about,
}: {
  path: string;
  roles: ReadonlyArray<readonly [string, string]>;
  /** Roles that only a second person can give. */
  privileged?: string[];
  inviteOnly?: boolean;
  about?: string;
}) {
  const { me, can } = useSession();
  const { run } = useActions();
  const staff = useData<StaffAccount[]>(path);
  const after = () => staff.refresh();
  const needsTwo = privileged.map((r) => roleName(r)).join(" and ");
  const invite = () =>
    run<{ id: string } | Pending>({
      title: "Invite somebody",
      text: "The person gets an e-mail with an invitation. It works once, for 72 hours. Only the invited person sees it.",
      confirm: "Send invitation",
      fields: [
        { name: "name", label: "Name", max: 200 },
        { name: "email", label: "E-mail address", type: "email" },
        { name: "role", label: "Role", type: "select", options: roles, hint: needsTwo && `${needsTwo}: a second person has to approve.` },
      ],
      send: (values) => post(path, values),
      after,
      success: "Invitation sent",
    });
  const changeRole = (person: StaffAccount) =>
    run<{ id: string } | Pending>({
      title: `Change the role of ${person.name}`,
      text: `Now: ${roleName(person.role)}. The new role works at once.`,
      confirm: "Change role",
      fields: [{ name: "role", label: "New role", type: "select", options: roles.filter(([key]) => key !== person.role), hint: needsTwo && `${needsTwo}: a second person has to approve.` }],
      send: (values) => post(`${path}/${person.id}/role`, values),
      after,
      success: "Role changed",
    });
  const reset = (person: StaffAccount) =>
    run<{ id: string } | Pending>({
      title: person.status === "INVITED" ? `Send ${person.name} a new invitation` : `Reset ${person.name}`,
      text:
        person.status === "INVITED"
          ? "The earlier invitation stops working."
          : "The person is signed out everywhere. Password and authenticator stop working, and a new invitation goes to the e-mail address.",
      confirm: "Send invitation",
      second: privileged.includes(person.role),
      send: (values) => post(`${path}/${person.id}/reset`, values),
      after,
      success: "Invitation sent",
    });
  const disable = (person: StaffAccount) =>
    run({
      title: `Disable ${person.name}`,
      text: "The person is signed out at once and cannot sign in any more. A new invitation can bring the account back.",
      confirm: "Disable account",
      danger: true,
      send: (values) => post(`${path}/${person.id}/disable`, values),
      after,
      success: "Account disabled",
    });
  const manage = can("staff.manage");
  return (
    <Card
      flush
      title="Accounts"
      about={about}
      actions={
        <Button tone="primary" blocked={!manage && NOT_ALLOWED} onClick={invite}>
          <UserPlus aria-hidden className="size-4" />
          Invite
        </Button>
      }
    >
      <DataTable
        label="Accounts of staff"
        from={staff}
        rowKey={(p) => p.id}
        empty={{ title: "Nobody has an account yet", text: "Invite the first person. An owner can then invite everybody else." }}
        columns={[
          {
            head: "Name",
            cell: (p) => (
              <span className="flex items-center gap-3">
                <Avatar name={p.name} />
                {p.name}
                {p.id === me.id && <Badge>You</Badge>}
              </span>
            ),
          },
          { head: "E-mail address", cell: (p) => p.email },
          { head: "Role", cell: (p) => roleName(p.role) },
          { head: "Status", cell: (p) => <State kind="staff" value={p.status} /> },
          { head: "Since", cell: (p) => <When value={p.createdAt} />, extra: true },
          !inviteOnly &&
            manage && {
              head: "",
              right: true,
              cell: (p) =>
                p.id === me.id ? null : (
                  <Menu
                    label="Change"
                    items={[
                      { label: "Change role", blocked: p.status === "DISABLED" && "This account is disabled", onSelect: () => changeRole(p) },
                      p.status === "INVITED"
                        ? { label: "Send invitation again", onSelect: () => reset(p) }
                        : p.status === "DISABLED"
                          ? { label: "Bring back", about: "Sends a new invitation", onSelect: () => reset(p) }
                          : { label: "Reset", about: "For a lost password or authenticator", onSelect: () => reset(p) },
                      { label: "Disable", danger: true, blocked: p.status === "DISABLED" && "Disabled already", onSelect: () => disable(p) },
                    ]}
                  />
                ),
            },
        ]}
      />
    </Card>
  );
}
