import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handleRoute, readJson } from "@/server/http";
import { ApiError } from "@/server/http";
import { importPlanFromImages } from "@/server/plan-import";

export const runtime = "nodejs";
export const maxDuration = 300;

type Context = { params: Promise<{ id: string; uploadId: string }> };

const imageSchema = z.object({
  page: z.number().int().min(1).max(30),
  dataUrl: z
    .string()
    .min(64)
    .max(8_000_000)
    .refine((value) => /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(value), {
      message: "Plan pages must be PNG or JPEG images.",
    }),
});

const importSchema = z.object({
  baseRevisionId: z.string().min(1).max(120),
  images: z.array(imageSchema).min(1).max(8),
});

export function POST(request: NextRequest, context: Context): Promise<NextResponse> {
  return handleRoute(async () => {
    assertSameOrigin(request);
    const user = requireUser(request);
    const { id, uploadId } = await context.params;
    const declaredSize = Number(request.headers.get("content-length") ?? 0);
    if (declaredSize > 56 * 1024 * 1024) {
      throw new ApiError(
        413,
        "plan_pages_too_large",
        "Those plan pages are too large to read. Try fewer pages or a smaller PDF.",
      );
    }
    const body = await readJson(request, importSchema);
    const result = await importPlanFromImages({
      db: getDb(),
      userId: user.id,
      requestUrl: request.url,
      projectId: id,
      uploadId,
      baseRevisionId: body.baseRevisionId,
      images: body.images,
    });
    return NextResponse.json({ import: result });
  });
}
