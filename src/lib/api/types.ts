// Friendly names for the generated OpenAPI types (`pnpm gen:api` refreshes schema.d.ts).
import type { components } from './schema';

type Schemas = components['schemas'];

export type AuthSession = Schemas['AuthSession'];
export type User = Schemas['UserOut'];
export type Me = Schemas['MeOut'];
export type Role = User['role'];
export type TowerBrief = Schemas['TowerBrief'];
export type UnitBrief = Schemas['UnitBrief'];

export type Ticket = Schemas['TicketOut'];
export type TicketDetail = Schemas['TicketDetail'];
export type TicketPage = Schemas['Page_TicketOut_'];
export type TicketCreated = Schemas['TicketCreated'];
export type TicketPreview = Schemas['TicketPreviewOut'];
export type SimilarTicket = Schemas['SimilarTicket'];
export type TicketEvent = Schemas['TicketEventOut'];
export type TechnicianOption = Schemas['TechnicianOption'];
export type Status = Schemas['Status'];
export type Priority = Schemas['Priority'];
export type Category = Schemas['Category'];
export type SlaState = Schemas['SlaState'];
export type Action = Schemas['Action'];
export type Triage = Schemas['TriageOut'];

export type ManagerDashboard = Schemas['ManagerDashboard'];
export type Forecast = Schemas['ForecastOut'];
export type TechnicianDashboard = Schemas['TechnicianDashboard'];
export type ResidentHome = Schemas['ResidentHome'];

export type Pass = Schemas['PassOut'];
export type PublicPass = Schemas['PublicPassOut'];
export type PublicKey = Schemas['PublicKeyOut'];
export type GateBundle = Schemas['GateBundle'];
export type BundlePass = Schemas['BundlePass'];
export type CheckInResult = Schemas['CheckInResult'];
export type GateResult = Schemas['GateResult'];
export type SyncResult = Schemas['SyncOut'];
export type Visit = Schemas['VisitOut'];
export type GateEvent = Schemas['GateEventOut'];
export type GateUnit = Schemas['GateUnitOut'];
export type WalkIn = Schemas['WalkInOut'];
export type Blacklisted = Schemas['BlacklistOut'];
export type Purpose = Schemas['Purpose'];

export type Notice = Schemas['NoticeOut'];
export type NoticeReceipts = Schemas['NoticeReceipts'];
export type Tower = Schemas['TowerOut'];
export type Unit = Schemas['UnitOut'];
export type UnitPage = Schemas['Page_UnitOut_'];
export type Invite = Schemas['InviteOut'];
export type InviteInfo = Schemas['InviteInfo'];
export type Staff = Schemas['StaffOut'];

export type Org = Schemas['OrgOut'];
export type OrgCreated = Schemas['OrgCreated'];
export type PlatformStats = Schemas['PlatformStats'];
export type Invoice = Schemas['InvoiceOut'];
export type Billing = Schemas['BillingOut'];

export interface ApiErrorBody {
  error: { code: string; message: string; details: unknown[]; requestId?: string | null };
}
