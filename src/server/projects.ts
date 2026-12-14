import { createDemoRevision, DEMO_WALLS } from "@/data/demo-project";
import { normalizeRevision } from "@/lib/scene";
import type { SceneRevision } from "@/lib/scene";
import type { Db } from "@/server/db";
import { jsonParse, newId, nowIso, withTransaction } from "@/server/db";
import { ApiError } from "@/server/http";

interface ProjectRow {
  id: string;
  owner_id: string;
  name: string;
  currency: string;
  unit: string;
  status: string;
  current_revision_id: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  revision_count?: number;
}

interface RevisionRow {
  id: string;
  project_id: string;
  parent_revision_id: string | null;
  scene_json: string;
  source: string;
  created_at: string;
}

interface VersionRow {
  id: string;
  project_id: string;
  revision_id: string;
  name: string;
  created_at: string;
  scene_json: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  currency: "CAD" | "USD";
  unit: "imperial" | "metric";
  status: string;
  updatedAt: string;
  createdAt: string;
  archivedAt: string | null;
  revisionCount: number;
}

export interface VersionDto {
  id: string;
  name: string;
  savedAt: string;
  revision: SceneRevision;
}

export interface ProjectState {
  project: ProjectSummary;
  revision: SceneRevision;
  versions: VersionDto[];
}

function summary(row: ProjectRow): ProjectSummary {
  return {
    id: row.id,
    name: row.name,
    currency: row.currency === "CAD" ? "CAD" : "USD",
    unit: row.unit === "metric" ? "metric" : "imperial",
    status: row.status,
    updatedAt: row.updated_at,
    createdAt: row.created_at,
    archivedAt: row.archived_at,
    revisionCount: Number(row.revision_count ?? 0),
  };
}

function revisionScene(row: RevisionRow): SceneRevision {
  const scene = jsonParse<SceneRevision | null>(row.scene_json, null);
  if (!scene || !Array.isArray(scene.openings)) {
    throw new ApiError(500, "revision_unreadable", "The saved design could not be read.");
  }
  return normalizeRevision(scene, DEMO_WALLS);
}

function comparableSceneJson(sceneJson: string): string {
  const scene = jsonParse<SceneRevision | null>(sceneJson, null);
  if (!scene) return sceneJson;
  return JSON.stringify({ ...scene, parentId: null });
}

export function getAuthorizedProject(db: Db, userId: string, projectId: string): ProjectRow {
  const row = db
    .prepare(
      `SELECT p.* FROM projects p
       WHERE p.id = ?
         AND (p.owner_id = ? OR EXISTS (
           SELECT 1 FROM project_members m WHERE m.project_id = p.id AND m.user_id = ?
         ))`,
    )
    .get(projectId, userId, userId) as ProjectRow | undefined;
  if (!row) throw new ApiError(404, "project_not_found", "Project not found.");
  return row;
}

export function listProjects(db: Db, userId: string): ProjectSummary[] {
  const rows = db
    .prepare(
      `SELECT p.*, (SELECT COUNT(*) FROM revisions r WHERE r.project_id = p.id) AS revision_count
       FROM projects p WHERE p.owner_id = ? AND p.archived_at IS NULL
       ORDER BY p.updated_at DESC`,
    )
    .all(userId) as unknown as ProjectRow[];
  return rows.map(summary);
}

export function getProjectState(db: Db, userId: string, projectId: string): ProjectState {
  const project = getAuthorizedProject(db, userId, projectId);
  if (!project.current_revision_id) {
    throw new ApiError(500, "project_missing_revision", "This project has no saved design revision.");
  }
  const revision = db
    .prepare("SELECT * FROM revisions WHERE id = ? AND project_id = ?")
    .get(project.current_revision_id, project.id) as RevisionRow | undefined;
  if (!revision) {
    throw new ApiError(500, "project_missing_revision", "This project has no saved design revision.");
  }
  const versionRows = db
    .prepare(
      `SELECT v.id, v.project_id, v.revision_id, v.name, v.created_at, r.scene_json
       FROM design_versions v JOIN revisions r ON r.id = v.revision_id
       WHERE v.project_id = ? ORDER BY v.created_at DESC LIMIT 100`,
    )
    .all(project.id) as unknown as VersionRow[];

  return {
    project: summary({
      ...project,
      revision_count: (
        db.prepare("SELECT COUNT(*) AS count FROM revisions WHERE project_id = ?").get(project.id) as { count: number }
      ).count,
    }),
    revision: revisionScene(revision),
    versions: versionRows.map((version) => ({
      id: version.id,
      name: version.name,
      savedAt: version.created_at,
      revision: revisionScene({
        id: version.revision_id,
        project_id: project.id,
        parent_revision_id: null,
        scene_json: version.scene_json,
        source: "version",
        created_at: version.created_at,
      }),
    })),
  };
}

