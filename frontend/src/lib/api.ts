/*
 * api.ts — API Client layer for TenderSathi.
 * Directly communicates with the FastAPI production backend and propagates errors on connection failures.
 */

// Thrown when the backend couldn't be reached at all (network/connection
// failure) as opposed to reaching it and getting a rejection back — callers
// use this to avoid treating "server isn't up yet" the same as "not authorized".
export class NetworkError extends Error {}

export interface Pagination {
  page: number;
  limit: number;
  total_records: number;
  total_pages: number;
}

export interface Tender {
  tender_id: string;
  state: string;
  department: string;
  title: string;
  publish_date: string;
  closing_date: string;
  opening_date?: string;
  tender_value?: number;
  value_formatted?: string;
  emd?: string;
  status?: string;
  location?: string;
  pdf_link?: string;
  details_link?: string;
  source_website: string;
  scraped_at: string;
  tender_category: string;
  last_updated?: string;
  // Extended detail-page fields
  work_description?: string;
  eligibility?: string;
  contract_type?: string;
  tender_type?: string;
  product_category?: string;
  tender_fee?: string;
  emd_percentage?: string;
  bid_validity_days?: string;
  period_of_work_days?: string;
  pincode?: string;
}

export interface ScraperLog {
  portal_name: string;
  status: string;
  run_time: string;
  records_found: number;
  records_upserted: number;
  failed_rows: number;
  duration_seconds: number;
  error_message?: string | null;
}

export interface AnalyticsOverall {
  total_records: number;
  unique_departments: number;
  total_value_inr: number;
  average_value_inr: number;
  maximum_value_inr: number;
  closing_soon_count: number;
}

export interface Analytics {
  overall: AnalyticsOverall;
  portals_breakdown: Record<string, number>;
  category_distribution: Record<string, number>;
  status_distribution: Record<string, number>;
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

// Local fetch wrapper to automatically attach JWT authorization headers from localStorage
const customFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const headers = new Headers(init?.headers);
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("tendersathi_logged_in_TOKEN");
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }
  return globalThis.fetch(input, { ...init, headers });
};

// Mask global fetch in this file's scope
const fetch = customFetch;

export async function fetchTenders(params: {
  page?: number;
  limit?: number;
  search?: string;
  state?: string;
  category?: string;
  minValue?: number;
  maxValue?: number;
  closingSoon?: boolean;
  sortBy?: string;
  sortOrder?: string;
  includeExpired?: boolean;
}): Promise<{ data: Tender[]; pagination: Pagination }> {
  const queryParts: string[] = [];
  if (params.page !== undefined) queryParts.push(`page=${params.page}`);
  if (params.limit !== undefined) queryParts.push(`limit=${params.limit}`);
  if (params.search) queryParts.push(`search=${encodeURIComponent(params.search)}`);
  if (params.state) queryParts.push(`state=${encodeURIComponent(params.state)}`);
  if (params.category) queryParts.push(`category=${encodeURIComponent(params.category)}`);
  if (params.minValue !== undefined) queryParts.push(`min_value=${params.minValue}`);
  if (params.maxValue !== undefined) queryParts.push(`max_value=${params.maxValue}`);
  if (params.closingSoon !== undefined) queryParts.push(`closing_soon=${params.closingSoon}`);
  if (params.sortBy) queryParts.push(`sort_by=${encodeURIComponent(params.sortBy)}`);
  if (params.sortOrder) queryParts.push(`sort_order=${encodeURIComponent(params.sortOrder)}`);
  const includeExpired = params.includeExpired ?? false;
  queryParts.push(`include_expired=${includeExpired}`);

  const queryString = queryParts.length > 0 ? `?${queryParts.join("&")}` : "";

  const res = await fetch(`${BASE_URL}/tenders${queryString}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Backend API returned error status: ${res.status}`);
  }
  const json = await res.json();
  if (json.success) {
    return {
      data: json.data,
      pagination: json.pagination
    };
  }
  throw new Error(json.message || "Failed to fetch tenders from API");
}

export async function fetchTenderDetails(tenderId: string): Promise<Tender | null> {
  const res = await fetch(`${BASE_URL}/tenders/${encodeURIComponent(tenderId)}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to fetch tender details for ${tenderId}: ${res.status}`);
  }
  const json = await res.json();
  return json.success ? json.data : null;
}

