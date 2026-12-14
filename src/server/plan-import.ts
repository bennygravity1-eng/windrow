import { newId, nowIso, jsonParse, withTransaction } from "@/server/db";
import type { Db } from "@/server/db";
import { ApiError } from "@/server/http";
import { readFloorPlan } from "@/server/ai/plan-reader";
import { buildSceneFromPlanRead } from "@/server/ai/plan-scene";
import { getAuthorizedProject } from "@/server/projects";
import { getProjectUpload } from "@/server/uploads";
import type { PlanImageInput } from "@/server/ai/openrouter";
import type { PlanImportStats } from "@/server/uploads";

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

interface ImportJobRow {
  id: string;
  status: string;
  result_json: string | null;
  error: string | null;
  attempts: number;
  started_at: string | null;
}

const IMPORT_OPERATION = "plan.import";
const STALE_RUNNING_MS = 6 * 60 * 1000;

function addJobEvent(db: Db, jobId: string, stage: string, message: string, timestamp: string): void {
  const row = db.prepare("SELECT COALESCE(MAX(sequence), 0) AS sequence FROM job_events WHERE job_id = ?").get(jobId) as {
    sequence: number;
  };
  db.prepare("INSERT INTO job_events (job_id, sequence, stage, message, created_at) VALUES (?, ?, ?, ?, ?)").run(
    jobId,
    Number(row.sequence) + 1,
    stage,
    message,
    timestamp,
  );
}

function cachedResult(job: ImportJobRow): PlanImportResult | null {
  const stored = jsonParse<Partial<PlanImportResult> | null>(job.result_json, null);
  if (!stored || typeof stored.revisionId !== "string" || !stored.stats) return null;
  return {
    cached: true,
    revisionId: stored.revisionId,
    projectName: typeof stored.projectName === "string" ? stored.projectName : "Imported house",
    stats: stored.stats,
    warnings: Array.isArray(stored.warnings) ? stored.warnings : [],
    model: typeof stored.model === "string" ? stored.model : "",
    provider: typeof stored.provider === "string" ? stored.provider : null,
    costUsd: typeof stored.costUsd === "number" ? stored.costUsd : 0,
  };
}

function prepareJob(
  db: Db,
  projectId: string,
  uploadId: string,
  images: PlanImageInput[],
): { jobId: string; cached: PlanImportResult | null } {
  const idempotencyKey = `plan-import-v1:${uploadId}`;
  return withTransaction(db, () => {
    const existing = db
      .prepare("SELECT * FROM jobs WHERE project_id = ? AND operation = ? AND idempotency_key = ?")
      .get(projectId, IMPORT_OPERATION, idempotencyKey) as ImportJobRow | undefined;
    const timestamp = nowIso();

    if (existing?.status === "succeeded") {
      const cached = cachedResult(existing);
      if (cached) return { jobId: existing.id, cached };
    }

    if (existing?.status === "running" && existing.started_at) {
      const started = Date.parse(existing.started_at);
      if (Number.isFinite(started) && Date.now() - started < STALE_RUNNING_MS) {
        throw new ApiError(
          409,
          "import_in_progress",
          "This plan is already being read. Give it a moment, then check the result.",
        );
      }
    }

    if (existing) {
      db.prepare(
        `UPDATE jobs SET status = 'running', payload_json = ?, error = NULL, attempts = attempts + 1,
           started_at = ?, finished_at = NULL WHERE id = ?`,
      ).run(
        JSON.stringify({ images: images.length, pages: images.map((image) => image.page) }),
        timestamp,
        existing.id,
      );
      addJobEvent(
        db,
        existing.id,
        "retry",
        "Reading the plan pages again.",
        timestamp,
      );
      return { jobId: existing.id, cached: null };
    }

    const jobId = newId();
    db.prepare(
      `INSERT INTO jobs (id, project_id, upload_id, operation, status, idempotency_key, payload_json, result_json, error, attempts, created_at, started_at, finished_at)
       VALUES (?, ?, ?, ?, 'running', ?, ?, NULL, NULL, 1, ?, ?, NULL)`,
    ).run(
      jobId,
      projectId,
      uploadId,
      IMPORT_OPERATION,
      idempotencyKey,
      JSON.stringify({ images: images.length, pages: images.map((image) => image.page) }),
      timestamp,
      timestamp,
    );
    addJobEvent(db, jobId, "reading", "Reading the uploaded drawing pages.", timestamp);
    return { jobId, cached: null };
  });
}

function failJob(db: Db, jobId: string, error: unknown): void {
  const timestamp = nowIso();
  const message =
    error instanceof ApiError
      ? error.message
      : "The AI plan reader had a problem. Your file is saved and your design is unchanged; try again.";
  try {
    db.prepare("UPDATE jobs SET status = 'failed', error = ?, finished_at = ? WHERE id = ?").run(message, timestamp, jobId);
    addJobEvent(db, jobId, "failed", message, timestamp);
  } catch (updateError) {
    console.error("Could not record plan import failure:", updateError);
  }
}

