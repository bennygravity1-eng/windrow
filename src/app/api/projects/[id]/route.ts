import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handleRoute, readJson } from "@/server/http";
import {
  deleteProject,
  getProjectState,
  renameProject,
  updateProjectSettings,
} from "@/server/projects";
import { removeProjectObjects } from "@/server/storage";
import { projectPatchSchema } from "@/server/validation";

type Context = { params: Promise<{ id: string }> };

export function GET(request: NextRequest, context: Context): Promise<NextResponse> {
  return handleRoute(async () => {
    const user = requireUser(request);
    const { id } = await context.params;
    return NextResponse.json(getProjectState(getDb(), user.id, id));
  });
}

export function PATCH(request: NextRequest, context: Context): Promise<NextResponse> {
  return handleRoute(async () => {
    assertSameOrigin(request);
    const user = requireUser(request);
    const { id } = await context.params;
    const body = await readJson(request, projectPatchSchema);
    const db = getDb();

    let state = getProjectState(db, user.id, id);
    if (body.name !== undefined) {
      state = renameProject(db, user.id, id, body.name);
    }
    if (body.archived !== undefined || body.currency !== undefined || body.unit !== undefined) {
      const project = updateProjectSettings(db, user.id, id, {
        archived: body.archived,
        currency: body.currency,
        unit: body.unit,
      });
      state = { ...state, project };
    }
    return NextResponse.json(state);
  });
}

export function DELETE(request: NextRequest, context: Context): Promise<NextResponse> {
  return handleRoute(async () => {
    assertSameOrigin(request);
    const user = requireUser(request);
    const { id } = await context.params;
    deleteProject(getDb(), user.id, id);
    await removeProjectObjects(id);
    return NextResponse.json({ ok: true });
  });
}