export async function fetchSimilarTenders(tenderId: string): Promise<Tender[]> {
  try {
    const res = await fetch(`${BASE_URL}/tenders/${encodeURIComponent(tenderId)}/similar`, { cache: "no-store" });
    if (!res.ok) return [];
    const json = await res.json();
    return json.success ? (json.data ?? []) : [];
  } catch {
    return [];
  }
}

export async function fetchAnalytics(): Promise<Analytics | null> {
  const res = await fetch(`${BASE_URL}/analytics`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to fetch statistics from backend: ${res.status}`);
  }
  const json = await res.json();
  return json.success ? (json.data as Analytics) : null;
}

export async function fetchScrapers(): Promise<any> {
  const res = await fetch(`${BASE_URL}/scrapers/status`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to fetch scraper status from backend: ${res.status}`);
  }
  const json = await res.json();
  return json.success ? json.data : null;
}

export async function triggerScraper(): Promise<any> {
  const res = await fetch(`${BASE_URL}/scrapers/scrape`, { method: "POST" });
  if (!res.ok) {
    throw new Error(`Failed to trigger scraping pipeline: ${res.status}`);
  }
  const json = await res.json();
  return json.success ? json.data : null;
}

export interface SupportTicket {
  ticket_id: string;
  client_username: string;
  subject: string;
  category: "Billing" | "Technical" | "Compliance" | "General";
  description: string;
  status: "Open" | "Under Review" | "Resolved";
  created_date: string;
  reply?: string;
}

export async function fetchSupportTickets(username?: string): Promise<SupportTicket[]> {
  const query = username ? `?username=${encodeURIComponent(username)}` : "";
  const res = await fetch(`${BASE_URL}/support/tickets${query}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to fetch support tickets: ${res.status}`);
  }
  const json = await res.json();
  return json.success ? (json.data as SupportTicket[]) : [];
}

export async function createSupportTicket(data: {
  client_username: string;
  subject: string;
  category: string;
  description: string;
}): Promise<SupportTicket | null> {
  const res = await fetch(`${BASE_URL}/support/tickets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    throw new Error(`Failed to create support ticket: ${res.status}`);
  }
  const json = await res.json();
  return json.success ? (json.data as SupportTicket) : null;
}

export async function replyToSupportTicket(ticketId: string, reply: string, status: string): Promise<any> {
  const res = await fetch(`${BASE_URL}/support/tickets/${encodeURIComponent(ticketId)}/reply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reply, status }),
  });
  if (!res.ok) {
    throw new Error(`Failed to submit reply to ticket: ${res.status}`);
  }
  const json = await res.json();
  return json.success ? json.data : null;
}

export class OTPRequiredError extends Error {
  email: string;
  constructor(email: string) {
    super("OTP required");
    this.email = email;
  }
}

export async function loginUser(email: string, password: string): Promise<{ access_token: string, user: any }> {
  const formData = new URLSearchParams();
  formData.append("username", email); // OAuth2 expects username field
  formData.append("password", password);

  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: formData.toString()
  });

  if (res.status === 403) {
    const json = await res.json().catch(() => ({}));
    const otpEmail = res.headers.get("X-OTP-Email") || json.email || email;
    throw new OTPRequiredError(otpEmail);
  }

  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.detail || `Login failed: ${res.status}`);
  }
  return res.json();
}

export async function registerUser(
  fullName: string,
  email: string,
  password: string,
  role: string
): Promise<{ message?: string; email?: string; access_token?: string; token_type?: string; user?: any }> {
  const res = await fetch(`${BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ full_name: fullName, email, password, role }),
  });

  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    // Surface Pydantic validation errors clearly
    if (json.detail && Array.isArray(json.detail)) {
      const msg = json.detail.map((e: any) => e.msg).join("; ");
      throw new Error(msg);
    }
    throw new Error(json.detail || `Registration failed: ${res.status}`);
  }
  return res.json();
}

export async function forgotPassword(email: string): Promise<{ message: string; expires_in_seconds: number }> {
  const res = await fetch(`${BASE_URL}/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.detail || `Failed to send reset code: ${res.status}`);
  }
  return res.json();
}

