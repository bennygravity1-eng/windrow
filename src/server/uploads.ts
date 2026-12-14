import { createHash } from "node:crypto";
import { PDFDocument } from "pdf-lib";
import type { Db } from "@/server/db";
import { jsonParse, newId, nowIso } from "@/server/db";
import { ApiError } from "@/server/http";
import { getAuthorizedProject } from "@/server/projects";
import { putObject } from "@/server/storage";
import type { SceneImportSourceKind } from "@/lib/scene";

export const MAX_FILES_PER_PROJECT = 20;
export const MAX_PROJECT_BYTES = 100 * 1024 * 1024;
export const MAX_PDF_PAGES = 30;

export type DetectedFileType = "pdf" | "png" | "jpeg";

export interface JobEventDto {
  sequence: number;
  stage: string;
  message: string;
  createdAt: string;
}

export interface JobDto {
  id: string;
  operation: string;
  status: string;
  result: Record<string, unknown> | null;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
  events: JobEventDto[];
}

export interface UploadImportDto {
  status: "running" | "succeeded" | "failed";
  revisionId: string | null;
  error: string | null;
  stats: PlanImportStats | null;
  updatedAt: string;
}

export interface UploadDto {
  id: string;
  filename: string;
  mime: string;
  sizeBytes: number;
  pageCount: number | null;
  status: string;
  createdAt: string;
  job: JobDto | null;
  import: UploadImportDto | null;
}

export interface PlanImportStats {
  levels: number;
  walls: number;
  openings: number;
  slabs: number;
  confidence: number;
  scaleMmPerUnit: number;
  /** Present on newer imports; older cached results omit it. */
  sourceKind?: SceneImportSourceKind;
}

export interface UploadRow {
  id: string;
  project_id: string;
  original_name: string;
  mime: string;
  size_bytes: number;
  sha256: string;
  storage_key: string;
  page_count: number | null;
  status: string;
  created_at: string;
}

interface JobRow {
  id: string;
  project_id: string;
  upload_id: string | null;
  operation: string;
  status: string;
  idempotency_key: string;
  payload_json: string | null;
  result_json: string | null;
  error: string | null;
  attempts: number;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export function detectFileType(bytes: Uint8Array): DetectedFileType | null {
  if (bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) {
    return "pdf";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }
  return null;
}

export function mimeForType(type: DetectedFileType): string {
  if (type === "pdf") return "application/pdf";
  if (type === "png") return "image/png";
  return "image/jpeg";
}

export function extensionForType(type: DetectedFileType): string {
  return type === "jpeg" ? ".jpg" : `.${type}`;
}

export function sanitizeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "upload";
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return (cleaned || "upload").slice(0, 180);
}

export async function countPdfPages(bytes: Uint8Array): Promise<number> {
  try {
    const document = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    return document.getPageCount();
  } catch {
    throw new ApiError(422, "unreadable_pdf", "That PDF could not be read. Try exporting a fresh copy.");
  }
}

function jobDto(db: Db, job: JobRow): JobDto {
  const events = db
    .prepare("SELECT sequence, stage, message, created_at FROM job_events WHERE job_id = ? ORDER BY sequence")
    .all(job.id) as unknown as Array<{ sequence: number; stage: string; message: string; created_at: string }>;
  return {
    id: job.id,
    operation: job.operation,
    status: job.status,
    result: jsonParse<Record<string, unknown> | null>(job.result_json, null),
    error: job.error,
    createdAt: job.created_at,
    finishedAt: job.finished_at,
    events: events.map((event) => ({
      sequence: event.sequence,
      stage: event.stage,
      message: event.message,
      createdAt: event.created_at,
    })),
  };
}

function uploadDto(db: Db, upload: UploadRow): UploadDto {
  const job = db
    .prepare("SELECT * FROM jobs WHERE upload_id = ? AND operation = 'upload.intake' ORDER BY created_at DESC LIMIT 1")
    .get(upload.id) as JobRow | undefined;
  const importJob = db
    .prepare("SELECT * FROM jobs WHERE upload_id = ? AND operation = 'plan.import' ORDER BY created_at DESC LIMIT 1")
    .get(upload.id) as JobRow | undefined;
  const importResult = importJob ? jsonParse<Record<string, unknown> | null>(importJob.result_json, null) : null;
  const importStatus =
    importJob?.status === "succeeded" || importJob?.status === "failed" || importJob?.status === "running"
      ? importJob.status
      : null;
  return {
    id: upload.id,
    filename: upload.original_name,
    mime: upload.mime,
    sizeBytes: upload.size_bytes,
    pageCount: upload.page_count,
    status: upload.status,
    createdAt: upload.created_at,
    job: job ? jobDto(db, job) : null,
    import:
      importJob && importStatus
        ? {
            status: importStatus,
            revisionId: typeof importResult?.revisionId === "string" ? importResult.revisionId : null,
            error: importJob.error,
            stats:
              importResult?.stats && typeof importResult.stats === "object"
                ? (importResult.stats as PlanImportStats)
                : null,
            updatedAt: importJob.finished_at ?? importJob.started_at ?? importJob.created_at,
          }
        : null,
  };
}

export function listUploads(db: Db, userId: string, projectId: string): UploadDto[] {
  const project = getAuthorizedProject(db, userId, projectId);
  const rows = db
    .prepare("SELECT * FROM uploads WHERE project_id = ? ORDER BY created_at DESC")
    .all(project.id) as unknown as UploadRow[];
  return rows.map((row) => uploadDto(db, row));
}

