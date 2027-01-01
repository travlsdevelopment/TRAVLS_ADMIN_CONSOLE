export const site = {
  id: "console",
  name: "Super Admin",
  description: "Set up partners, decide what needs a second person, and watch over all of them.",
  roles: {
    PLATFORM_OWNER: "Platform owner",
    PLATFORM_SUPER_ADMIN: "Super admin",
    PLATFORM_OPERATIONS: "Operations",
    PLATFORM_COMPLIANCE: "Compliance",
    PLATFORM_FINANCE: "Finance",
    PLATFORM_SUPPORT: "Support",
    PLATFORM_READ_ONLY_AUDITOR: "Auditor",
    TENANT_OWNER: "Owner",
    TENANT_ADMIN: "Admin",
    TENANT_OPERATIONS: "Operations",
    TENANT_FINANCE: "Finance",
    TENANT_SUPPORT: "Support",
    TENANT_READ_ONLY: "Read only",
  } as Record<string, string>,
};
export const rolesOf = (scope: "PLATFORM" | "TENANT") => Object.entries(site.roles).filter(([key]) => key.startsWith(scope));
export const PRIVILEGED = ["PLATFORM_OWNER", "PLATFORM_SUPER_ADMIN"];
