import { describe, expect, it } from "vitest";
import {
  buildImageRequestBody,
  buildRealisticPhotoPrompt,
  nearestImageAspectRatio,
} from "@/server/ai/openrouter";
import { createGuestUser } from "@/server/auth";
import { createDatabase } from "@/server/db";
import { createProject } from "@/server/projects";
import {
  createRealisticPhotoForProject,
  realisticPhotoRequestSchema,
} from "@/server/realistic-photo";

const VALID_DATA_URL = `data:image/jpeg;base64,${"A".repeat(96)}`;

function validBody() {
  return {
    imageDataUrl: VALID_DATA_URL,
    view: "outside",
    landscape: "courtyard",
    timeOfDay: "golden",
    width: 1_640,
    height: 2_048,
  };
}

describe("realistic photo prompt", () => {
  it("locks geometry and includes the chosen exterior scene", () => {
    const prompt = buildRealisticPhotoPrompt({
      view: "outside",
      landscape: "woodland",
      timeOfDay: "golden",
    });
    expect(prompt).toContain("exterior");
    expect(prompt).toContain("dense mixed woodland");
    expect(prompt).toContain("golden-hour");
    expect(prompt).toContain("Do not add, remove, move, resize, or reinterpret");
    expect(prompt).toContain("lit interior visible through the windows");
    expect(prompt).toContain("No people, text, logos, or watermarks");
  });

  it("describes the shared site for interior views", () => {
    const prompt = buildRealisticPhotoPrompt({
      view: "inside",
      landscape: "courtyard",
      timeOfDay: "midday",
    });
    expect(prompt).toContain("interior");
    expect(prompt).toContain("shared garden visible through the windows");
    expect(prompt).toContain("bright neutral daylight");
  });
});

describe("image request body", () => {
  it("sends one geometry reference and inline JPEG output", () => {
    const body = buildImageRequestBody({
      imageDataUrl: "data:image/jpeg;base64,AAAA",
      prompt: "same view",
      aspectRatio: "3:2",
      model: "bytedance-seed/seedream-5-5",
    });
    expect(body).toMatchObject({
      model: "bytedance-seed/seedream-5-5",
      prompt: "same view",
      resolution: "2K",
      aspect_ratio: "3:2",
      output_format: "jpeg",
      response_format: "b64_json",
      n: 1,
    });
    expect(body.input_references).toEqual([
      { type: "image_url", image_url: { url: "data:image/jpeg;base64,AAAA" } },
    ]);
  });
});

describe("image aspect matching", () => {
  it("chooses the nearest supported ratio for the render", () => {
    expect(nearestImageAspectRatio(3_000, 2_000)).toBe("3:2");
    expect(nearestImageAspectRatio(2_000, 1_500)).toBe("4:3");
    expect(nearestImageAspectRatio(1_600, 1_600)).toBe("1:1");
    expect(nearestImageAspectRatio(1_920, 1_080)).toBe("16:9");
    expect(nearestImageAspectRatio(1_200, 1_800)).toBe("2:3");
  });

  it("survives missing dimensions", () => {
    expect(nearestImageAspectRatio(0, 0)).toBe("3:2");
  });
});

describe("realistic photo request", () => {
  it("accepts a render and a supported view/preset combination", () => {
    expect(realisticPhotoRequestSchema.safeParse(validBody()).success).toBe(true);
  });

  it("rejects unknown views and presets", () => {
    expect(realisticPhotoRequestSchema.safeParse({ ...validBody(), view: "side" }).success).toBe(false);
    expect(realisticPhotoRequestSchema.safeParse({ ...validBody(), landscape: "tropical" }).success).toBe(false);
    expect(realisticPhotoRequestSchema.safeParse({ ...validBody(), timeOfDay: "noon" }).success).toBe(false);
  });

  it("accepts only PNG/JPEG data URLs", () => {
    expect(realisticPhotoRequestSchema.safeParse({ ...validBody(), imageDataUrl: `https://example.com/${"a".repeat(96)}.jpg` }).success).toBe(false);
    expect(realisticPhotoRequestSchema.safeParse({ ...validBody(), imageDataUrl: `data:image/webp;base64,${"A".repeat(96)}` }).success).toBe(false);
    expect(realisticPhotoRequestSchema.safeParse({ ...validBody(), imageDataUrl: `data:image/png;base64,${"A".repeat(96)}` }).success).toBe(true);
  });

  it("rejects implausible pixel dimensions", () => {
    expect(realisticPhotoRequestSchema.safeParse({ ...validBody(), width: 12 }).success).toBe(false);
    expect(realisticPhotoRequestSchema.safeParse({ ...validBody(), height: 9_000 }).success).toBe(false);
  });

  it("refuses projects the user does not own before any provider call", async () => {
    const db = createDatabase(":memory:");
    try {
      const owner = createGuestUser(db);
      const state = createProject(db, owner.id, "Private house");
      const stranger = createGuestUser(db);
      await expect(
        createRealisticPhotoForProject({
          db,
          userId: stranger.id,
          requestUrl: "http://localhost:3000/api/projects/x/render",
          projectId: state.project.id,
          imageDataUrl: VALID_DATA_URL,
          view: "outside",
          landscape: "courtyard",
          timeOfDay: "golden",
          width: 1_640,
          height: 2_048,
        }),
      ).rejects.toMatchObject({ status: 404, code: "project_not_found" });
    } finally {
      db.close();
    }
  });
});
