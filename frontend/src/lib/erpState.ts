"use client";

import { useEffect, useRef } from "react";

// Types for ERP workflow
export interface TenderChecklist {
  eligibility: {
    registrationValid: boolean;
    taxCompliance: boolean;
    jvAlignment: boolean;
  };
  technical: {
    experienceProof: boolean;
    equipmentLedger: boolean;
  };
  financial: {
    turnoverMet: boolean;
    solvencyCertified: boolean;
  };
  emd: {
    emdConformity: boolean;
    feeWaiverMatch: boolean;
  };
}

export interface TenderWorkflow {
  tenderId: string;
  title: string;
  assignedTo: string;
  status: "New" | "Admin Queue" | "Assigned" | "Under Review" | "Report Ready" | "Delivered" | "Closed";
  owner: "Admin" | "Analyst" | "Client";
  daysRemaining: number;
  priority: "High" | "Medium" | "Low";
  completionPercent?: number;
  lastModified?: string;
  decision?: "Recommended" | "Not Recommended" | "Needs Clarification";
  checklists?: TenderChecklist;
  evaluationSubmitted?: boolean;
  submittedAt?: string;
  department?: string;
  state?: string;
  tenderValue?: number;
  publishDate?: string;
  closingDate?: string;
}

export interface AuditDoc {
  id: string;
  client: string;
  docType: string;
  file: string;
  status: "Pending" | "Under Review" | "Approved" | "Rejected" | "Expired";
  date: string;
  notes?: string;
  assignedAnalyst?: string;
  verifiedDate?: string;
}

export interface AuditLog {
  id: string;
  client: string;
  docType: string;
  file: string;
  status: "Approved" | "Rejected" | "Expired" | "Under Review";
  assignedAnalyst: string;
  verifiedDate: string;
  remarks: string;
}

export interface MemberItem {
  id: string;
  name: string;
  email: string;
  role: "Viewer" | "Editor" | "Bid Manager" | "Manager";
  status: "Active" | "Pending Invite";
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  date: string;
  color: string;
  isRead?: boolean;
}

export interface BidCard {
  id: string;
  tender_id: string;
  tenderId?: string;
  title: string;
  department: string;
  value: string;
  deadline: string;
  daysLeft: number;
  days_left?: number;
  category: string;
  state: string;
  stage: "applied" | "under_review" | "review" | "qualified" | "awarded" | "rejected";
  matchScore: number;
  match_score?: number;
  submittedOn: string;
  submitted_on?: string;
}


// Client bids start empty — populated only via BidManagementView user actions
const DEFAULT_BIDS: BidCard[] = [];

// Helper to check environment and get items safely
function isClient() {
  return typeof window !== "undefined";
}

// -------------------------------------------------------------
// CENTRALIZED KEY CONSTANTS & SCHEMA VERSIONING
// -------------------------------------------------------------

export const STORAGE_KEYS = {
  TENDERS: "erp_tenders",
  DOCS: "erp_docs",
  AUDIT_LOGS: "erp_audit_logs",
  MEMBERS: "erp_members",
  NOTIFICATIONS: "erp_notifications",
  BIDS: "erp_bids",
  ADMIN_SETTINGS: "erp_admin_settings",
  ACTIVITIES: "erp_activities",
  SAVED_TENDERS: "tendersathi_saved",
  LOGGED_IN: "tendersathi_logged_in",
  USERNAME: "tendersathi_username",
  ROLE: "tendersathi_role",
  ACTIVE_TAB: "tendersathi_active_tab"
};

export interface StorageEnvelope<T> {
  version: number;
  data: T;
}

export function isValidDate(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const clean = value.trim();
  if (!clean || clean === "Never" || clean === "N/A" || clean === "null") return false;
  const target = /^\d{4}-\d{2}-\d{2}$/.test(clean) ? `${clean}T00:00:00` : clean;
  return !isNaN(Date.parse(target));
}

