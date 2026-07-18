import { z } from "zod";
import { verifyMfaCode } from "@/modules/auth/services/mfa-service";
import {
  invalidMobileOrigin,
  mobileJson,
  mobileOptions,
} from "@/modules/mobile-api/http";
import {
  createMobileSession,
  verifyMobileMfaTicket,
} from "@/modules/mobile-api/mobile-session";

const schema = z.object({
  mfaTicket: z.string().min(1),
  code: z.string().trim().min(6).max(30),
});

export function OPTIONS(request: Request) {
  return mobileOptions(request);
}

export async function POST(request: Request) {
  if (invalidMobileOrigin(request)) {
    return mobileJson(
      request,
      { error: "ORIGIN_NOT_ALLOWED" },
      { status: 403 },
    );
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return mobileJson(request, { error: "INVALID_REQUEST" }, { status: 400 });
  }
  let ticket;
  try {
    ticket = verifyMobileMfaTicket(parsed.data.mfaTicket);
  } catch {
    return mobileJson(
      request,
      { error: "INVALID_OR_EXPIRED_MFA_TICKET" },
      { status: 401 },
    );
  }
  const result = await verifyMfaCode(ticket.sub, parsed.data.code);
  if (!result.ok) {
    return mobileJson(
      request,
      {
        error: result.reason === "locked" ? "MFA_LOCKED" : "INVALID_MFA_CODE",
        lockedUntil: result.lockedUntil?.toISOString(),
      },
      { status: result.reason === "locked" ? 423 : 401 },
    );
  }
  const tokens = await createMobileSession({
    userId: ticket.sub,
    sessionMaxAgeSeconds: ticket.sessionMaxAgeSeconds,
    deviceName: ticket.deviceName,
    platform: ticket.platform,
  });
  return mobileJson(request, { tokens });
}
