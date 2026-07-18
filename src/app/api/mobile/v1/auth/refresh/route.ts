import { z } from "zod";
import {
  invalidMobileOrigin,
  mobileJson,
  mobileOptions,
} from "@/modules/mobile-api/http";
import { rotateMobileRefreshToken } from "@/modules/mobile-api/mobile-session";

const schema = z.object({ refreshToken: z.string().min(32) });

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
  const tokens = await rotateMobileRefreshToken(parsed.data.refreshToken);
  return tokens
    ? mobileJson(request, { tokens })
    : mobileJson(request, { error: "INVALID_REFRESH_TOKEN" }, { status: 401 });
}
