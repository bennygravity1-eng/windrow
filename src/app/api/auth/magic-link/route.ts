import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getSessionUser, requestMagicLink } from "@/server/auth";
import { appUrl, devEchoEnabled } from "@/server/config";
import { getDb } from "@/server/db";
import { sendMagicLinkEmail } from "@/server/email";
import { ApiError, assertSameOrigin, handleRoute, readJson } from "@/server/http";
import { magicLinkSchema } from "@/server/validation";

export function POST(request: NextRequest): Promise<NextResponse> {
  return handleRoute(async () => {
    assertSameOrigin(request);
    const { email } = await readJson(request, magicLinkSchema);
    const db = getDb();
    const user = getSessionUser(request, db);
    const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    const { token, expiresAt } = requestMagicLink(db, email, forwarded);
    const link = `${appUrl(request.url)}/api/auth/verify?token=${encodeURIComponent(token)}`;
    const delivery = await sendMagicLinkEmail(email, link);

    if (!delivery.sent) {
      if (!devEchoEnabled()) {
        throw new ApiError(
          503,
          "email_not_configured",
          "Email delivery is not configured on this server yet. Ask the site owner to add the mail settings.",
        );
      }
      return NextResponse.json({ ok: true, expiresAt, devLink: link, delivery: "development_link" });
    }

    return NextResponse.json({ ok: true, expiresAt, delivery: "email", user: user?.email ?? null });
  });
}
