import { ApiError } from "@/server/http";

interface SendResult {
  sent: boolean;
  reason?: "not_configured";
}

export async function sendMagicLinkEmail(to: string, link: string): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.AUTH_EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    return { sent: false, reason: "not_configured" };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to,
      subject: "Sign in to AI Architect",
      text: `Open this link to sign in. It expires in 15 minutes and can only be used once:\n\n${link}\n\nIf you did not request this email, ignore it.`,
    }),
  });

  if (!response.ok) {
    throw new ApiError(502, "email_failed", "The sign-in email could not be sent. Try again in a moment.");
  }
  return { sent: true };
}