function finishJob(db: Db, jobId: string, result: PlanImportResult, createdAt: string): void {
  db.prepare(
    `UPDATE jobs SET status = 'succeeded', result_json = ?, error = NULL, finished_at = ? WHERE id = ?`,
  ).run(JSON.stringify(result), createdAt, jobId);
  addJobEvent(
    db,
    jobId,
    "read",
    result.stats.sourceKind === "elevations" || result.stats.sourceKind === "photos"
      ? "No floor plan was visible; exterior walls and openings were estimated."
      : "Floor plan walls and openings were read.",
    createdAt,
  );
  addJobEvent(
    db,
    jobId,
    "draft_ready",
    `${result.stats.walls} walls and ${result.stats.openings} openings are ready to review.`,
    createdAt,
  );
}

function recordCost(
  db: Db,
  input: {
    projectId: string;
    jobId: string;
    provider: string | null;
    model: string;
    totalTokens: number;
    costUsd: number;
    createdAt: string;
  },
): void {
  db.prepare(
    `INSERT INTO cost_entries (id, project_id, job_id, provider, model, unit_type, units, estimated_micros, currency, created_at)
     VALUES (?, ?, ?, ?, ?, 'tokens', ?, ?, 'USD', ?)`,
  ).run(
    newId(),
    input.projectId,
    input.jobId,
    input.provider || "openrouter",
    input.model,
    input.totalTokens,
    Math.round(Math.max(0, input.costUsd) * 1_000_000),
    input.createdAt,
  );
}

export async function importPlanFromImages(input: {
  db: Db;
  userId: string;
  requestUrl: string;
  projectId: string;
  uploadId: string;
  baseRevisionId: string;
  images: PlanImageInput[];
}): Promise<PlanImportResult> {
  const { db, userId, projectId, uploadId, baseRevisionId, images } = input;
  const project = getAuthorizedProject(db, userId, projectId);
  const upload = getProjectUpload(db, projectId, uploadId);
  if (!images.length) {
    throw new ApiError(422, "no_plan_images", "No plan pages were sent to the reader.");
  }
  if (images.length > 8) {
    throw new ApiError(422, "too_many_pages", "Send up to 8 plan pages at a time.");
  }

  const { jobId, cached } = prepareJob(db, project.id, upload.id, images);
  if (cached) return cached;

  if (!project.current_revision_id || baseRevisionId !== project.current_revision_id) {
    failJob(db, jobId, new ApiError(409, "stale_revision", "The design changed before the plan import started."));
    throw new ApiError(409, "stale_revision", "Another edit was saved first. Reload the latest design, then import again.", {
      currentRevisionId: project.current_revision_id,
    });
  }

  try {
    const readResult = await readFloorPlan({
      requestUrl: input.requestUrl,
      filename: upload.original_name,
      images,
    });

    const createdAt = nowIso();
    recordCost(db, {
      projectId: project.id,
      jobId,
      provider: readResult.provider,
      model: readResult.model,
      totalTokens: readResult.usage.totalTokens,
      costUsd: readResult.usage.costUsd,
      createdAt,
    });

    const built = buildSceneFromPlanRead({
      read: readResult.read,
      uploadId: upload.id,
      filename: upload.original_name,
      model: readResult.model,
      provider: readResult.provider,
      revisionId: newId(),
      parentId: project.current_revision_id,
      projectName: "",
      createdAt,
    });

    const defaultNames = new Set(["Untitled house", "Courtyard House", ""]);
    const finalName = defaultNames.has(project.name) ? built.suggestedProjectName : project.name;
    const scene = { ...built.revision, projectName: finalName };
    const projectName = finalName.slice(0, 80);
    const result: PlanImportResult = {
      cached: false,
      revisionId: scene.id,
      projectName,
      stats: built.stats,
      warnings: built.warnings,
      model: readResult.model,
      provider: readResult.provider,
      costUsd: readResult.usage.costUsd,
    };

    withTransaction(db, () => {
      const current = db
        .prepare("SELECT current_revision_id FROM projects WHERE id = ?")
        .get(project.id) as { current_revision_id: string | null } | undefined;
      if (!current || current.current_revision_id !== baseRevisionId) {
        throw new ApiError(409, "stale_revision", "Another edit was saved first. Reload the latest design, then import again.", {
          currentRevisionId: current?.current_revision_id ?? null,
        });
      }

      db.prepare(
        "INSERT INTO revisions (id, project_id, parent_revision_id, scene_json, source, created_by, created_at) VALUES (?, ?, ?, ?, 'ai-import', ?, ?)",
      ).run(scene.id, project.id, baseRevisionId, JSON.stringify(scene), userId, createdAt);
      db.prepare("UPDATE projects SET name = ?, current_revision_id = ?, updated_at = ? WHERE id = ?").run(
        projectName,
        scene.id,
        createdAt,
        project.id,
      );
      finishJob(db, jobId, result, createdAt);
    });

    return result;
  } catch (error) {
    failJob(db, jobId, error);
    throw error;
  }
}