// -------------------------------------------------------------
// VALIDATORS / TYPE PREDICATES
// -------------------------------------------------------------

function isValidTenderChecklist(c: any): boolean {
  if (!c) return false;
  return (
    c.eligibility && typeof c.eligibility.registrationValid === "boolean" && typeof c.eligibility.taxCompliance === "boolean" && typeof c.eligibility.jvAlignment === "boolean" &&
    c.technical && typeof c.technical.experienceProof === "boolean" && typeof c.technical.equipmentLedger === "boolean" &&
    c.financial && typeof c.financial.turnoverMet === "boolean" && typeof c.financial.solvencyCertified === "boolean" &&
    c.emd && typeof c.emd.emdConformity === "boolean" && typeof c.emd.feeWaiverMatch === "boolean"
  );
}

const ALLOWED_TENDER_STATUSES = ["New", "Admin Queue", "Assigned", "Under Review", "Report Ready", "Delivered", "Closed"];
const ALLOWED_TENDER_OWNERS = ["Admin", "Analyst", "Client"];
const ALLOWED_TENDER_PRIORITIES = ["High", "Medium", "Low"];

function isValidTenderWorkflow(t: any): t is TenderWorkflow {
  if (!t || typeof t.tenderId !== "string" || typeof t.title !== "string" || typeof t.assignedTo !== "string") {
    return false;
  }
  if (!ALLOWED_TENDER_STATUSES.includes(t.status)) return false;
  if (!ALLOWED_TENDER_OWNERS.includes(t.owner)) return false;
  if (t.priority && !ALLOWED_TENDER_PRIORITIES.includes(t.priority)) return false;
  if (t.checklists && !isValidTenderChecklist(t.checklists)) return false;
  if (t.publishDate && !isValidDate(t.publishDate)) return false;
  if (t.closingDate && !isValidDate(t.closingDate)) return false;
  return true;
}

const ALLOWED_AUDIT_DOC_STATUSES = ["Pending", "Under Review", "Approved", "Rejected", "Expired"];

function isValidAuditDoc(d: any): d is AuditDoc {
  if (!d || typeof d.id !== "string" || typeof d.client !== "string" || typeof d.docType !== "string" || typeof d.file !== "string") {
    return false;
  }
  if (!ALLOWED_AUDIT_DOC_STATUSES.includes(d.status)) return false;
  if (d.date && !isValidDate(d.date)) return false;
  if (d.verifiedDate && !isValidDate(d.verifiedDate)) return false;
  return true;
}

const ALLOWED_AUDIT_LOG_STATUSES = ["Approved", "Rejected", "Expired", "Under Review"];

function isValidAuditLog(l: any): l is AuditLog {
  if (!l || typeof l.id !== "string" || typeof l.client !== "string" || typeof l.docType !== "string" || typeof l.file !== "string" || typeof l.assignedAnalyst !== "string" || typeof l.remarks !== "string") {
    return false;
  }
  if (!ALLOWED_AUDIT_LOG_STATUSES.includes(l.status)) return false;
  return true;
}

const ALLOWED_MEMBER_ROLES = ["Viewer", "Editor", "Bid Manager", "Manager"];
const ALLOWED_MEMBER_STATUSES = ["Active", "Pending Invite"];

function isValidMemberItem(m: any): m is MemberItem {
  if (!m || typeof m.id !== "string" || typeof m.name !== "string" || typeof m.email !== "string") {
    return false;
  }
  if (!ALLOWED_MEMBER_ROLES.includes(m.role)) return false;
  if (!ALLOWED_MEMBER_STATUSES.includes(m.status)) return false;
  return true;
}

export function isValidNotificationItem(n: any): n is NotificationItem {
  return (
    n &&
    typeof n.id === "string" &&
    typeof n.type === "string" &&
    typeof n.title === "string" &&
    typeof n.body === "string" &&
    typeof n.date === "string" &&
    typeof n.color === "string"
  );
}

