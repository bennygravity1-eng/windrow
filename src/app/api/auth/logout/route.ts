import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { clearSessionCookie, deleteSession } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handleRoute } from "@/server/http";

export function POST(request: NextRequest): Promise<NextResponse> {
  return handleRoute(async () => {
    assertSameOrigin(request);
    deleteSession(request, getDb());
    const response = NextResponse.json({ ok: true });
    clearSessionCookie(response);
    return response;
  });
}
