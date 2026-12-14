import { z } from "zod";
import { newId, nowIso } from "@/server/db";
import type { Db } from "@/server/db";
import {
  buildRealisticPhotoPrompt,
  requestRealisticPhoto,
  type RealisticPhotoLandscape,
  type RealisticPhotoTime,
  type RealisticPhotoView,
} from "@/server/ai/openrouter";
import { getAuthorizedProject } from "@/server/projects";

export const realisticPhotoRequestSchema = z.object({
  imageDataUrl: z
    .string()
    .min(64)
    .max(12_000_000)
    .refine((value) => /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(value), {
      message: "The render must be a PNG or JPEG image.",
    }),
  view: z.enum(["outside", "inside"]),
  landscape: z.enum(["courtyard", "woodland", "meadow", "minimal"]),
  timeOfDay: z.enum(["morning", "midday", "golden", "night"]),
  width: z.number().int().min(200).max(8_000),
  height: z.number().int().min(200).max(8_000),
});

export type RealisticPhotoRequest = z.infer<typeof realisticPhotoRequestSchema>;

export interface RealisticPhotoResult {
  dataUrl: string;
  model: string;
  provider: string | null;
  costUsd: number;
}

/**
 * Turn the browser's geometry-locked render into one AI camera-style photo.
 * The render is the only geometry reference; no revision is written.
 */
export async function createRealisticPhotoForProject(input: {
  db: Db;
  userId: string;
  requestUrl: string;
  projectId: string;
  imageDataUrl: string;
  view: RealisticPhotoView;
  landscape: RealisticPhotoLandscape;
  timeOfDay: RealisticPhotoTime;
  width: number;
  height: number;
}): Promise<RealisticPhotoResult> {
  getAuthorizedProject(input.db, input.userId, input.projectId);

  const prompt = buildRealisticPhotoPrompt({
    view: input.view,
    landscape: input.landscape,
    timeOfDay: input.timeOfDay,
  });

  const photo = await requestRealisticPhoto({
    requestUrl: input.requestUrl,
    imageDataUrl: input.imageDataUrl,
    prompt,
    width: input.width,
    height: input.height,
  });

  input.db
    .prepare(
      `INSERT INTO cost_entries (id, project_id, job_id, provider, model, unit_type, units, estimated_micros, currency, created_at)
       VALUES (?, ?, NULL, ?, ?, 'images', 1, ?, 'USD', ?)`,
    )
    .run(
      newId(),
      input.projectId,
      photo.provider || "openrouter",
      photo.model,
      Math.round(Math.max(0, photo.costUsd) * 1_000_000),
      nowIso(),
    );

  return {
    dataUrl: photo.dataUrl,
    model: photo.model,
    provider: photo.provider,
    costUsd: photo.costUsd,
  };
}