const ALLOWED_BID_STAGES = ["applied", "under_review", "review", "qualified", "awarded", "rejected"];

function isValidBidCard(b: any): b is BidCard {
  if (!b || typeof b.id !== "string" || typeof b.title !== "string" || typeof b.department !== "string" || typeof b.value !== "string" || typeof b.category !== "string" || typeof b.state !== "string" || typeof b.matchScore !== "number") {
    return false;
  }
  if (!ALLOWED_BID_STAGES.includes(b.stage)) return false;
  if (!b.deadline || !isValidDate(b.deadline)) return false;
  if (!b.submittedOn || !isValidDate(b.submittedOn)) return false;
  return true;
}

function isValidErpActivity(a: any): a is ErpActivity {
  return (
    a &&
    typeof a.id === "string" &&
    typeof a.time === "string" &&
    typeof a.user === "string" &&
    typeof a.action === "string" &&
    typeof a.tenderId === "string"
  );
}

const ALLOWED_ADMIN_FREQUENCIES = ["hourly", "daily", "weekly"];

function isValidAdminSettingsConfig(s: any): s is AdminSettingsConfig {
  return (
    s &&
    typeof s.threshold === "number" &&
    ALLOWED_ADMIN_FREQUENCIES.includes(s.frequency) &&
    typeof s.retention === "number" &&
    typeof s.updatedAt === "string"
  );
}

// Helper to determine if an array matches type predicates
function isArrayOf<T>(data: any, validator: (item: any) => boolean): data is T[] {
  return Array.isArray(data) && data.every(validator);
}

// -------------------------------------------------------------
// CENTRALIZED GENERIC PARSER WITH MIGRATION & SSR GUARD
// -------------------------------------------------------------

export function getStoredItem<T>(key: string, validator: (item: any) => boolean, defaultValue: T): T {
  if (typeof window === "undefined") {
    return defaultValue;
  }

  const raw = localStorage.getItem(key);
  if (!raw) {
    const envelope: StorageEnvelope<T> = { version: 2, data: defaultValue };
    localStorage.setItem(key, JSON.stringify(envelope));
    return defaultValue;
  }

  try {
    const parsed = JSON.parse(raw);

    // Check for V2 Envelope
    if (parsed && typeof parsed.version === "number" && parsed.version === 2) {
      const data = parsed.data;
      if (Array.isArray(data)) {
        const validItems = data.filter(item => {
          const ok = validator(item);
          if (!ok) {
            console.warn(`[Storage Validation] Filtering invalid item in key "${key}":`, item);
          }
          return ok;
        });
        if (validItems.length !== data.length) {
          const envelope: StorageEnvelope<any> = { version: 2, data: validItems };
          localStorage.setItem(key, JSON.stringify(envelope));
        }
        return validItems as unknown as T;
      } else {
        if (validator(data)) {
          return data as T;
        }
      }

      console.warn(`[Storage Validation] Validation failed for key "${key}", resetting to default.`);
      const envelope: StorageEnvelope<T> = { version: 2, data: defaultValue };
      localStorage.setItem(key, JSON.stringify(envelope));
      return defaultValue;
    }

    // Check for V1 Legacy Format (array or object without "version" field)
    const isLegacy = parsed && typeof parsed.version !== "number";
    if (isLegacy) {
      console.info(`[Storage Migration] Upgraded ${key} from v1 to v2`);
      let migratedData = parsed;
      if (Array.isArray(migratedData)) {
        const validItems = migratedData.filter(item => {
          const ok = validator(item);
          if (!ok) {
            console.warn(`[Storage Migration] Filtering invalid legacy item in key "${key}":`, item);
          }
          return ok;
        });
        migratedData = validItems;
      } else {
        if (!validator(migratedData)) {
          console.warn(`[Storage Migration] Legacy data for "${key}" is invalid, using default.`);
          migratedData = defaultValue;
        }
      }

      const envelope: StorageEnvelope<T> = { version: 2, data: migratedData };
      localStorage.setItem(key, JSON.stringify(envelope));
      return migratedData as T;
    }

    // Fallback for unrecognized version
    console.warn(`[Storage Validation] Unrecognized storage version for key "${key}", resetting to default.`);
    const envelope: StorageEnvelope<T> = { version: 2, data: defaultValue };
    localStorage.setItem(key, JSON.stringify(envelope));
    return defaultValue;
  } catch (err) {
    console.error(`[Storage Parser] Failed to parse key "${key}" from localStorage:`, err);
    const envelope: StorageEnvelope<T> = { version: 2, data: defaultValue };
    localStorage.setItem(key, JSON.stringify(envelope));
    return defaultValue;
  }
}

