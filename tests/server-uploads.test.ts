import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createGuestUser } from "@/server/auth";
import { createDatabase } from "@/server/db";
import type { Db } from "@/server/db";
import { ApiError } from "@/server/http";
import { createProject } from "@/server/projects";
import {
  countPdfPages,
  detectFileType,
  listUploads,
  MAX_FILES_PER_PROJECT,
  MAX_PROJECT_BYTES,
  sanitizeFilename,
  storeUpload,
} from "@/server/uploads";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lZWnWQAAAABJRU5ErkJggg==",
  "base64",
);

let db: Db;
let tempRoot: string;
let previousDataRoot: string | undefined;

beforeAll(async () => {
  previousDataRoot = process.env.AI_ARCHITECT_DATA_DIR;
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "ai-architect-test-"));
  process.env.AI_ARCHITECT_DATA_DIR = tempRoot;
});

afterAll(async () => {
  if (previousDataRoot === undefined) delete process.env.AI_ARCHITECT_DATA_DIR;
  else process.env.AI_ARCHITECT_DATA_DIR = previousDataRoot;
  await fs.rm(tempRoot, { recursive: true, force: true });
});

beforeEach(() => {
  db = createDatabase(":memory:");
});

afterEach(() => {
  db.close();
});

describe("file detection", () => {
  it("accepts only PDF, PNG, and JPEG magic bytes", () => {
    expect(detectFileType(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]))).toBe("pdf");
    expect(detectFileType(new Uint8Array(PNG))).toBe("png");
    expect(detectFileType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(detectFileType(new TextEncoder().encode("<script>alert(1)</script>"))).toBeNull();
    expect(detectFileType(new Uint8Array([0x25, 0x50, 0x44]))).toBeNull();
  });

  it("sanitizes path traversal and control characters from filenames", () => {
    expect(sanitizeFilename("..\\..\\evil\u0000plan.pdf")).toBe("evilplan.pdf");
    expect(sanitizeFilename("")).toBe("upload");
    expect(sanitizeFilename("a".repeat(500))).toHaveLength(180);
  });
});

describe("pdf page counts", () => {
  it("reads page counts and rejects broken PDFs", async () => {
    const document = await PDFDocument.create();
    document.addPage();
    document.addPage();
    const bytes = await document.save();
    expect(await countPdfPages(bytes)).toBe(2);

    await expect(countPdfPages(new TextEncoder().encode("not a pdf"))).rejects.toMatchObject({
      code: "unreadable_pdf",
    });
  });
});

describe("upload intake", () => {
  it("stores a verified file and records a zero-cost intake job", async () => {
    const user = createGuestUser(db);
    const project = createProject(db, user.id);
    const file = new File([new Uint8Array(PNG)], "Site plan.png", { type: "image/png" });

    const result = await storeUpload(db, user.id, project.project.id, file);

    expect(result.upload.filename).toBe("Site plan.png");
    expect(result.upload.mime).toBe("image/png");
    expect(result.upload.sizeBytes).toBe(PNG.length);
    expect(result.upload.pageCount).toBeNull();
    expect(result.upload.status).toBe("stored");
    expect(result.job.status).toBe("succeeded");
    expect(result.job.events.map((event) => event.stage)).toEqual([
      "received",
      "verified",
      "stored",
      "analysis_ready",
    ]);
    expect(result.job.result).toMatchObject({ analysis: "ready_for_import" });

    const row = db.prepare("SELECT storage_key FROM uploads WHERE id = ?").get(result.upload.id) as {
      storage_key: string;
    };
    expect(row.storage_key).toMatch(new RegExp(`^uploads/${project.project.id}/[a-f0-9]{64}\\.png$`));
    const stored = await fs.stat(path.join(tempRoot, "objects", row.storage_key));
    expect(stored.size).toBe(PNG.length);

    const cost = db
      .prepare("SELECT provider, estimated_micros FROM cost_entries WHERE project_id = ?")
      .get(project.project.id) as { provider: string; estimated_micros: number };
    expect(cost).toEqual({ provider: "local", estimated_micros: 0 });
  });

  it("treats an identical re-upload as one stored file", async () => {
    const user = createGuestUser(db);
    const project = createProject(db, user.id);
    const first = await storeUpload(db, user.id, project.project.id, new File([new Uint8Array(PNG)], "One.png", { type: "image/png" }));
    const second = await storeUpload(db, user.id, project.project.id, new File([new Uint8Array(PNG)], "Two.png", { type: "image/png" }));

    expect(second.upload.id).toBe(first.upload.id);
    expect(second.job.id).toBe(first.job.id);
    expect(listUploads(db, user.id, project.project.id)).toHaveLength(1);
  });

  it("rejects content whose signature does not match the declared type", async () => {
    const user = createGuestUser(db);
    const project = createProject(db, user.id);
    const fake = new File([new TextEncoder().encode("<html>plan</html>")], "plan.png", { type: "image/png" });

    await expect(storeUpload(db, user.id, project.project.id, fake)).rejects.toMatchObject({
      code: "unsupported_file",
      status: 422,
    });
  });

  it("enforces the 30-page PDF limit before storing", async () => {
    const user = createGuestUser(db);
    const project = createProject(db, user.id);
    const document = await PDFDocument.create();
    for (let index = 0; index < 31; index += 1) document.addPage();
    const bytes = await document.save();

    const file = new File([new Uint8Array(bytes)], "plan-set.pdf", { type: "application/pdf" });
    await expect(storeUpload(db, user.id, project.project.id, file)).rejects.toMatchObject({
      code: "page_limit",
    });
    expect(listUploads(db, user.id, project.project.id)).toHaveLength(0);
  });

  it("enforces per-project file and byte limits", async () => {
    const user = createGuestUser(db);
    const project = createProject(db, user.id);
    const insert = db.prepare(
      `INSERT INTO uploads (id, project_id, original_name, mime, size_bytes, sha256, storage_key, page_count, status, created_at)
       VALUES (?, ?, 'x.png', 'image/png', ?, ?, ?, NULL, 'stored', ?)`,
    );
    const timestamp = new Date().toISOString();
    for (let index = 0; index < MAX_FILES_PER_PROJECT; index += 1) {
      insert.run(`upload-${index}`, project.project.id, 1, `sha-${index}`, `uploads/x/${index}.png`, timestamp);
    }

    const file = new File([new Uint8Array(PNG)], "More.png", { type: "image/png" });
    await expect(storeUpload(db, user.id, project.project.id, file)).rejects.toMatchObject({
      code: "file_limit",
    });

    db.prepare("DELETE FROM uploads WHERE id = 'upload-0'").run();
    db.prepare("UPDATE uploads SET size_bytes = ? WHERE id = 'upload-1'").run(MAX_PROJECT_BYTES);
    await expect(storeUpload(db, user.id, project.project.id, file)).rejects.toMatchObject({
      code: "storage_limit",
    });
  });

  it("does not let another account upload into a project", async () => {
    const owner = createGuestUser(db);
    const project = createProject(db, owner.id);
    const stranger = createGuestUser(db);
    const file = new File([new Uint8Array(PNG)], "Intruder.png", { type: "image/png" });

    await expect(storeUpload(db, stranger.id, project.project.id, file)).rejects.toBeInstanceOf(ApiError);
  });
});
