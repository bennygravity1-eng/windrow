import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handleRoute } from "@/server/http";
import { createProject, listProjects } from "@/server/projects";
import { projectCreateSchema } from "@/server/validation";

export function GET(request: NextRequest): Promise<NextResponse> {
  return handleRoute(async () => {
    const user = requireUser(request);
    return NextResponse.json({ projects: listProjects(getDb(), user.id) });
  });
}

export function POST(request: NextRequest): Promise<NextResponse> {
  return handleRoute(async () => {
    assertSameOrigin(request);
    const user = requireUser(request);
    let name: string | undefined;
    try {
      const body = projectCreateSchema.parse(await request.json());
      name = body.name;
    } catch {
      name = undefined;
    }
    const state = createProject(getDb(), user.id, name);
    return NextResponse.json(state, { status: 201 });
  });
}
