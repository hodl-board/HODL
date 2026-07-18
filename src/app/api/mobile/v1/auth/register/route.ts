import {
  invalidMobileOrigin,
  mobileJson,
  mobileOptions,
} from "@/modules/mobile-api/http";
import { passwordRegistrationSchema } from "@/modules/auth/services/password-policy";
import { createPasswordAccount } from "@/modules/auth/services/password-registration";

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

  const parsed = passwordRegistrationSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    const fields = parsed.error.flatten().fieldErrors;
    return mobileJson(
      request,
      {
        error: "INVALID_REQUEST",
        fieldErrors: {
          name: fields.name?.[0],
          email: fields.email?.[0],
          password: fields.password?.[0],
          confirmPassword: fields.confirmPassword?.[0],
        },
      },
      { status: 400 },
    );
  }

  const result = await createPasswordAccount({
    name: parsed.data.name,
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (result.ok) {
    return mobileJson(request, { ok: true }, { status: 201 });
  }

  const failures = {
    not_configured: ["REGISTRATION_NOT_CONFIGURED", 503],
    email_exists: ["EMAIL_ALREADY_EXISTS", 409],
    failed: ["REGISTRATION_FAILED", 500],
  } as const;
  const [error, status] = failures[result.reason];
  return mobileJson(request, { error }, { status });
}