export function getProjectUpload(db: Db, projectId: string, uploadId: string): UploadRow {
  const row = db
    .prepare("SELECT * FROM uploads WHERE id = ? AND project_id = ?")
    .get(uploadId, projectId) as UploadRow | undefined;
  if (!row) throw new ApiError(404, "upload_not_found", "That uploaded file was not found in this project.");
  return row;
}

export function getJob(db: Db, userId: string, jobId: string): JobDto {
  const row = db
    .prepare(
      `SELECT j.* FROM jobs j JOIN projects p ON p.id = j.project_id
       WHERE j.id = ? AND (p.owner_id = ? OR EXISTS (
         SELECT 1 FROM project_members m WHERE m.project_id = p.id AND m.user_id = ?
       ))`,
    )
    .get(jobId, userId, userId) as JobRow | undefined;
  if (!row) throw new ApiError(404, "job_not_found", "Job not found.");
  return jobDto(db, row);
}

export async function storeUpload(
  db: Db,
  userId: string,
  projectId: string,
  file: File,
): Promise<{ upload: UploadDto; job: JobDto }> {
  const project = getAuthorizedProject(db, userId, projectId);
  const limits = db
    .prepare("SELECT COUNT(*) AS count, COALESCE(SUM(size_bytes), 0) AS bytes FROM uploads WHERE project_id = ?")
    .get(project.id) as { count: number; bytes: number };
  if (Number(limits.count) >= MAX_FILES_PER_PROJECT) {
    throw new ApiError(422, "file_limit", `This project already has ${MAX_FILES_PER_PROJECT} files. Remove one before adding another.`);
  }
  if (Number(limits.bytes) + file.size > MAX_PROJECT_BYTES) {
    throw new ApiError(422, "storage_limit", "This project has reached the 100 MB upload limit.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectFileType(bytes);
  if (!detected) {
    throw new ApiError(422, "unsupported_file", "Only PDF, PNG, and JPG files with valid signatures are accepted.");
  }
  if (file.size > MAX_PROJECT_BYTES) {
    throw new ApiError(422, "file_too_large", "Each file must be 100 MB or smaller.");
  }

  const pageCount = detected === "pdf" ? await countPdfPages(bytes) : null;
  if (pageCount !== null && pageCount > MAX_PDF_PAGES) {
    throw new ApiError(422, "page_limit", `PDFs are limited to ${MAX_PDF_PAGES} pages. Split the plan set and upload the relevant sheets.`);
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const mime = mimeForType(detected);
  const filename = sanitizeFilename(file.name);
  const storageKey = `uploads/${project.id}/${sha256}${extensionForType(detected)}`;

  const duplicate = db
    .prepare("SELECT * FROM uploads WHERE project_id = ? AND sha256 = ?")
    .get(project.id, sha256) as UploadRow | undefined;
  if (duplicate) {
    const existingJob = db
      .prepare("SELECT * FROM jobs WHERE upload_id = ? ORDER BY created_at DESC LIMIT 1")
      .get(duplicate.id) as JobRow | undefined;
    return {
      upload: uploadDto(db, duplicate),
      job: existingJob
        ? jobDto(db, existingJob)
        : {
            id: "",
            operation: "upload.intake",
            status: "succeeded",
            result: { duplicate: true },
            error: null,
            createdAt: duplicate.created_at,
            finishedAt: duplicate.created_at,
            events: [],
          },
    };
  }

  await putObject(storageKey, bytes);

  const uploadId = newId();
  const jobId = newId();
  const timestamp = nowIso();
  const result = {
    sha256,
    mime,
    sizeBytes: file.size,
    pageCount,
    analysis: "ready_for_import",
    note: "The original is stored privately. The plan reader will build the draft from the page images.",
  };

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      `INSERT INTO uploads (id, project_id, original_name, mime, size_bytes, sha256, storage_key, page_count, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'stored', ?)`,
    ).run(uploadId, project.id, filename, mime, file.size, sha256, storageKey, pageCount, timestamp);

    db.prepare(
      `INSERT INTO jobs (id, project_id, upload_id, operation, status, idempotency_key, payload_json, result_json, error, attempts, created_at, started_at, finished_at)
       VALUES (?, ?, ?, 'upload.intake', 'succeeded', ?, ?, ?, NULL, 1, ?, ?, ?)`,
    ).run(
      jobId,
      project.id,
      uploadId,
      `intake:${sha256}`,
      JSON.stringify({ sha256, sizeBytes: file.size, mime }),
      JSON.stringify(result),
      timestamp,
      timestamp,
      timestamp,
    );

    const events = [
      ["received", "Original file received."],
      ["verified", "File signature and SHA-256 verified."],
      ["stored", "Stored in private local object storage."],
      ["analysis_ready", "Ready for the AI plan reader."],
    ] as const;
    const insertEvent = db.prepare(
      "INSERT INTO job_events (job_id, sequence, stage, message, created_at) VALUES (?, ?, ?, ?, ?)",
    );
    events.forEach(([stage, message], index) => insertEvent.run(jobId, index + 1, stage, message, timestamp));

    db.prepare(
      `INSERT INTO cost_entries (id, project_id, job_id, provider, model, unit_type, units, estimated_micros, currency, created_at)
       VALUES (?, ?, ?, 'local', NULL, 'bytes', ?, 0, 'USD', ?)`,
    ).run(newId(), project.id, jobId, file.size, timestamp);

    db.prepare("UPDATE projects SET updated_at = ? WHERE id = ?").run(timestamp, project.id);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  const upload = db.prepare("SELECT * FROM uploads WHERE id = ?").get(uploadId) as unknown as UploadRow;
  const job = db.prepare("SELECT * FROM jobs WHERE id = ?").get(jobId) as unknown as JobRow;
  return { upload: uploadDto(db, upload), job: jobDto(db, job) };
}
