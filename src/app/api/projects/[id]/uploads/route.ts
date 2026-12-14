import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { ApiError, assertSameOrigin, handleRoute } from "@/server/http";
import { listUploads, MAX_PROJECT_BYTES, storeUpload } from "@/server/uploads";

type Context = { params: Promise<{ id: string }> };

export function GET(request: NextRequest, context: Context): Promise<NextResponse> {
  return handleRoute(async () => {
    const user = requireUser(request);
    const { id } = await context.params;
    return NextResponse.json({ uploads: listUploads(getDb(), user.id, id) });
  });
}

export function POST(request: NextRequest, context: Context): Promise<NextResponse> {
  return handleRoute(async () => {
    assertSameOrigin(request);
    const user = requireUser(request);
    const { id } = await context.params;
    const declaredSize = Number(request.headers.get("content-length") ?? 0);
    if (declaredSize > MAX_PROJECT_BYTES + 1024 * 1024) {
      throw new ApiError(413, "file_too_large", "Uploads are limited to 100 MB per file.");
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ApiError(400, "invalid_upload", "The upload could not be read.");
    }
    const file = form.get("file");
    if (!(file instanceof File)) {
      throw new ApiError(400, "missing_file", "Choose a file to upload.");
    }

    const result = await storeUpload(getDb(), user.id, id, file);
    return NextResponse.json(result, { status: 201 });
  });
}