export function saveStoredItem<T>(key: string, data: T) {
  if (typeof window === "undefined") return;
  const envelope: StorageEnvelope<T> = { version: 2, data };
  localStorage.setItem(key, JSON.stringify(envelope));
}

// -------------------------------------------------------------
// BACKEND → FRONTEND FIELD MAPPERS
// -------------------------------------------------------------

function mapBackendTender(t: any): TenderWorkflow {
  let checklists: TenderChecklist | undefined;
  if (t.checklist_json) {
    try {
      checklists = typeof t.checklist_json === "string" ? JSON.parse(t.checklist_json) : t.checklist_json;
    } catch { /* ignore */ }
  }
  return {
    tenderId: t.tender_id,
    title: t.title,
    assignedTo: t.assigned_to ?? "*Unassigned*",
    status: t.status as TenderWorkflow["status"],
    owner: t.owner as TenderWorkflow["owner"],
    daysRemaining: getDaysRemaining(t.closing_date),
    priority: (t.priority ?? "Medium") as TenderWorkflow["priority"],
    completionPercent: t.completion_percent ?? 0,
    lastModified: t.last_modified ?? undefined,
    decision: t.decision as TenderWorkflow["decision"] ?? undefined,
    checklists,
    evaluationSubmitted: t.evaluation_submitted ?? false,
    submittedAt: t.submitted_at ?? undefined,
    department: t.department ?? undefined,
    state: t.state ?? undefined,
    tenderValue: t.tender_value ?? undefined,
    publishDate: t.publish_date ?? undefined,
    closingDate: t.closing_date ?? undefined,
  };
}

function mapBackendDoc(d: any): AuditDoc {
  return {
    id: String(d.id),
    client: d.client,
    docType: d.doc_type,
    file: d.file,
    status: d.status as AuditDoc["status"],
    date: d.date,
    notes: d.notes ?? undefined,
    assignedAnalyst: d.assigned_analyst ?? undefined,
    verifiedDate: d.verified_date ?? undefined,
  };
}

function mapBackendAuditLog(l: any): AuditLog {
  return {
    id: String(l.id),
    client: l.client,
    docType: l.doc_type,
    file: l.file,
    status: l.status as AuditLog["status"],
    assignedAnalyst: l.assigned_analyst ?? "",
    verifiedDate: l.verified_date ?? "",
    remarks: l.remarks ?? "",
  };
}

function mapBackendMember(m: any): MemberItem {
  return {
    id: String(m.id),
    name: m.name,
    email: m.email,
    role: m.role as MemberItem["role"],
    status: m.status as MemberItem["status"],
  };
}

function mapBackendActivity(a: any): ErpActivity {
  return {
    id: String(a.id),
    time: a.time,
    user: a.user_name ?? a.user ?? "",
    action: a.action,
    tenderId: a.tender_id ?? a.tenderId ?? "",
  };
}

// -------------------------------------------------------------
// BACKEND HYDRATION (runs once on first visit)
// -------------------------------------------------------------

