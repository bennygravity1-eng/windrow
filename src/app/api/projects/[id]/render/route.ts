import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { ApiError, assertSameOrigin, handleRoute, readJson } from "@/server/http";
import {
  createRealisticPhotoForProject,
  realisticPhotoRequestSchema,
} from "@/server/realistic-photo";

export const runtime = "nodejs";
export const maxDuration = 300;

type Context = { params: Promise<{ id: string }> };

export function POST(request: NextRequest, context: Context): Promise<NextResponse> {
  return handleRoute(async () => {
    assertSameOrigin(request);
    const user = requireUser(request);
    const { id } = await context.params;
    const declaredSize = Number(request.headers.get("content-length") ?? 0);
    if (declaredSize > 16 * 1024 * 1024) {
      throw new ApiError(
        413,
        "render_too_large",
        "That picture is too large to send. Your rendered picture is still here.",
      );
    }
    const body = await readJson(request, realisticPhotoRequestSchema);
    const photo = await createRealisticPhotoForProject({
      db: getDb(),
      userId: user.id,
      requestUrl: request.url,
      projectId: id,
      imageDataUrl: body.imageDataUrl,
      view: body.view,
      landscape: body.landscape,
      timeOfDay: body.timeOfDay,
      width: body.width,
      height: body.height,
    });
    return NextResponse.json({ photo });
  });
}