export function createProject(db: Db, userId: string, requestedName?: string): ProjectState {
  const name = requestedName?.trim() || "Untitled house";
  return withTransaction(db, () => {
    const projectId = newId();
    const revisionId = newId();
    const timestamp = nowIso();
    const scene: SceneRevision = {
      ...createDemoRevision(),
      id: revisionId,
      parentId: null,
      projectName: name,
    };
    db.prepare(
      `INSERT INTO projects (id, owner_id, name, currency, unit, status, current_revision_id, created_at, updated_at, archived_at)
       VALUES (?, ?, ?, 'USD', 'imperial', 'draft', ?, ?, ?, NULL)`,
    ).run(projectId, userId, name, revisionId, timestamp, timestamp);
    db.prepare(
      "INSERT INTO project_members (project_id, user_id, role, created_at) VALUES (?, ?, 'owner', ?)",
    ).run(projectId, userId, timestamp);
    db.prepare(
      "INSERT INTO revisions (id, project_id, parent_revision_id, scene_json, source, created_by, created_at) VALUES (?, ?, NULL, ?, 'create', ?, ?)",
    ).run(revisionId, projectId, JSON.stringify(scene), userId, timestamp);
    return getProjectState(db, userId, projectId);
  });
}

export function ensureProject(db: Db, userId: string): ProjectState {
  const existing = db
    .prepare(
      "SELECT id FROM projects WHERE owner_id = ? AND archived_at IS NULL ORDER BY updated_at DESC LIMIT 1",
    )
    .get(userId) as { id: string } | undefined;
  if (existing) return getProjectState(db, userId, existing.id);
  return createProject(db, userId);
}

export function createRevision(
  db: Db,
  userId: string,
  projectId: string,
  input: { baseRevisionId: string; revision: SceneRevision; source?: string },
): { revision: SceneRevision; savedAt: string } {
  return withTransaction(db, () => {
    const project = getAuthorizedProject(db, userId, projectId);
    const scene: SceneRevision = {
      ...input.revision,
      id: input.revision.id,
      parentId: project.current_revision_id,
      projectName: project.name,
    };
    const sceneJson = JSON.stringify(scene);
    const existing = db
      .prepare("SELECT * FROM revisions WHERE id = ? AND project_id = ?")
      .get(scene.id, project.id) as RevisionRow | undefined;

    if (existing) {
      if (comparableSceneJson(existing.scene_json) !== comparableSceneJson(sceneJson)) {
        throw new ApiError(409, "revision_id_conflict", "That revision id already belongs to different content.");
      }
      if (input.baseRevisionId !== project.current_revision_id && project.current_revision_id !== existing.id) {
        throw new ApiError(409, "stale_revision", "Another edit was saved first. Reload the latest design.", {
          currentRevisionId: project.current_revision_id,
        });
      }
      if (project.current_revision_id !== existing.id) {
        db.prepare("UPDATE projects SET current_revision_id = ?, updated_at = ? WHERE id = ?").run(
          existing.id,
          nowIso(),
          project.id,
        );
      }
      return { revision: scene, savedAt: nowIso() };
    }

    if (input.baseRevisionId !== project.current_revision_id) {
      throw new ApiError(409, "stale_revision", "Another edit was saved first. Reload the latest design.", {
        currentRevisionId: project.current_revision_id,
      });
    }

    const timestamp = nowIso();
    db.prepare(
      "INSERT INTO revisions (id, project_id, parent_revision_id, scene_json, source, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      scene.id,
      project.id,
      project.current_revision_id,
      sceneJson,
      input.source ?? "edit",
      userId,
      timestamp,
    );
    db.prepare("UPDATE projects SET current_revision_id = ?, updated_at = ? WHERE id = ?").run(
      scene.id,
      timestamp,
      project.id,
    );
    return { revision: scene, savedAt: timestamp };
  });
}

export function saveVersion(
  db: Db,
  userId: string,
  projectId: string,
  input: { name: string; revisionId: string },
): VersionDto {
  const project = getAuthorizedProject(db, userId, projectId);
  const revision = db
    .prepare("SELECT * FROM revisions WHERE id = ? AND project_id = ?")
    .get(input.revisionId, project.id) as RevisionRow | undefined;
  if (!revision) throw new ApiError(422, "revision_not_found", "Save the current design before naming a version.");

  const timestamp = nowIso();
  const id = newId();
  db.prepare("INSERT INTO design_versions (id, project_id, revision_id, name, created_at) VALUES (?, ?, ?, ?, ?)").run(
    id,
    project.id,
    revision.id,
    input.name,
    timestamp,
  );
  return {
    id,
    name: input.name,
    savedAt: timestamp,
    revision: revisionScene(revision),
  };
}