export async function resetPassword(
  email: string,
  otp_code: string,
  new_password: string
): Promise<{ message: string }> {
  const res = await fetch(`${BASE_URL}/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, otp_code, new_password }),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    if (json.detail && Array.isArray(json.detail)) {
      const msg = json.detail.map((e: any) => e.msg).join("; ");
      throw new Error(msg);
    }
    throw new Error(json.detail || `Password reset failed: ${res.status}`);
  }
  return res.json();
}

export async function sendOTP(email: string): Promise<{ message: string, expires_in_seconds: number }> {
  const res = await fetch(`${BASE_URL}/auth/send-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.detail || `Failed to send OTP: ${res.status}`);
  }
  return res.json();
}

export async function verifyOTP(email: string, otp_code: string): Promise<{ access_token: string, token_type: string, user: any }> {
  const res = await fetch(`${BASE_URL}/auth/verify-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, otp_code }),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.detail || `OTP verification failed: ${res.status}`);
  }
  return res.json();
}

export const resendOTP = sendOTP;

export async function verifyUserToken(token: string): Promise<any> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/auth/verify`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`
      }
    });
  } catch (err: any) {
    // The backend wasn't reachable at all (e.g. still booting) — not the
    // same thing as it rejecting the token, so callers shouldn't log out.
    throw new NetworkError(err?.message || "Could not reach the server to verify session.");
  }

  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    const message = json.detail || json.message || `Token verification failed: ${res.status}`;
    throw new Error(message);
  }
  return res.json();
}

export async function fetchSystemMetrics(): Promise<any> {
  const res = await fetch(`${BASE_URL}/analytics/system-metrics`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to fetch system metrics: ${res.status}`);
  const json = await res.json();
  return json.success ? json.data : null;
}

// ---------------------------------------------------------------------------
// ERP CORE
// ---------------------------------------------------------------------------

