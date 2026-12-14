import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handleRoute, readJson } from "@/server/http";
import { createRevision } from "@/server/projects";
import { revisionCreateSchema } from "@/server/validation";

type Context = { params: Promise<{ id: string }> };

export function POST(request: NextRequest, context: Context): Promise<NextResponse> {
  return handleRoute(async () => {
    assertSameOrigin(request);
    const user = requireUser(request);
    const { id } = await context.params;
    const body = await readJson(request, revisionCreateSchema);
    const result = createRevision(getDb(), user.id, id, body);
    return NextResponse.json(result);
  });
}
