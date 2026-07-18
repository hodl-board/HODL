import { getDb } from "@/lib/db";
import { z } from "zod";
import {
  mobileJson,
  mobileOptions,
  requireMobileIdentity,
} from "@/modules/mobile-api/http";

const preferenceSchema = z.object({
  baseCurrency: z.enum(["USD", "HKD", "CNY", "USDT"]),
  hideSmallBalances: z.boolean(),
});

const userSelect = {
  id: true,
  name: true,
  email: true,
  image: true,
  baseCurrency: true,
  hideSmallBalances: true,
  passwordHash: true,
  mfaEnabledAt: true,
} as const;

type MobileUserRecord = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  baseCurrency: "USD" | "HKD" | "CNY" | "USDT";
  hideSmallBalances: boolean;
  passwordHash: string | null;
  mfaEnabledAt: Date | null;
};

function publicUser(user: MobileUserRecord) {
  const { passwordHash, mfaEnabledAt, ...profile } = user;
  return {
    ...profile,
    hasPassword: Boolean(passwordHash),
    mfaEnabled: Boolean(mfaEnabledAt),
  };
}

export function OPTIONS(request: Request) {
  return mobileOptions(request);
}

export async function GET(request: Request) {
  const identity = await requireMobileIdentity(request);
  if (!identity) {
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  }
  const user = await getDb().user.findUnique({
    where: { id: identity.userId },
    select: userSelect,
  });
  return user
    ? mobileJson(
        request,
        { user: publicUser(user) },
        { headers: { "Cache-Control": "no-store" } },
      )
    : mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
}

export async function PATCH(request: Request) {
  const identity = await requireMobileIdentity(request);
  if (!identity) {
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  }
  const parsed = preferenceSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return mobileJson(request, { error: "INVALID_REQUEST" }, { status: 400 });
  }
  const user = await getDb().user.update({
    where: { id: identity.userId },
    data: parsed.data,
    select: userSelect,
  });
  return mobileJson(
    request,
    { user: publicUser(user) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