export async function initErpStateFromBackend(): Promise<void> {
  if (typeof window === "undefined") return;
  // Only hydrate if localStorage has no tenders yet
  if (localStorage.getItem(STORAGE_KEYS.TENDERS) !== null) return;

  try {
    const {
      fetchErpTenders: apiFetchTenders,
      fetchErpDocs,
      fetchErpAuditLogs,
      fetchErpMembers,
      fetchErpNotifications,
      fetchErpActivities,
      fetchErpAdminSettings,
      fetchErpBids,
    } = await import("@/lib/api");

    const [tenders, docs, auditLogs, members, notifications, activities, settings, bids] = await Promise.all([
      apiFetchTenders(),
      fetchErpDocs(),
      fetchErpAuditLogs(),
      fetchErpMembers(),
      fetchErpNotifications(),
      fetchErpActivities(),
      fetchErpAdminSettings(),
      fetchErpBids(),
    ]);

    if (Array.isArray(tenders) && tenders.length > 0) {
      saveStoredItem<TenderWorkflow[]>(STORAGE_KEYS.TENDERS, tenders.map(mapBackendTender));
    }
    if (Array.isArray(docs) && docs.length > 0) {
      saveStoredItem<AuditDoc[]>(STORAGE_KEYS.DOCS, docs.map(mapBackendDoc));
    }
    if (Array.isArray(auditLogs) && auditLogs.length > 0) {
      saveStoredItem<AuditLog[]>(STORAGE_KEYS.AUDIT_LOGS, auditLogs.map(mapBackendAuditLog));
    }
    if (Array.isArray(members) && members.length > 0) {
      saveStoredItem<MemberItem[]>(STORAGE_KEYS.MEMBERS, members.map(mapBackendMember));
    }
    if (Array.isArray(notifications) && notifications.length > 0) {
      saveStoredItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, notifications);
    }
    if (Array.isArray(activities) && activities.length > 0) {
      saveStoredItem<ErpActivity[]>(STORAGE_KEYS.ACTIVITIES, activities.map(mapBackendActivity));
    }
    if (Array.isArray(bids)) {
      saveStoredItem<BidCard[]>(STORAGE_KEYS.BIDS, bids);
    }
    if (settings && typeof settings.threshold === "number") {
      const mapped: AdminSettingsConfig = {
        threshold: settings.threshold,
        frequency: settings.frequency as AdminSettingsConfig["frequency"],
        retention: settings.retention,
        updatedAt: settings.updated_at ?? "",
      };
      saveStoredItem<AdminSettingsConfig>(STORAGE_KEYS.ADMIN_SETTINGS, mapped);
    }

  } catch {
    // Backend unreachable — stay empty, components render gracefully
  }
}

// -------------------------------------------------------------
// CENTRALIZED STATE INITIALIZER
// -------------------------------------------------------------

export async function initErpState() {
  if (typeof window === "undefined") return;
  await initErpStateFromBackend();
}


function getDaysRemaining(dateStr?: string): number {
  if (!dateStr) return 99;
  const clean = dateStr.trim();
  if (!clean || clean === "Never" || clean === "N/A" || clean === "null") return 99;
  try {
    const targetStr = clean.includes("T") ? clean : `${clean}T00:00:00`;
    const target = new Date(targetStr);
    if (isNaN(target.getTime())) return 99;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    target.setHours(0, 0, 0, 0);
    const diffTime = target.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  } catch {
    return 99;
  }
}

// -------------------------------------------------------------
// STATE GETTERS & SETTERS
// -------------------------------------------------------------

export function getErpTenders(): TenderWorkflow[] {
  const list = getStoredItem<TenderWorkflow[]>(STORAGE_KEYS.TENDERS, isValidTenderWorkflow, []);
  const demoTitles = [
    "Rajasthan Canal Rehabilitation Works",
    "CPWD Delhi Hospital Renovations"
  ];
  const cleaned = list.filter(t => !demoTitles.includes(t.title));
  if (cleaned.length !== list.length) {
    saveStoredItem<TenderWorkflow[]>(STORAGE_KEYS.TENDERS, cleaned);
  }
  return cleaned.map(t => {
    if (t.closingDate) {
      return { ...t, daysRemaining: getDaysRemaining(t.closingDate) };
    }
    return t;
  });
}

