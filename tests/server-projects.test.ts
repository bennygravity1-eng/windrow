import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDemoRevision } from "@/data/demo-project";
import { addOpening, addWall, createDefaultWall, createRevision as nextSceneRevision, updateOpening, updateWall } from "@/lib/scene";
import { createGuestUser } from "@/server/auth";
import { createDatabase } from "@/server/db";
import type { Db } from "@/server/db";
import { ApiError } from "@/server/http";
import {
  createProject,
  createRevision,
  deleteProject,
  ensureProject,
  getProjectState,
  listProjects,
  renameProject,
  restoreVersion,
  saveVersion,
  updateProjectSettings,
} from "@/server/projects";

let db: Db;

beforeEach(() => {
  db = createDatabase(":memory:");
});

afterEach(() => {
  db.close();
});

function newProject(name = "Courtyard House") {
  const user = createGuestUser(db);
  const state = createProject(db, user.id, name);
  return { user, state };
}

describe("projects", () => {
  it("creates a durable project with a demo revision", () => {
    const { user, state } = newProject();

    expect(state.project.name).toBe("Courtyard House");
    expect(state.project.currency).toBe("USD");
    expect(state.revision.projectName).toBe("Courtyard House");
    expect(state.revision.openings).toHaveLength(8);
    expect(listProjects(db, user.id).map((project) => project.id)).toEqual([state.project.id]);
  });

  it("bootstraps the most recent project and creates one when needed", () => {
    const user = createGuestUser(db);
    const first = ensureProject(db, user.id);
    const second = ensureProject(db, user.id);
    expect(second.project.id).toBe(first.project.id);
  });

  it("renames through the current project version without mutating history", () => {
    const { user, state } = newProject();
    const renamed = renameProject(db, user.id, state.project.id, "  Lake House  ");

    expect(renamed.project.name).toBe("Lake House");
    expect(renamed.revision.projectName).toBe("Lake House");
    expect(renamed.revision.id).not.toBe(state.revision.id);
    expect(renamed.revision.parentId).toBe(state.revision.id);
    expect(getProjectState(db, user.id, state.project.id).revision.id).toBe(renamed.revision.id);
  });

  it("archives projects out of the active list but keeps them addressable", () => {
    const { user, state } = newProject();
    const archived = updateProjectSettings(db, user.id, state.project.id, { archived: true });

    expect(archived.archivedAt).not.toBeNull();
    expect(listProjects(db, user.id)).toHaveLength(0);
    expect(getProjectState(db, user.id, state.project.id).project.id).toBe(state.project.id);
  });

  it("keeps currency and unit changes separate from geometry", () => {
    const { user, state } = newProject();
    const updated = updateProjectSettings(db, user.id, state.project.id, { currency: "CAD", unit: "metric" });
    const reloaded = getProjectState(db, user.id, state.project.id);

    expect(updated.currency).toBe("CAD");
    expect(updated.unit).toBe("metric");
    expect(reloaded.project.currency).toBe("CAD");
    expect(reloaded.revision.id).toBe(state.revision.id);
  });

  it("removes a deleted project and its revisions", () => {
    const { user, state } = newProject();
    deleteProject(db, user.id, state.project.id);

    expect(() => getProjectState(db, user.id, state.project.id)).toThrow("Project not found");
    expect(
      db.prepare("SELECT COUNT(*) AS count FROM revisions WHERE project_id = ?").get(state.project.id),
    ).toEqual({ count: 0 });
  });

  it("does not expose a project to a different account", () => {
    const { state } = newProject();
    const stranger = createGuestUser(db);

    expect(() => getProjectState(db, stranger.id, state.project.id)).toThrow(ApiError);
    try {
      getProjectState(db, stranger.id, state.project.id);
    } catch (error) {
      expect((error as ApiError).code).toBe("project_not_found");
    }
  });
});

