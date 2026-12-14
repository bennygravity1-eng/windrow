import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { attachSessionCookie, consumeMagicLink, createSession, getSessionUser, signInWithEmail } from "@/server/auth";
import { getDb } from "@/server/db";
import { ApiError } from "@/server/http";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const db = getDb();
  try {
    const token = request.nextUrl.searchParams.get("token");
    if (!token) throw new ApiError(400, "invalid_link", "This sign-in link is missing its token.");
    const email = consumeMagicLink(db, token);
    const current = getSessionUser(request, db);
    const user = signInWithEmail(db, email, current?.id ?? null);
    const session = createSession(db, user.id);
    const response = NextResponse.redirect(new URL("/studio?auth=verified", request.url));
    attachSessionCookie(response, session.token);
    return response;
  } catch (error) {
    const code = error instanceof ApiError ? error.code : "invalid_link";
    return NextResponse.redirect(new URL(`/studio?auth=${encodeURIComponent(code)}`, request.url));
  }
}
