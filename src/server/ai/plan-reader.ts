import type { PlanImageInput, PlanModelUsage } from "@/server/ai/openrouter";
import { requestPlanJson } from "@/server/ai/openrouter";
import type { PlanRead } from "@/server/ai/plan-schema";
import {
  parsePlanRead,
  PLAN_JSON_SCHEMA,
  PLAN_SYSTEM_PROMPT,
  planUserPrompt,
} from "@/server/ai/plan-schema";
import { ApiError } from "@/server/http";

export interface PlanReadResult {
  read: PlanRead;
  model: string;
  provider: string | null;
  usage: PlanModelUsage;
}

export async function readFloorPlan(input: {
  requestUrl: string;
  filename: string;
  images: PlanImageInput[];
}): Promise<PlanReadResult> {
  if (!input.images.length) {
    throw new ApiError(422, "ai_no_images", "No plan pages were sent to the reader.");
  }

  const response = await requestPlanJson({
    requestUrl: input.requestUrl,
    images: input.images,
    systemPrompt: PLAN_SYSTEM_PROMPT,
    userPrompt: planUserPrompt({
      filename: input.filename,
      pages: input.images.map((image) => image.page),
    }),
    jsonSchema: PLAN_JSON_SCHEMA,
    timeoutMs: 280_000,
  });

  const read = parsePlanRead(response.data);
  const levels = read.levels.filter((level) => level.walls.length > 0);
  if (levels.length === 0) {
    throw new ApiError(
      422,
      "ai_no_plan",
      "The plan reader did not find a floor plan in this file. Try a page that shows the floor plan, or a clearer scan.",
    );
  }

  return {
    read: { ...read, levels },
    model: response.model,
    provider: response.provider,
    usage: response.usage,
  };
}
