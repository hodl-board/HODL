import { z } from "zod";
import { sessionMaxAgeForRemembered } from "@/modules/auth/services/session-duration";
import {
  invalidMobileOrigin,
  mobileJson,
  mobileOptions,
} from "@/modules/mobile-api/http";
import {
  createMobileMfaTicket,
  createMobileSession,
} from "@/modules/mobile-api/mobile-session";
import { authenticateMobileSocialIdentity } from "@/modules/mobile-api/social-identity";

const schema = z.object({
  provider: z.enum(["google", "apple"]),
  idToken: z.string().min(100).max(20_000),
  name: z.string().trim().max(120).optional(),
  remember: z.boolean().default(true),
  deviceName: z.string().trim().max(120).optional(),
  platform: z.string().trim().max(30).default("ios"),
});

function socialLoginErrorCode(error: unknown) {
  if (!(error instanceof Error)) return "SOCIAL_LOGIN_FAILED";
  const details = error as Error & {
    code?: string;
    claim?: string;
    reason?: string;
  };
  if (details.code === "ERR_JWT_EXPIRED") return "SOCIAL_TOKEN_EXPIRED";
  if (details.code === "ERR_JWT_CLAIM_VALIDATION_FAILED") {
    if (details.claim === "aud") return "SOCIAL_TOKEN_AUDIENCE_MISMATCH";
    if (details.claim === "iss") return "SOCIAL_TOKEN_ISSUER_MISMATCH";
    return "INVALID_SOCIAL_IDENTITY";
  }
  if (
    details.code === "ERR_JWS_SIGNATURE_VERIFICATION_FAILED" ||
    details.code === "ERR_JWKS_NO_MATCHING_KEY" ||
    details.code === "ERR_JWT_INVALID"
  ) {
    return "INVALID_SOCIAL_IDENTITY";
  }
  return details.message;
}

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

  try {
    const user = await authenticateMobileSocialIdentity(parsed.data);
    const sessionInput = {
      userId: user.id,
      sessionMaxAgeSeconds: sessionMaxAgeForRemembered(parsed.data.remember),
      deviceName: parsed.data.deviceName,
      platform: parsed.data.platform,
    };
    if (user.mfaEnabledAt) {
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
    const details = error as Error & {
      code?: string;
      claim?: string;
      reason?: string;
      payload?: { aud?: string | string[] };
    };
    console.error("Mobile social sign-in failed", {
      provider: parsed.data.provider,
      error: error instanceof Error ? error.name : "UnknownError",
      code: details.code ?? null,
      claim: details.claim ?? null,
      reason: details.reason ?? null,
      audience: details.payload?.aud ?? null,
    });
    const code = socialLoginErrorCode(error);
    const known = new Set([
      "SOCIAL_PROVIDER_NOT_CONFIGURED",
      "SOCIAL_EMAIL_NOT_VERIFIED",
      "INVALID_SOCIAL_IDENTITY",
      "SOCIAL_TOKEN_EXPIRED",
      "SOCIAL_TOKEN_AUDIENCE_MISMATCH",
      "SOCIAL_TOKEN_ISSUER_MISMATCH",
    ]);
    return mobileJson(
      request,
      { error: known.has(code) ? code : "SOCIAL_LOGIN_FAILED" },
      { status: code === "SOCIAL_PROVIDER_NOT_CONFIGURED" ? 503 : 401 },
    );
  }
}