describe("revisions", () => {
  it("persists user-created walls and their openings across reloads", () => {
    const { user, state } = newProject();
    const wall = createDefaultWall(state.revision);
    const withWall = addWall(state.revision, wall);
    const withOpening = addOpening(withWall, wall.id, "sliding-door");
    const resized = updateWall(withOpening.revision, wall.id, {
      start: [wall.start[0], wall.start[1] + 400],
      end: [wall.end[0] + 1200, wall.end[1] + 400],
    });

    createRevision(db, user.id, state.project.id, {
      baseRevisionId: state.revision.id,
      revision: resized,
    });

    const loaded = getProjectState(db, user.id, state.project.id);
    const savedWall = loaded.revision.walls.find((candidate) => candidate.id === wall.id);
    const savedOpening = loaded.revision.openings.find((opening) => opening.id === withOpening.opening.id);

    expect(savedWall).toBeDefined();
    expect(savedWall?.start).toEqual([wall.start[0], wall.start[1] + 400]);
    expect(savedWall?.end).toEqual([wall.end[0] + 1200, wall.end[1] + 400]);
    expect(savedOpening?.hostWallId).toBe(wall.id);
    expect(savedOpening?.kind).toBe("sliding-door");
  });

  it("saves immutable revisions with server-owned parent and project name", () => {
    const { user, state } = newProject();
    const edited = updateOpening(state.revision, state.revision.openings[0].id, { widthMm: 1700 });
    const saved = createRevision(db, user.id, state.project.id, {
      baseRevisionId: state.revision.id,
      revision: { ...edited, projectName: "Spoofed name", parentId: "spoofed-parent" },
    });

    expect(saved.revision.id).toBe(edited.id);
    expect(saved.revision.parentId).toBe(state.revision.id);
    expect(saved.revision.projectName).toBe("Courtyard House");
    expect(getProjectState(db, user.id, state.project.id).revision.id).toBe(edited.id);
    expect(state.revision.openings[0].widthMm).toBe(1800);
  });

  it("accepts an idempotent re-post of the same revision", () => {
    const { user, state } = newProject();
    const edited = updateOpening(state.revision, state.revision.openings[0].id, { widthMm: 1700 });

    createRevision(db, user.id, state.project.id, { baseRevisionId: state.revision.id, revision: edited });
    const retry = createRevision(db, user.id, state.project.id, {
      baseRevisionId: state.revision.id,
      revision: edited,
    });

    expect(retry.revision.id).toBe(edited.id);
    expect(getProjectState(db, user.id, state.project.id).revision.id).toBe(edited.id);
    expect(
      db.prepare("SELECT COUNT(*) AS count FROM revisions WHERE project_id = ?").get(state.project.id),
    ).toEqual({ count: 2 });
  });

  it("re-points saved history for durable undo and redo", () => {
    const { user, state } = newProject();
    const base = state.revision;
    const edited = updateOpening(base, base.openings[0].id, { widthMm: 1700 });
    createRevision(db, user.id, state.project.id, { baseRevisionId: base.id, revision: edited, source: "edit" });

    createRevision(db, user.id, state.project.id, { baseRevisionId: edited.id, revision: base, source: "undo" });
    expect(getProjectState(db, user.id, state.project.id).revision.id).toBe(base.id);

    createRevision(db, user.id, state.project.id, { baseRevisionId: base.id, revision: edited, source: "redo" });
    expect(getProjectState(db, user.id, state.project.id).revision.id).toBe(edited.id);
  });

  it("rejects stale writes with the current revision attached", () => {
    const { user, state } = newProject();
    const base = state.revision;
    const edited = updateOpening(base, base.openings[0].id, { widthMm: 1700 });
    createRevision(db, user.id, state.project.id, { baseRevisionId: base.id, revision: edited });

    const stale = nextSceneRevision(base, base.openings.map((opening) => ({ ...opening, widthMm: 1600 })));
    try {
      createRevision(db, user.id, state.project.id, { baseRevisionId: base.id, revision: stale });
      throw new Error("Expected a stale revision conflict.");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe("stale_revision");
      expect((error as ApiError).status).toBe(409);
      expect((error as ApiError).details).toEqual({ currentRevisionId: edited.id });
    }
  });

  it("rejects reusing a revision id for different content", () => {
    const { user, state } = newProject();
    const edited = updateOpening(state.revision, state.revision.openings[0].id, { widthMm: 1700 });
    createRevision(db, user.id, state.project.id, { baseRevisionId: state.revision.id, revision: edited });

    const tampered = { ...edited, openings: edited.openings.map((opening, index) => index === 0 ? { ...opening, widthMm: 1800 } : opening) };
    try {
      createRevision(db, user.id, state.project.id, { baseRevisionId: edited.id, revision: tampered });
      throw new Error("Expected a revision id conflict.");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe("revision_id_conflict");
    }
  });

  it("does not accept writes from an unrelated account", () => {
    const { state } = newProject();
    const stranger = createGuestUser(db);
    const edited = updateOpening(state.revision, state.revision.openings[0].id, { widthMm: 1700 });

    expect(() =>
      createRevision(db, stranger.id, state.project.id, { baseRevisionId: state.revision.id, revision: edited }),
    ).toThrow("Project not found");
  });
});

describe("named versions", () => {
  it("saves and restores a version as a new immutable revision", () => {
    const { user, state } = newProject();
    const version = saveVersion(db, user.id, state.project.id, {
      name: "Original layout",
      revisionId: state.revision.id,
    });
    const edited = updateOpening(state.revision, state.revision.openings[0].id, { widthMm: 1700 });
    createRevision(db, user.id, state.project.id, { baseRevisionId: state.revision.id, revision: edited });

    const restored = restoreVersion(db, user.id, state.project.id, version.id);

    expect(restored.revision.id).not.toBe(state.revision.id);
    expect(restored.revision.id).not.toBe(edited.id);
    expect(restored.revision.parentId).toBe(edited.id);
    expect(restored.revision.openings[0].widthMm).toBe(1800);
    expect(restored.versions).toHaveLength(1);
    expect(restored.versions[0].name).toBe("Original layout");
    expect(restored.project.revisionCount).toBe(3);
  });

  it("refuses to name a revision that was never saved", () => {
    const { user, state } = newProject();
    expect(() =>
      saveVersion(db, user.id, state.project.id, { name: "Unsaved", revisionId: "missing-revision" }),
    ).toThrow("Save the current design");
  });

  it("refuses to restore another project's version", () => {
    const first = newProject("First");
    const second = newProject("Second");
    const version = saveVersion(db, first.user.id, first.state.project.id, {
      name: "First layout",
      revisionId: first.state.revision.id,
    });

    expect(() => restoreVersion(db, second.user.id, second.state.project.id, version.id)).toThrow(
      "That design version was not found",
    );
  });
});

describe("demo parity", () => {
  it("starts each new project from the canonical demo scene", () => {
    const demo = createDemoRevision();
    const { state } = newProject();
    expect(state.revision.openings.map((opening) => opening.shortId)).toEqual(
      demo.openings.map((opening) => opening.shortId),
    );
  });
});
