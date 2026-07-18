import { z } from "zod";
import { getDb } from "@/lib/db";
import { PasswordSignInRateLimitError } from "@/modules/auth/services/password-sign-in-rate-limit";
import { authenticatePasswordCredentials } from "@/modules/auth/services/password-authentication";
import { normalizedEmailSchema } from "@/modules/auth/services/password-policy";
import {
  invalidMobileOrigin,
  mobileJson,
  mobileOptions,
} from "@/modules/mobile-api/http";
import {
  createMobileMfaTicket,
  createMobileSession,
} from "@/modules/mobile-api/mobile-session";

const loginSchema = z.object({
  email: normalizedEmailSchema,
  password: z.string().min(1),
  remember: z.boolean().default(true),
  deviceName: z.string().trim().max(120).optional(),
  platform: z.string().trim().max(30).default("ios"),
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
  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return mobileJson(request, { error: "INVALID_REQUEST" }, { status: 400 });
  }

  try {
    const identity = await authenticatePasswordCredentials(
      parsed.data,
      request,
    );
    if (!identity) {
      return mobileJson(
        request,
        { error: "INVALID_CREDENTIALS" },
        { status: 401 },
      );
    }
    const user = await getDb().user.findUnique({
      where: { id: identity.id },
      select: { mfaEnabledAt: true },
    });
    const sessionInput = {
      userId: identity.id,
      sessionMaxAgeSeconds: identity.sessionMaxAgeSeconds,
      deviceName: parsed.data.deviceName,
      platform: parsed.data.platform,
    };
    if (user?.mfaEnabledAt) {
      return mobileJson(request, {
        mfaRequired: true,
        mfaTicket: createMobileMfaTicket(sessionInput),
      });
    }
    return mobileJson(request, {
      mfaRequired: false,
      tokens: await createMobileSession(sessionInput),
    });
  } catch (error) {
    if (error instanceof PasswordSignInRateLimitError) {
      return mobileJson(request, { error: "RATE_LIMITED" }, { status: 429 });
    }
    throw error;
  }
}
