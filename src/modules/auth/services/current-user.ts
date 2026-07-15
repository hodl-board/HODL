import "server-only";

import { cache } from "react";
import { auth } from "@/auth";

export const requireCurrentUserId = cache(async (): Promise<string> => {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  return session.user.id;
});