export function restoreVersion(db: Db, userId: string, projectId: string, versionId: string): ProjectState {
  return withTransaction(db, () => {
    const project = getAuthorizedProject(db, userId, projectId);
    const version = db
      .prepare(
        `SELECT v.id, v.revision_id, v.name, v.created_at, r.scene_json
         FROM design_versions v JOIN revisions r ON r.id = v.revision_id
         WHERE v.id = ? AND v.project_id = ?`,
      )
      .get(versionId, project.id) as
      | { id: string; revision_id: string; name: string; created_at: string; scene_json: string }
      | undefined;
    if (!version) throw new ApiError(404, "version_not_found", "That design version was not found.");

    const source = jsonParse<SceneRevision | null>(version.scene_json, null);
    if (!source) throw new ApiError(500, "version_unreadable", "That design version could not be read.");
    const revisionId = newId();
    const timestamp = nowIso();
    const scene: SceneRevision = {
      ...normalizeRevision(source, DEMO_WALLS),
      id: revisionId,
      parentId: project.current_revision_id,
      projectName: project.name,
    };
    db.prepare(
      "INSERT INTO revisions (id, project_id, parent_revision_id, scene_json, source, created_by, created_at) VALUES (?, ?, ?, ?, 'restore', ?, ?)",
    ).run(revisionId, project.id, project.current_revision_id, JSON.stringify(scene), userId, timestamp);
    db.prepare("UPDATE projects SET current_revision_id = ?, updated_at = ? WHERE id = ?").run(
      revisionId,
      timestamp,
      project.id,
    );
    return getProjectState(db, userId, project.id);
  });
}

export function renameProject(db: Db, userId: string, projectId: string, name: string): ProjectState {
  return withTransaction(db, () => {
    const project = getAuthorizedProject(db, userId, projectId);
    const trimmed = name.trim();
    if (!trimmed) throw new ApiError(422, "invalid_name", "Project name cannot be empty.");
    if (trimmed === project.name) return getProjectState(db, userId, project.id);

    if (!project.current_revision_id) {
      db.prepare("UPDATE projects SET name = ?, updated_at = ? WHERE id = ?").run(trimmed, nowIso(), project.id);
      return getProjectState(db, userId, project.id);
    }

    const current = db
      .prepare("SELECT * FROM revisions WHERE id = ? AND project_id = ?")
      .get(project.current_revision_id, project.id) as RevisionRow | undefined;
    if (!current) throw new ApiError(500, "project_missing_revision", "This project has no saved design revision.");
    const revisionId = newId();
    const timestamp = nowIso();
    const scene: SceneRevision = { ...revisionScene(current), id: revisionId, parentId: current.id, projectName: trimmed };
    db.prepare(
      "INSERT INTO revisions (id, project_id, parent_revision_id, scene_json, source, created_by, created_at) VALUES (?, ?, ?, ?, 'rename', ?, ?)",
    ).run(revisionId, project.id, current.id, JSON.stringify(scene), userId, timestamp);
    db.prepare("UPDATE projects SET name = ?, current_revision_id = ?, updated_at = ? WHERE id = ?").run(
      trimmed,
      revisionId,
      timestamp,
      project.id,
    );
    return getProjectState(db, userId, project.id);
  });
}

export function updateProjectSettings(
  db: Db,
  userId: string,
  projectId: string,
  input: { archived?: boolean; currency?: "CAD" | "USD"; unit?: "imperial" | "metric" },
): ProjectSummary {
  const project = getAuthorizedProject(db, userId, projectId);
  const timestamp = nowIso();
  if (input.archived !== undefined) {
    db.prepare("UPDATE projects SET archived_at = ?, updated_at = ? WHERE id = ?").run(
      input.archived ? timestamp : null,
      timestamp,
      project.id,
    );
  }
  if (input.currency !== undefined) {
    db.prepare("UPDATE projects SET currency = ?, updated_at = ? WHERE id = ?").run(input.currency, timestamp, project.id);
  }
  if (input.unit !== undefined) {
    db.prepare("UPDATE projects SET unit = ?, updated_at = ? WHERE id = ?").run(input.unit, timestamp, project.id);
  }
  return summary(getAuthorizedProject(db, userId, project.id));
}

export function deleteProject(db: Db, userId: string, projectId: string): void {
  const project = getAuthorizedProject(db, userId, projectId);
  db.prepare("DELETE FROM projects WHERE id = ?").run(project.id);
}