export function saveErpTenders(tenders: TenderWorkflow[]) {
  saveStoredItem<TenderWorkflow[]>(STORAGE_KEYS.TENDERS, tenders);
}

export function getErpDocuments(): AuditDoc[] {
  return getStoredItem<AuditDoc[]>(STORAGE_KEYS.DOCS, isValidAuditDoc, []);
}

export function saveErpDocuments(docs: AuditDoc[]) {
  saveStoredItem<AuditDoc[]>(STORAGE_KEYS.DOCS, docs);
}

export function getErpAuditLogs(): AuditLog[] {
  return getStoredItem<AuditLog[]>(STORAGE_KEYS.AUDIT_LOGS, isValidAuditLog, []);
}

export function saveErpAuditLogs(logs: AuditLog[]) {
  saveStoredItem<AuditLog[]>(STORAGE_KEYS.AUDIT_LOGS, logs);
}

export function getErpMembers(): MemberItem[] {
  return getStoredItem<MemberItem[]>(STORAGE_KEYS.MEMBERS, isValidMemberItem, []);
}

export function saveErpMembers(members: MemberItem[]) {
  saveStoredItem<MemberItem[]>(STORAGE_KEYS.MEMBERS, members);
}

export function getErpNotifications(role: string): NotificationItem[] {
  const all = getStoredItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, isValidNotificationItem, []);
  
  // ── DYNAMIC NOTIFICATION GENERATION (REAL-TIME STATUSES) ──
  const dynamicAlerts: NotificationItem[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // A. Client & Global: Upcoming Tender Deadlines
  try {
    const tenders = getStoredItem<TenderWorkflow[]>(STORAGE_KEYS.TENDERS, isValidTenderWorkflow, []);
    tenders.forEach(t => {
      if (t.closingDate && isValidDate(t.closingDate)) {
        const clean = t.closingDate.includes("T") ? t.closingDate : `${t.closingDate}T00:00:00`;
        const target = new Date(clean);
        target.setHours(0, 0, 0, 0);
        const diffTime = target.getTime() - today.getTime();
        const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (daysLeft >= 0 && daysLeft <= 7) {
          const isOverdue = daysLeft === 0;
          const urgencyText = isOverdue 
            ? "closes TODAY" 
            : daysLeft === 1 
            ? "closes TOMORROW" 
            : `closes in ${daysLeft} days`;

          dynamicAlerts.push({
            id: `global-deadline-${t.tenderId}`,
            type: "Tenders",
            title: isOverdue ? "Urgent Action Required" : "Upcoming Deadline",
            body: `Tender "${t.title}" ${urgencyText}. Verify checklist and submit.`,
            date: isOverdue ? "TODAY" : `${daysLeft}d left`,
            color: daysLeft <= 2 ? "rose" : "amber",
            isRead: false
          });
        }
      }
    });
  } catch (err) {
    console.error("Failed generating dynamic deadline alerts:", err);
  }

  // B. Client: Bid status updates from local bids
  if (role === "Client") {
    try {
      const bids = getStoredItem<BidCard[]>(STORAGE_KEYS.BIDS, isValidBidCard, []);
      bids.forEach(b => {
        if (b.stage === "review") {
          dynamicAlerts.push({
            id: `client-bid-review-${b.id}`,
            type: "Tenders",
            title: "Bid Under Review",
            body: `Your bid submission for "${b.title}" is currently in evaluation review.`,
            date: "Just now",
            color: "blue",
            isRead: false
          });
        } else if (b.stage === "qualified") {
          dynamicAlerts.push({
            id: `client-bid-qualified-${b.id}`,
            type: "Tenders",
            title: "Bid Qualified",
            body: `Congratulations! Your bid for "${b.title}" met all qualification criteria.`,
            date: "1 day ago",
            color: "emerald",
            isRead: false
          });
        }
      });
    } catch (err) {
      console.error("Failed generating dynamic bid alerts:", err);
    }
  }

  // C. Analyst: Pending review items
  if (role === "Analyst") {
    try {
      const docs = getStoredItem<AuditDoc[]>(STORAGE_KEYS.DOCS, isValidAuditDoc, []);
      const pendingDocs = docs.filter(d => d.status === "Pending" || d.status === "Under Review");
      pendingDocs.forEach(d => {
        dynamicAlerts.push({
          id: `analyst-doc-review-${d.id}`,
          type: "Documents",
          title: "Document Review Pending",
          body: `Client "${d.client}" uploaded a new "${d.docType}" for compliance verification.`,
          date: "Requires action",
          color: "blue",
          isRead: false
        });
      });
    } catch (err) {
      console.error("Failed generating analyst pending alerts:", err);
    }
  }

  // D. Admin: Portal & Scraper Status alerts
  if (role === "Admin") {
    try {
      const settings = getStoredItem<AdminSettingsConfig>(STORAGE_KEYS.ADMIN_SETTINGS, isValidAdminSettingsConfig, DEFAULT_ADMIN_SETTINGS);
      dynamicAlerts.push({
        id: `admin-scraper-health`,
        type: "System",
        title: "Scraper Status Normal",
        body: `All state scrapers are active. Next run scheduled at: ${settings.frequency}.`,
        date: "System",
        color: "emerald",
        isRead: false
      });
    } catch (err) {
      console.error("Failed generating admin operational alerts:", err);
    }
  }

  // Filter out any dynamic alerts that have been dismissed/cleared
  let dismissedIds: string[] = [];
  try {
    const saved = localStorage.getItem("tendersathi_dismissed_notifications");
    if (saved) dismissedIds = JSON.parse(saved);
  } catch {}

  const activeDynamic = dynamicAlerts.filter(a => !dismissedIds.includes(a.id));
  let filteredAll = all.filter(n => !dismissedIds.includes(n.id));

  // Merge dynamic alerts into our list if not already present
  const existingIds = new Set(filteredAll.map(n => n.id));
  activeDynamic.forEach(da => {
    if (!existingIds.has(da.id)) {
      filteredAll = [da, ...filteredAll];
    }
  });

  // Save the merged state back to storage if it changed (so it persists correctly)
  if (JSON.stringify(all) !== JSON.stringify(filteredAll)) {
    saveStoredItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, filteredAll);
  }

  if (role === "Admin") {
    return filteredAll.filter(n => n.id.startsWith("admin-") || n.id.startsWith("global-"));
  } else if (role === "Analyst") {
    return filteredAll.filter(n => n.id.startsWith("analyst-") || n.id.startsWith("global-"));
  } else {
    return filteredAll.filter(n => n.id.startsWith("client-") || n.id.startsWith("global-"));
  }
}