export async function fetchErpTenders(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/erp/tenders`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function upsertErpTender(tender_id: string, fields: Record<string, any>): Promise<void> {
  await fetch(`${BASE_URL}/erp/tenders`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tender_id, fields }),
  });
}

export async function fetchErpDocs(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/erp/audit-docs`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function createErpDoc(fields: Record<string, any>): Promise<void> {
  await fetch(`${BASE_URL}/erp/audit-docs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
}

export async function updateErpDoc(docId: string, fields: Record<string, any>): Promise<void> {
  await fetch(`${BASE_URL}/erp/audit-docs/${encodeURIComponent(docId)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
}

export async function fetchErpAuditLogs(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/erp/audit-logs`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function createErpAuditLog(fields: Record<string, any>): Promise<void> {
  await fetch(`${BASE_URL}/erp/audit-logs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
}

export async function fetchErpMembers(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/erp/members`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function createErpMember(fields: Record<string, any>): Promise<void> {
  await fetch(`${BASE_URL}/erp/members`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
}

export async function updateErpMember(memberId: string, fields: Record<string, any>): Promise<void> {
  await fetch(`${BASE_URL}/erp/members/${encodeURIComponent(memberId)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
}

export async function deleteErpMember(memberId: string): Promise<void> {
  await fetch(`${BASE_URL}/erp/members/${encodeURIComponent(memberId)}`, { method: "DELETE" });
}

export async function fetchErpNotifications(role?: string): Promise<any[]> {
  try {
    const query = role ? `?role=${encodeURIComponent(role)}` : "";
    const res = await fetch(`${BASE_URL}/erp/notifications${query}`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function createErpNotification(fields: Record<string, any>): Promise<void> {
  await fetch(`${BASE_URL}/erp/notifications`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
}

export async function deleteErpNotification(notifId: string): Promise<void> {
  await fetch(`${BASE_URL}/erp/notifications/${encodeURIComponent(notifId)}`, { method: "DELETE" });
}

export async function fetchErpActivities(limit = 50): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/erp/activities?limit=${limit}`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function createErpActivity(fields: Record<string, any>): Promise<void> {
  await fetch(`${BASE_URL}/erp/activities`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
}

export async function fetchErpAdminSettings(): Promise<any> {
  try {
    const res = await fetch(`${BASE_URL}/erp/admin-settings`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : null;
  } catch { return null; }
}

export async function updateErpAdminSettings(threshold: number, frequency: string, retention: number): Promise<void> {
  await fetch(`${BASE_URL}/erp/admin-settings`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ threshold, frequency, retention }),
  });
}

// ---------------------------------------------------------------------------
// CLIENT REQUESTS
// ---------------------------------------------------------------------------

export async function fetchClientRequests(analystFilter?: string): Promise<any[]> {
  try {
    const query = analystFilter ? `?analyst=${encodeURIComponent(analystFilter)}` : "";
    const res = await fetch(`${BASE_URL}/erp/client-requests${query}`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function createClientRequest(fields: Record<string, any>): Promise<void> {
  await fetch(`${BASE_URL}/erp/client-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
}

export async function replyToClientRequest(requestId: string, answer: string, answered_at: string): Promise<void> {
  await fetch(`${BASE_URL}/erp/client-requests/${encodeURIComponent(requestId)}/reply`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answer, answered_at }),
  });
}

// ---------------------------------------------------------------------------
// PRE-BID QUERIES
// ---------------------------------------------------------------------------

export async function fetchPreBidQueries(analystFilter?: string): Promise<any[]> {
  try {
    const query = analystFilter ? `?analyst=${encodeURIComponent(analystFilter)}` : "";
    const res = await fetch(`${BASE_URL}/erp/prebid-queries${query}`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function createPreBidQuery(fields: Record<string, any>): Promise<void> {
  await fetch(`${BASE_URL}/erp/prebid-queries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
}

// ---------------------------------------------------------------------------
// BILLING
// ---------------------------------------------------------------------------

export async function fetchBillingPlans(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/erp/billing/plans`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function fetchInvoices(username: string): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/erp/billing/invoices?username=${encodeURIComponent(username)}`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function createInvoice(fields: Record<string, any>): Promise<void> {
  await fetch(`${BASE_URL}/erp/billing/invoices`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
}

export async function fetchCurrentPlan(username: string): Promise<string | null> {
  try {
    const res = await fetch(`${BASE_URL}/erp/billing/current-plan?username=${encodeURIComponent(username)}`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data?.plan_name : null;
  } catch { return null; }
}

export async function updateCurrentPlan(username: string, plan_name: string): Promise<void> {
  await fetch(`${BASE_URL}/erp/billing/current-plan`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, plan_name }),
  });
}

// ---------------------------------------------------------------------------
// COMPANY PROFILE
// ---------------------------------------------------------------------------

export async function fetchCompanyProfile(username: string): Promise<any | null> {
  try {
    const res = await fetch(`${BASE_URL}/erp/profile?username=${encodeURIComponent(username)}`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : null;
  } catch { return null; }
}

export async function upsertCompanyProfile(username: string, profile_json: string): Promise<void> {
  await fetch(`${BASE_URL}/erp/profile`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, profile_json }),
  });
}

// ---------------------------------------------------------------------------
// COMPETITORS
// ---------------------------------------------------------------------------

export async function fetchCompetitors(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/erp/competitors`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

// ---------------------------------------------------------------------------
// CALENDAR EVENTS
// ---------------------------------------------------------------------------

export async function fetchErpCalendarEvents(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/erp/calendar-events`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function createErpCalendarEvent(fields: Record<string, any>): Promise<void> {
  await fetch(`${BASE_URL}/erp/calendar-events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
}

// ---------------------------------------------------------------------------
// ERP BIDS
// ---------------------------------------------------------------------------

export async function fetchErpBids(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/erp/bids`, { cache: "no-store" });
    if (!res.ok) return [];
    const json = await res.json();
    if (!json.success || !Array.isArray(json.data)) return [];
    return json.data.map((item: any) => ({
      id: item.id,
      tender_id: item.tender_id,
      tenderId: item.tender_id,
      user_id: item.user_id,
      title: item.title,
      department: item.department,
      value: item.value,
      deadline: item.deadline,
      daysLeft: item.days_left ?? item.daysLeft ?? 0,
      days_left: item.days_left ?? item.daysLeft ?? 0,
      category: item.category,
      state: item.state,
      stage: item.stage,
      matchScore: item.match_score ?? item.matchScore ?? 75,
      match_score: item.match_score ?? item.matchScore ?? 75,
      submittedOn: item.submitted_on ?? item.submittedOn ?? new Date().toISOString().split("T")[0],
      submitted_on: item.submitted_on ?? item.submittedOn ?? new Date().toISOString().split("T")[0],
    }));
  } catch {
    return [];
  }
}

export async function createErpBid(payload: { tender_id: string; stage?: string; match_score?: number }): Promise<any> {
  const res = await fetch(`${BASE_URL}/erp/bids`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.detail || json.message || `Failed to create bid (${res.status})`);
  }
  const item = json.data;
  return {
    id: item.id,
    tender_id: item.tender_id,
    tenderId: item.tender_id,
    user_id: item.user_id,
    title: item.title,
    department: item.department,
    value: item.value,
    deadline: item.deadline,
    daysLeft: item.days_left ?? item.daysLeft ?? 0,
    days_left: item.days_left ?? item.daysLeft ?? 0,
    category: item.category,
    state: item.state,
    stage: item.stage === "under_review" ? "review" : item.stage,
    matchScore: item.match_score ?? item.matchScore ?? 75,
    match_score: item.match_score ?? item.matchScore ?? 75,
    submittedOn: item.submitted_on ?? item.submittedOn ?? new Date().toISOString().split("T")[0],
    submitted_on: item.submitted_on ?? item.submittedOn ?? new Date().toISOString().split("T")[0],
  };
}

export async function updateErpBidStage(bidId: string, stage: string): Promise<any> {
  const res = await fetch(`${BASE_URL}/erp/bids/${encodeURIComponent(bidId)}/stage`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.detail || json.message || `Failed to update stage (${res.status})`);
  }
  const item = json.data;
  return {
    id: item.id,
    tender_id: item.tender_id,
    tenderId: item.tender_id,
    user_id: item.user_id,
    title: item.title,
    department: item.department,
    value: item.value,
    deadline: item.deadline,
    daysLeft: item.days_left ?? item.daysLeft ?? 0,
    days_left: item.days_left ?? item.daysLeft ?? 0,
    category: item.category,
    state: item.state,
    stage: item.stage === "under_review" ? "review" : item.stage,
    matchScore: item.match_score ?? item.matchScore ?? 75,
    match_score: item.match_score ?? item.matchScore ?? 75,
    submittedOn: item.submitted_on ?? item.submittedOn ?? new Date().toISOString().split("T")[0],
    submitted_on: item.submitted_on ?? item.submittedOn ?? new Date().toISOString().split("T")[0],
  };
}


// ---------------------------------------------------------------------------
// USERS
// ---------------------------------------------------------------------------

export async function fetchAllUsers(token: string): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/auth/users`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function updateUserStatus(userId: number, is_verified: boolean, token: string): Promise<void> {
  await fetch(`${BASE_URL}/auth/users/${userId}/status`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ is_verified }),
  });
}

export async function logoutUser(token: string): Promise<void> {
  await fetch(`${BASE_URL}/auth/logout`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => {});
}

// ---------------------------------------------------------------------------
// ANALYTICS
// ---------------------------------------------------------------------------

export async function fetchRevenueByMonth(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/analytics/revenue`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function fetchCrawlRateByDay(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/analytics/crawl-rate`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function recordLoginEvent(username: string, duration_minutes = 0): Promise<void> {
  try {
    await fetch(`${BASE_URL}/analytics/login-event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, duration_minutes }),
    });
  } catch { /* non-critical, fail silently */ }
}

// ---------------------------------------------------------------------------
// CMS
// ---------------------------------------------------------------------------

export async function fetchCmsFeatures(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/cms/features`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function fetchCmsRoles(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/cms/roles`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function fetchCmsWorkflowSteps(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/cms/workflow-steps`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export async function fetchCmsDashboardPreview(): Promise<any | null> {
  try {
    const res = await fetch(`${BASE_URL}/cms/dashboard-preview`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : null;
  } catch { return null; }
}

export async function fetchCmsCompanyLogos(): Promise<any[]> {
  try {
    const res = await fetch(`${BASE_URL}/cms/company-logos`, { cache: "no-store" });
    const json = await res.json();
    return json.success ? json.data : [];
  } catch { return []; }
}

export interface ChatMessage {
  sender: "user" | "ai";
  text: string;
}

export async function fetchAiChat(messages: ChatMessage[]): Promise<string> {
  try {
    const res = await customFetch(`${BASE_URL}/ai/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages })
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.detail || "Failed to query AI Copilot.");
    }
    const json = await res.json();
    return json.reply;
  } catch (error: any) {
    console.error("AI Chat Error:", error);
    throw error;
  }
}
