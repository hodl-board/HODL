import { getDb } from "@/lib/db";
import {
  mobileJson,
  mobileOptions,
  requireMobileIdentity,
} from "@/modules/mobile-api/http";
import {
  hashPassword,
  verifyPassword,
} from "@/modules/auth/services/password-hash";
import { passwordUpdateSchema } from "@/modules/auth/services/password-policy";

export function OPTIONS(request: Request) {
  return mobileOptions(request);
}

export async function PATCH(request: Request) {
  const identity = await requireMobileIdentity(request);
  if (!identity) {
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  }
  const parsed = passwordUpdateSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    const fields = parsed.error.flatten().fieldErrors;
    return mobileJson(
      request,
      {
        error: "INVALID_PASSWORD",
        message:
          fields.password?.[0] ??
          fields.confirmPassword?.[0] ??
          "Check the password details.",
      },
      { status: 400 },
    );
  }
  const db = getDb();
  const user = await db.user.findUnique({
    where: { id: identity.userId },
    select: { passwordHash: true },
  });
  if (!user) {
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  }
  if (
    user.passwordHash &&
    (!parsed.data.currentPassword ||
      !(await verifyPassword(parsed.data.currentPassword, user.passwordHash)))
  ) {
    return mobileJson(
      request,
      {
        error: "CURRENT_PASSWORD_INCORRECT",
        message: "Current password is incorrect.",
      },
      { status: 400 },
    );
  }
  const passwordHash = await hashPassword(parsed.data.password);
  await db.$transaction([
    db.user.update({
      where: { id: identity.userId },
      data: { passwordHash },
    }),
    db.auditLog.create({
      data: {
        userId: identity.userId,
        action: user.passwordHash ? "PASSWORD_CHANGED" : "PASSWORD_SET",
        entityType: "User",
        entityId: identity.userId,
      },
    }),
  ]);
  return mobileJson(request, {
    message: user.passwordHash
      ? "Password changed successfully."
      : "Password added successfully.",
    hasPassword: true,
  });
}
