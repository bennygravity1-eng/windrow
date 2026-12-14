import type { Currency, SceneRevision, UnitSystem } from "@/lib/scene";

export interface SessionUser {
  id: string;
  email: string | null;
  displayName: string | null;
  isGuest: boolean;
  createdAt: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  currency: Currency;
  unit: UnitSystem;
  status: string;
  updatedAt: string;
  createdAt: string;
  archivedAt: string | null;
  revisionCount: number;
}

export interface ServerVersion {
  id: string;
  name: string;
  savedAt: string;
  revision: SceneRevision;
}

export interface ProjectStateResponse {
  project: ProjectSummary;
  revision: SceneRevision;
  versions: ServerVersion[];
  user?: SessionUser;
  projects?: ProjectSummary[];
}

export interface UploadJobEvent {
  sequence: number;
  stage: string;
  message: string;
  createdAt: string;
}

export interface UploadJob {
  id: string;
  operation: string;
  status: string;
  result: Record<string, unknown> | null;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
  events: UploadJobEvent[];
}

export interface UploadImportState {
  status: "running" | "succeeded" | "failed";
  revisionId: string | null;
  error: string | null;
  stats: PlanImportStats | null;
  updatedAt: string;
}

export interface UploadRecord {
  id: string;
  filename: string;
  mime: string;
  sizeBytes: number;
  pageCount: number | null;
  status: string;
  createdAt: string;
  job: UploadJob | null;
  import: UploadImportState | null;
}

export interface PlanImportStats {
  levels: number;
  walls: number;
  openings: number;
  slabs: number;
  confidence: number;
  scaleMmPerUnit: number;
  sourceKind?: "floor-plan" | "elevations" | "photos" | "mixed" | "unreadable";
}

export interface PlanImportPage {
  page: number;
  dataUrl: string;
}

export interface PlanImportResult {
  cached: boolean;
  revisionId: string;
  projectName: string;
  stats: PlanImportStats;
  warnings: string[];
  model: string;
  provider: string | null;
  costUsd: number;
}

interface ErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function toError(status: number, body: unknown): ApiError {
  const error = (body as ErrorBody | null)?.error;
  return new ApiError(
    status,
    error?.code ?? "request_failed",
    error?.message ?? "The request could not be completed.",
    error?.details,
  );
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      credentials: "same-origin",
      headers: {
        ...(init.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(0, "network_error", "The server could not be reached. Your changes stay on this device.");
  }

  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  if (!response.ok) throw toError(response.status, body);
  return body as T;
}

export function bootstrapSession(projectId?: string): Promise<ProjectStateResponse> {
  return request<ProjectStateResponse>("/api/session", {
    method: "POST",
    body: JSON.stringify(projectId ? { projectId } : {}),
  });
}

export function fetchProject(projectId: string): Promise<ProjectStateResponse> {
  return request<ProjectStateResponse>(`/api/projects/${encodeURIComponent(projectId)}`);
}

export function listProjects(): Promise<{ projects: ProjectSummary[] }> {
  return request<{ projects: ProjectSummary[] }>("/api/projects");
}

export function createProject(name?: string): Promise<ProjectStateResponse> {
  return request<ProjectStateResponse>("/api/projects", {
    method: "POST",
    body: JSON.stringify(name ? { name } : {}),
  });
}

export function renameProjectApi(projectId: string, name: string): Promise<ProjectStateResponse> {
  return request<ProjectStateResponse>(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });
}

export function updateProjectSettingsApi(
  projectId: string,
  input: { currency?: "CAD" | "USD"; unit?: "imperial" | "metric" },
): Promise<ProjectStateResponse> {
  return request<ProjectStateResponse>(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function archiveProjectApi(projectId: string): Promise<ProjectStateResponse> {
  return request<ProjectStateResponse>(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: "PATCH",
    body: JSON.stringify({ archived: true }),
  });
}

export function saveRevisionApi(
  projectId: string,
  input: { baseRevisionId: string; revision: SceneRevision; source?: "edit" | "undo" | "redo" | "restore" | "confirm" },
): Promise<{ revision: SceneRevision; savedAt: string }> {
  return request<{ revision: SceneRevision; savedAt: string }>(`/api/projects/${encodeURIComponent(projectId)}/revisions`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function saveVersionApi(
  projectId: string,
  input: { name: string; revisionId: string },
): Promise<{ version: ServerVersion }> {
  return request<{ version: ServerVersion }>(`/api/projects/${encodeURIComponent(projectId)}/versions`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function restoreVersionApi(projectId: string, versionId: string): Promise<ProjectStateResponse> {
  return request<ProjectStateResponse>(
    `/api/projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(versionId)}/restore`,
    { method: "POST" },
  );
}

export function listUploads(projectId: string): Promise<{ uploads: UploadRecord[] }> {
  return request<{ uploads: UploadRecord[] }>(`/api/projects/${encodeURIComponent(projectId)}/uploads`);
}

export function uploadFile(
  projectId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<{ upload: UploadRecord; job: UploadJob }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/projects/${encodeURIComponent(projectId)}/uploads`);
    xhr.withCredentials = true;
    xhr.responseType = "json";
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new ApiError(0, "network_error", "The upload could not reach the server."));
    xhr.onload = () => {
      const body = xhr.response as { upload?: UploadRecord; job?: UploadJob } & ErrorBody;
      if (xhr.status >= 200 && xhr.status < 300 && body?.upload && body.job) {
        resolve({ upload: body.upload, job: body.job });
        return;
      }
      reject(toError(xhr.status, body));
    };
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}

export function importPlan(
  projectId: string,
  uploadId: string,
  input: { baseRevisionId: string; images: PlanImportPage[] },
): Promise<{ import: PlanImportResult }> {
  return request<{ import: PlanImportResult }>(
    `/api/projects/${encodeURIComponent(projectId)}/uploads/${encodeURIComponent(uploadId)}/import`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export interface RealisticPhotoResult {
  dataUrl: string;
  model: string;
  provider: string | null;
  costUsd: number;
}

export function createRealisticPhoto(
  projectId: string,
  input: {
    imageDataUrl: string;
    view: "outside" | "inside";
    landscape: "courtyard" | "woodland" | "meadow" | "minimal";
    timeOfDay: "morning" | "midday" | "golden" | "night";
    width: number;
    height: number;
  },
): Promise<{ photo: RealisticPhotoResult }> {
  return request<{ photo: RealisticPhotoResult }>(`/api/projects/${encodeURIComponent(projectId)}/render`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function requestMagicLink(email: string): Promise<{
  ok: boolean;
  expiresAt: string;
  devLink?: string;
  delivery: "email" | "development_link";
}> {
  return request("/api/auth/magic-link", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function logoutApi(): Promise<{ ok: boolean }> {
  return request("/api/auth/logout", { method: "POST" });
}
