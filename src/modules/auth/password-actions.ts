"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import type { PasswordAuthActionState } from "@/modules/auth/password-auth-action-state";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import {
  hashPassword,
  verifyPassword,
} from "@/modules/auth/services/password-hash";
import { passwordUpdateSchema } from "@/modules/auth/services/password-policy";

export async function updatePasswordAction(
  _previousState: PasswordAuthActionState,
  formData: FormData,
): Promise<PasswordAuthActionState> {
  const parsed = passwordUpdateSchema.safeParse({
    currentPassword: formData.get("currentPassword") || undefined,
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    const fields = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      message:
        fields.password?.[0] ??
        fields.confirmPassword?.[0] ??
        "Check the highlighted password details.",
      fieldErrors: {
        password: fields.password?.[0],
        confirmPassword: fields.confirmPassword?.[0],
      },
    };
  }

  try {
    const userId = await requireCurrentUserId();
    const user = await getDb().user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (!user) {
      return { status: "error", message: "User account not found." };
    }
    if (
      user.passwordHash &&
      (!parsed.data.currentPassword ||
        !(await verifyPassword(parsed.data.currentPassword, user.passwordHash)))
    ) {
      return { status: "error", message: "Current password is incorrect." };
    }

    const passwordHash = await hashPassword(parsed.data.password);
    await getDb().$transaction([
      getDb().user.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      getDb().auditLog.create({
        data: {
          userId,
          action: user.passwordHash ? "PASSWORD_CHANGED" : "PASSWORD_SET",
          entityType: "User",
          entityId: userId,
        },
      }),
    ]);
    revalidatePath("/settings");
    return {
      status: "success",
      message: user.passwordHash
        ? "Password changed successfully."
        : "Password added successfully.",
    };
  } catch {
    return {
      status: "error",
      message: "Password could not be saved. Please try again.",
    };
  }
}
