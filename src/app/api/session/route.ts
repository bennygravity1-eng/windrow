import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { attachSessionCookie, createGuestUser, createSession, getSessionUser, publicUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handleRoute } from "@/server/http";
import { ensureProject, getProjectState, listProjects } from "@/server/projects";

export function POST(request: NextRequest): Promise<NextResponse> {
  return handleRoute(async () => {
    assertSameOrigin(request);
    const db = getDb();
    let user = getSessionUser(request, db);
    let token: string | null = null;

    if (!user) {
      const guest = createGuestUser(db);
      const session = createSession(db, guest.id);
      user = publicUser(guest);
      token = session.token;
    }

    let requestedProjectId: string | undefined;
    try {
      const body = (await request.json()) as { projectId?: unknown };
      if (typeof body.projectId === "string") requestedProjectId = body.projectId;
    } catch {
      // Empty bodies are valid: bootstrap the most recent project.
    }

    const state = requestedProjectId
      ? getProjectState(db, user.id, requestedProjectId)
      : ensureProject(db, user.id);

    const response = NextResponse.json({
      user,
      projects: listProjects(db, user.id),
      ...state,
    });
    if (token) attachSessionCookie(response, token);
    return response;
  });
}
