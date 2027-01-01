export interface Clock {
  /** Time of the server, because clocks of computers differ. */
  now: number;
  accessUntil: number;
  idleUntil: number;
  endsAt: number;
}
export interface Company {
  id: string;
  slug: string;
  legalName: string;
  displayName: string;
  status: string;
  countryCode: string;
  defaultCurrency: string;
  timezone: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}
export interface Me {
  id: string;
  email: string;
  name: string;
  role: string;
  permissions: string[];
  /** Partner Portal only. */
  company: Pick<Company, "id" | "slug" | "displayName" | "status"> | null;
  environment: string;
  clock: Clock;
}
/** An answer to a change that a second person has to approve. */
export interface Pending {
  approval: { id: string; action: string; status: string; expiresAt: string };
}
export interface Page<T> {
  items: T[];
  next: string | null;
}
export interface StaffAccount {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  createdAt: string;
}