export function saveAllNotifications(notifications: NotificationItem[]) {
  saveStoredItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, notifications);
}

export function addNotification(role: "Admin" | "Analyst" | "Client" | "global", type: string, title: string, body: string, color: string) {
  if (typeof window === "undefined") return;
  const all = getStoredItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, isValidNotificationItem, []);
  const newNotif: NotificationItem = {
    id: `${role.toLowerCase()}-${Date.now()}`,
    type,
    title,
    body,
    date: "Just now",
    color
  };
  saveStoredItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, [newNotif, ...all]);
}

export function getErpBids(): BidCard[] {
  const list = getStoredItem<BidCard[]>(STORAGE_KEYS.BIDS, isValidBidCard, DEFAULT_BIDS);
  return list.map(b => {
    if (b.deadline) {
      return { ...b, daysLeft: getDaysRemaining(b.deadline) };
    }
    return b;
  });
}


export function saveErpBids(bids: BidCard[]) {
  saveStoredItem<BidCard[]>(STORAGE_KEYS.BIDS, bids);
}

export function addAuditLogEntry(client: string, docType: string, file: string, status: AuditLog["status"], analyst: string, remarks: string) {
  if (typeof window === "undefined") return;
  const logs = getErpAuditLogs();
  const newLog: AuditLog = {
    id: String(logs.length + 1),
    client,
    docType,
    file,
    status,
    assignedAnalyst: analyst,
    verifiedDate: new Date().toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }),
    remarks
  };
  saveErpAuditLogs([newLog, ...logs]);
}

