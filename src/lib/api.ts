import type { Permit, Person, Settings } from "./ptw/types";

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
  deletedCount?: number;
}

export interface LotoRecordDto {
  id: string;
  permitId: string;
  equipmentId: string;
  lockType: string;
  tagNumber: string;
  appliedBy: string;
  appliedAt: string;
  removedBy: string | null;
  removedAt: string | null;
  status: "active" | "released";
  panelOrValve?: string;
  energySources?: string[];
  isolationMethod?: string;
  zeroEnergyVerified?: boolean;
  releaseNote?: string;
  hseReleaseBy?: string;
}

export interface NotificationDto {
  id: string;
  permitId: string | null;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface HealthDto {
  ok: boolean;
  status: string;
  basePath: string;
  counts: {
    workPermits: number;
    lotoRecords: number;
    personnel: number;
    notifications: number;
    settings: number;
  };
  timestamp: string;
}

export function getApiBaseUrl(): string {
  const base =
    typeof import.meta !== "undefined" && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : "/";
  if (!base || base === "/") return "";
  return base.replace(/\/+$/, "");
}

export function apiUrl(endpoint: string): string {
  const base = getApiBaseUrl();
  const normalizedEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return `${base}${normalizedEndpoint}`;
}

export async function apiRequest<T>(endpoint: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers || {});
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(apiUrl(endpoint), {
    ...init,
    headers,
  });

  const payload = (await response.json().catch(() => ({}))) as ApiResponse<T> &
    Record<string, unknown>;
  if (!response.ok || payload.ok === false) {
    throw new Error(payload.error || `خطا در ارتباط با سرور (${response.status})`);
  }

  if ("data" in payload && payload.data !== undefined) {
    return payload.data as T;
  }
  return payload as unknown as T;
}

// Health
export function fetchHealthApi() {
  return apiRequest<HealthDto>("/api/health");
}

// Work Permits
export function fetchWorkPermitsApi() {
  return apiRequest<Permit[]>("/api/work-permits");
}

export function fetchWorkPermitByIdApi(id: string) {
  return apiRequest<Permit>(`/api/work-permits/${encodeURIComponent(id)}`);
}

export function createWorkPermitApi(permit: Permit) {
  return apiRequest<Permit>("/api/work-permits", {
    method: "POST",
    body: JSON.stringify(permit),
  });
}

export function updateWorkPermitApi(id: string, permit: Partial<Permit>) {
  return apiRequest<Permit>(`/api/work-permits/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(permit),
  });
}

export function deleteWorkPermitApi(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/work-permits/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function bulkDeleteWorkPermitsApi(ids: string[]) {
  return apiRequest<{ ok: boolean; deletedCount: number }>("/api/work-permits/bulk-delete", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

export function resetWorkPermitsApi() {
  return apiRequest<{
    workPermits: Permit[];
    lotoRecords: LotoRecordDto[];
    personnel: Person[];
    settings: Settings;
    notifications: NotificationDto[];
  }>("/api/work-permits/reset", {
    method: "POST",
  });
}

export function getWorkPermitsExportUrl(): string {
  return apiUrl("/api/work-permits/export");
}

// LOTO Records
export function fetchLotoRecordsApi() {
  return apiRequest<LotoRecordDto[]>("/api/loto-records");
}

export function createLotoRecordApi(record: Partial<LotoRecordDto>) {
  return apiRequest<LotoRecordDto>("/api/loto-records", {
    method: "POST",
    body: JSON.stringify(record),
  });
}

export function updateLotoRecordApi(id: string, record: Partial<LotoRecordDto>) {
  return apiRequest<LotoRecordDto>(`/api/loto-records/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(record),
  });
}

export function deleteLotoRecordApi(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/loto-records/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// Personnel
export function fetchPersonnelApi() {
  return apiRequest<Person[]>("/api/personnel");
}

export function createPersonnelApi(person: Partial<Person>) {
  return apiRequest<Person>("/api/personnel", {
    method: "POST",
    body: JSON.stringify(person),
  });
}

export function syncPersonnelApi(people: Person[]) {
  return apiRequest<Person[]>("/api/personnel", {
    method: "PUT",
    body: JSON.stringify(people),
  });
}

// Settings
export function fetchSettingsApi() {
  return apiRequest<Settings & { settingsUpdatedAt?: string }>("/api/settings");
}

export function updateSettingsApi(settings: Partial<Settings>) {
  return apiRequest<Settings & { settingsUpdatedAt?: string }>("/api/settings", {
    method: "PUT",
    body: JSON.stringify(settings),
  });
}

// Notifications
export function fetchNotificationsApi() {
  return apiRequest<NotificationDto[]>("/api/notifications");
}

export function createNotificationApi(notification: {
  permitId?: string | null;
  title: string;
  message: string;
}) {
  return apiRequest<NotificationDto>("/api/notifications", {
    method: "POST",
    body: JSON.stringify(notification),
  });
}

export function markNotificationAsReadApi(id: string) {
  return apiRequest<NotificationDto>(`/api/notifications/${encodeURIComponent(id)}/read`, {
    method: "PATCH",
  });
}
