import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handleRoute, readJson } from "@/server/http";
import { saveVersion } from "@/server/projects";
import { versionCreateSchema } from "@/server/validation";

type Context = { params: Promise<{ id: string }> };

export function POST(request: NextRequest, context: Context): Promise<NextResponse> {
  return handleRoute(async () => {
    assertSameOrigin(request);
    const user = requireUser(request);
    const { id } = await context.params;
    const body = await readJson(request, versionCreateSchema);
    const version = saveVersion(getDb(), user.id, id, body);
    return NextResponse.json({ version }, { status: 201 });
  });
}
