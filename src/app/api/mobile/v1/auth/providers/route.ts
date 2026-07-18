import {
  invalidMobileOrigin,
  mobileJson,
  mobileOptions,
} from "@/modules/mobile-api/http";
import { mobileSocialProviderConfiguration } from "@/modules/mobile-api/social-identity";

export function OPTIONS(request: Request) {
  return mobileOptions(request);
}

export function GET(request: Request) {
  if (invalidMobileOrigin(request)) {
    return mobileJson(
      request,
      { error: "ORIGIN_NOT_ALLOWED" },
      { status: 403 },
    );
  }
  return mobileJson(request, {
    providers: mobileSocialProviderConfiguration(),
  });
}
