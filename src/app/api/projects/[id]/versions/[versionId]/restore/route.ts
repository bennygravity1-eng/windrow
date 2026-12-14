import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handleRoute } from "@/server/http";
import { restoreVersion } from "@/server/projects";

type Context = { params: Promise<{ id: string; versionId: string }> };

export function POST(request: NextRequest, context: Context): Promise<NextResponse> {
  return handleRoute(async () => {
    assertSameOrigin(request);
    const user = requireUser(request);
    const { id, versionId } = await context.params;
    const state = restoreVersion(getDb(), user.id, id, versionId);
    return NextResponse.json(state);
  });
}