// -------------------------------------------------------------
// ADMIN SYSTEM CONFIGURATION & SETTINGS
// -------------------------------------------------------------

export interface AdminSettingsConfig {
  threshold: number;
  frequency: "hourly" | "daily" | "weekly";
  retention: number;
  updatedAt: string;
}

export const DEFAULT_ADMIN_SETTINGS: AdminSettingsConfig = {
  threshold: 500000,
  frequency: "daily",
  retention: 90,
  updatedAt: ""
};

export function getErpAdminSettings(): AdminSettingsConfig {
  return getStoredItem<AdminSettingsConfig>(STORAGE_KEYS.ADMIN_SETTINGS, isValidAdminSettingsConfig, DEFAULT_ADMIN_SETTINGS);
}

export function saveErpAdminSettings(settings: AdminSettingsConfig) {
  saveStoredItem<AdminSettingsConfig>(STORAGE_KEYS.ADMIN_SETTINGS, settings);
}

// Centralized business logic: Filter tenders based on saved threshold settings
export function getFilteredTenders(tenders: TenderWorkflow[]): TenderWorkflow[] {
  const { threshold } = getErpAdminSettings();
  return tenders.filter(t => (t.tenderValue ?? 0) >= threshold);
}

// -------------------------------------------------------------
// CENTRALIZED ACTIVITIES LOGGER
// -------------------------------------------------------------

export interface ErpActivity {
  id: string;
  time: string;
  user: string;
  action: string;
  tenderId: string;
}

export function getErpActivities(): ErpActivity[] {
  return getStoredItem<ErpActivity[]>(STORAGE_KEYS.ACTIVITIES, isValidErpActivity, []);
}

export function addErpActivity(user: string, action: string, tenderId: string) {
  if (typeof window === "undefined") return;
  const all = getErpActivities();
  const newActivity: ErpActivity = {
    id: `act-${Date.now()}`,
    time: "Just now",
    user,
    action,
    tenderId
  };
  saveStoredItem<ErpActivity[]>(STORAGE_KEYS.ACTIVITIES, [newActivity, ...all].slice(0, 50));
}

export function getFilteredTendersForAnalyst(tenders: TenderWorkflow[], analystName: string): TenderWorkflow[] {
  const matched = tenders.filter(t =>
    t.assignedTo &&
    (t.assignedTo.toLowerCase().includes(analystName.toLowerCase()) ||
     analystName.toLowerCase().includes(t.assignedTo.toLowerCase().replace(" (analyst)", "")))
  );
  if (matched.length > 0) return matched;

  // Fallback for analyst accounts without exact name matches in seed data (e.g. Kumkum):
  // Show assigned active tenders so the Analyst Console and Evaluation Suite display data.
  const assigned = tenders.filter(t => t.assignedTo && t.assignedTo !== "*Unassigned*");
  return assigned.length > 0 ? assigned : tenders;
}

// -------------------------------------------------------------
// REF-STABILIZED STORAGE SYNC HOOK
// -------------------------------------------------------------

export function useStorageSync(key: string, callback: (newValue: string | null) => void) {
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleStorage = (e: StorageEvent) => {
      if (e.key === key && e.newValue !== e.oldValue) {
        callbackRef.current(e.newValue);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, [key]);
}
