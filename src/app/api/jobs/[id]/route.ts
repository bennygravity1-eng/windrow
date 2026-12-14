import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { handleRoute } from "@/server/http";
import { getJob } from "@/server/uploads";

type Context = { params: Promise<{ id: string }> };

export function GET(request: NextRequest, context: Context): Promise<NextResponse> {
  return handleRoute(async () => {
    const user = requireUser(request);
    const { id } = await context.params;
    return NextResponse.json(getJob(getDb(), user.id, id));
  });
}
